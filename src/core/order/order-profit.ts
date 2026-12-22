/**
 * Shared pure financial & payment-status helpers for Orders.
 * Ensures 100% consistent profit & margin calculations across
 * Admin Orders List, Order Detail View, and Analytics with zero extra queries.
 */

export interface OrderProfitResult {
  orderCost: number;
  totalRevenue: number;
  netRevenue: number;
  orderProfit: number;
  profitMargin: number;
  isRealized: boolean;
  isPaymentFailedOrAbandoned: boolean;
  hasEstimatedCost: boolean;
}

/**
 * Determines whether an order represents an unpaid, failed, or abandoned online payment attempt.
 */
export function isOrderPaymentFailedOrAbandoned(order: any): boolean {
  if (!order) return false;

  const paymentsList: any[] = Array.isArray(order.payments) ? order.payments : [];
  const hasSucceededPayment = paymentsList.some((p) => p.status === 'succeeded');
  if (hasSucceededPayment) return false;

  const hasFailedPayment = paymentsList.some((p) => p.status === 'failed');
  const isRazorpay =
    order.shippingAddress?.paymentMethod?.type === 'razorpay' ||
    paymentsList.some((p) => p.provider === 'razorpay');

  // If payment explicitly failed, or it's an unpaid Razorpay order still in pending/cancelled
  if (hasFailedPayment && (order.status === 'pending' || order.status === 'cancelled')) {
    return true;
  }

  if (isRazorpay && (order.status === 'pending' || order.status === 'cancelled')) {
    return true;
  }

  return false;
}

/**
 * Resolves unit cost for a single order line item.
 * Checks snapshotted item.costPrice first, then variant.costPrice, then 50% fallback.
 */
export function resolveOrderItemCost(item: any): { unitCost: number; isEstimated: boolean } {
  const itemPrice = parseFloat(item?.price ?? '0') || 0;

  if (item?.costPrice !== null && item?.costPrice !== undefined && item?.costPrice !== '') {
    const parsed = parseFloat(String(item.costPrice));
    if (Number.isFinite(parsed) && parsed >= 0) {
      return { unitCost: parsed, isEstimated: false };
    }
  }

  if (
    item?.variant?.costPrice !== null &&
    item?.variant?.costPrice !== undefined &&
    item?.variant?.costPrice !== ''
  ) {
    const parsed = parseFloat(String(item.variant.costPrice));
    if (Number.isFinite(parsed) && parsed >= 0) {
      return { unitCost: parsed, isEstimated: false };
    }
  }

  return { unitCost: itemPrice * 0.5, isEstimated: true };
}

/**
 * Computes consistent order revenue, COGS, realized profit, and margin percentage.
 */
export function calculateOrderProfit(order: any): OrderProfitResult {
  const items: any[] = Array.isArray(order?.items) ? order.items : [];
  let orderCost = 0;
  let hasEstimatedCost = false;

  for (const item of items) {
    const { unitCost, isEstimated } = resolveOrderItemCost(item);
    if (isEstimated) hasEstimatedCost = true;
    const qty = Number(item?.quantity) || 1;
    orderCost += unitCost * qty;
  }

  const totalRevenue = parseFloat(order?.totalAmount ?? '0') || 0;
  const shippingAmount = parseFloat(order?.shippingAmount ?? '0') || 0;
  const taxAmount = parseFloat(order?.taxAmount ?? '0') || 0;

  // Net merchandise revenue excludes pass-through shipping & tax when present
  const netRevenue = Math.max(0, totalRevenue - shippingAmount - taxAmount);

  const isPaymentFailedOrAbandoned = isOrderPaymentFailedOrAbandoned(order);
  const isCancelledOrRefunded = order?.status === 'cancelled' || order?.status === 'refunded';
  const isRealized = !isCancelledOrRefunded && !isPaymentFailedOrAbandoned;

  const orderProfit = isRealized ? netRevenue - orderCost : 0;
  const profitMargin = isRealized && netRevenue > 0 ? (orderProfit / netRevenue) * 100 : 0;

  return {
    orderCost,
    totalRevenue,
    netRevenue,
    orderProfit,
    profitMargin,
    isRealized,
    isPaymentFailedOrAbandoned,
    hasEstimatedCost,
  };
}
