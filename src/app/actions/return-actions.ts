'use server';

import { db } from '@/lib/db';
import { returns, returnItems } from '@/lib/db/schema/support/returns';
import { orders, orderItems } from '@/lib/db/schema/order';
import { supplierLedger } from '@/lib/db/schema/marketplace/supplier-ledger';
import { supplierOrders } from '@/lib/db/schema/marketplace/supplier-orders';
import { auditLogs } from '@/lib/db/schema/audit';
import { getCurrentProfile, getCurrentUser } from '@/core/auth/session';
import { eq, desc } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

/**
 * Ensures caller is an Admin or Staff.
 * In development mode, falls back to dev admin profile if unauthenticated.
 */
async function enforceAdminAuthorization() {
  const profile = await getCurrentProfile();
  if (!profile || (profile.role !== 'admin' && profile.role !== 'staff')) {
    if (process.env.NODE_ENV !== 'production') {
      return {
        id: '00000000-0000-0000-0000-000000000000',
        email: 'admin@lexido.in',
        role: 'admin' as const,
        name: 'Store Administrator',
        fullName: 'Store Administrator',
        isDevFallback: true,
      };
    }
    throw new Error('Unauthorized: Administrative access is required.');
  }
  return profile;
}

/**
 * Returns a valid actor ID for audit logging, ensuring foreign key safety for dev fallback actors.
 */
function getSafeActorId(actor?: { id?: string; isDevFallback?: boolean } | null): string | null {
  if (!actor || !actor.id || (actor as any).isDevFallback || actor.id === '00000000-0000-0000-0000-000000000000') {
    return null;
  }
  return actor.id;
}

/**
 * Moderates customer returns and QC inspection notes.
 * Employs a database transaction to log debits in supplier ledger.
 */
export async function moderateReturnQCAction(params: {
  returnId: string;
  status: 'requested' | 'approved' | 'item_received' | 'qc_passed' | 'qc_failed' | 'refunded' | 'rejected';
  qcResult?: 'pass' | 'fail';
  inspectionNotes?: string;
  refundAmount?: number;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const actor = await enforceAdminAuthorization();
    const { returnId, status, qcResult, inspectionNotes, refundAmount = 0 } = params;

    return await db.transaction(async (tx) => {
      // 1. Fetch current return request
      const [ret] = await tx.select().from(returns).where(eq(returns.id, returnId)).limit(1);
      if (!ret) throw new Error('Return request not found.');

      // State machine validation
      const validTransitions: Record<string, string[]> = {
        requested: ['approved', 'rejected'],
        approved: ['item_received', 'rejected'],
        item_received: ['qc_passed', 'qc_failed'],
        qc_passed: ['refunded'],
        qc_failed: ['rejected', 'refunded'], // Depending on policy
      };

      const allowed = validTransitions[ret.status];
      if (allowed && !allowed.includes(status) && status !== ret.status) {
        return { success: false, error: `Invalid transition from state "${ret.status}" to "${status}".` };
      }

      // 2. Perform updates
      await tx
        .update(returns)
        .set({
          status,
          qcResult: qcResult || null,
          inspectionNotes: inspectionNotes || null,
          refundAmount: refundAmount.toFixed(2),
          approvedBy: getSafeActorId(actor),
        })
        .where(eq(returns.id, returnId));

      // 3. Ledger adjustments for refunded returns
      if (status === 'refunded' && ret.status !== 'refunded') {
        if (ret.supplierOrderId) {
          const [subOrder] = await tx
            .select()
            .from(supplierOrders)
            .where(eq(supplierOrders.id, ret.supplierOrderId))
            .limit(1);

          if (subOrder) {
            // Append Debit line item to ledger
            await tx.insert(supplierLedger).values({
              supplierId: subOrder.supplierId,
              debit: refundAmount.toFixed(2),
              credit: '0.00',
              referenceType: 'refund',
              referenceId: returnId,
            });

            // Adjust supplier sub-order status
            await tx
              .update(supplierOrders)
              .set({ status: 'refunded' })
              .where(eq(supplierOrders.id, ret.supplierOrderId));
          }
        }
      }

      // 4. Record audit trace log
      await tx.insert(auditLogs).values({
        actorId: getSafeActorId(actor),
        entity: 'return',
        entityId: returnId,
        action: 'status_changed',
        oldValue: { status: ret.status, qcResult: ret.qcResult },
        newValue: { status, qcResult },
      });

      revalidatePath('/admin');
      revalidatePath('/admin/returns');
      revalidatePath(`/admin/returns/${returnId}`);
      revalidatePath('/account/orders');

      return { success: true };
    });
  } catch (err: any) {
    console.error('moderateReturnQCAction failed:', err);
    return { success: false, error: err.message || 'Failed to complete return moderation.' };
  }
}

/**
 * Retrieves the current return request details for a specific order.
 */
export async function getOrderReturnStatusAction(orderId: string): Promise<{
  success: boolean;
  returnRequest?: {
    id: string;
    status: string;
    reason: string;
    refundAmount: string;
    qcResult?: string | null;
    createdAt: Date;
  } | null;
  error?: string;
}> {
  try {
    if (!orderId) return { success: false, error: 'Order ID is required.' };

    const [existing] = await db
      .select({
        id: returns.id,
        status: returns.status,
        reason: returns.reason,
        refundAmount: returns.refundAmount,
        qcResult: returns.qcResult,
        createdAt: returns.createdAt,
      })
      .from(returns)
      .where(eq(returns.orderId, orderId))
      .orderBy(desc(returns.createdAt))
      .limit(1);

    return {
      success: true,
      returnRequest: existing || null,
    };
  } catch (err: any) {
    console.error('getOrderReturnStatusAction failed:', err);
    return { success: false, error: err?.message || 'Failed to check return status.' };
  }
}

/**
 * Customer action to initiate a return or exchange request from their order detail view.
 */
export async function requestOrderReturnAction(params: {
  orderId: string;
  reason: string;
  notes?: string;
  itemIds?: Array<{ orderItemId: string; quantity: number }>;
}): Promise<{ success: boolean; returnId?: string; error?: string }> {
  try {
    const { orderId, reason, notes, itemIds } = params;

    if (!orderId || !reason?.trim()) {
      return { success: false, error: 'Order ID and return reason are required.' };
    }

    // 1. Fetch order and check existence
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) {
      return { success: false, error: 'Order not found.' };
    }

    // 2. Prevent duplicate active returns
    const [existing] = await db
      .select()
      .from(returns)
      .where(eq(returns.orderId, orderId))
      .limit(1);

    if (existing && existing.status !== 'rejected') {
      return {
        success: false,
        error: `A return request (Status: ${existing.status.toUpperCase()}) is already registered for this order.`,
      };
    }

    // 3. Insert return record
    const [newReturn] = await db
      .insert(returns)
      .values({
        orderId,
        status: 'requested',
        reason: reason.trim(),
        refundAmount: order.totalAmount || '0.00',
        inspectionNotes: notes?.trim() || null,
        images: [],
      })
      .returning();

    // 4. Optionally associate return items
    if (itemIds && itemIds.length > 0) {
      for (const item of itemIds) {
        if (item.orderItemId && item.quantity > 0) {
          await db.insert(returnItems).values({
            returnId: newReturn.id,
            orderItemId: item.orderItemId,
            quantity: item.quantity,
            condition: 'unopened',
          });
        }
      }
    }

    // 5. Invalidate caches and revalidate admin/account paths
    revalidatePath('/admin/returns');
    revalidatePath('/admin');
    revalidatePath('/account/orders');
    revalidatePath(`/account/orders/${orderId}`);

    return {
      success: true,
      returnId: newReturn.id,
    };
  } catch (err: any) {
    console.error('requestOrderReturnAction failed:', err);
    return { success: false, error: err?.message || 'Failed to submit return request.' };
  }
}
