'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { cmsSiteSettings } from '@/lib/db/schema/cms';
import { tickets, ticketMessages } from '@/lib/db/schema/support/tickets';
import { profiles } from '@/lib/db/schema/auth';
import { orders } from '@/lib/db/schema/order';
import { getCurrentUser } from '@/core/auth/session';
import { eq } from 'drizzle-orm';
import {
  FaqConfig,
  HelpCenterConfig,
  ShippingPolicyConfig,
  ReturnsPolicyConfig,
  PrivacyPolicyConfig,
  SupportTicketConfig,
  TrackOrderConfig,
} from '@/types/help-pages';
import {
  defaultFaqConfig,
  defaultHelpCenterConfig,
  defaultShippingPolicyConfig,
  defaultReturnsPolicyConfig,
  defaultPrivacyPolicyConfig,
  defaultSupportTicketConfig,
  defaultTrackOrderConfig,
} from '@/lib/cms/help-pages-defaults';

const KEY_FAQ = 'help_cms_faq';
const KEY_HELP_CENTER = 'help_cms_help_center';
const KEY_SHIPPING = 'help_cms_shipping';
const KEY_RETURNS = 'help_cms_returns';
const KEY_PRIVACY = 'help_cms_privacy';
const KEY_SUPPORT = 'help_cms_support';
const KEY_TRACK_ORDER = 'help_cms_track_order';

// Generic helper to get setting from DB with fallback
async function getSetting<T>(key: string, defaultValue: T): Promise<T> {
  try {
    if (db) {
      const [res] = await db
        .select()
        .from(cmsSiteSettings)
        .where(eq(cmsSiteSettings.key, key))
        .limit(1);

      if (res && res.value) {
        return res.value as T;
      }
    }
  } catch (error) {
    console.warn(`Failed to fetch CMS setting for ${key}:`, error);
  }
  return defaultValue;
}

// Generic helper to save setting to DB with upsert
async function saveSetting<T>(key: string, value: T, pathsToRevalidate: string[] = []): Promise<{ success: boolean; error?: string }> {
  try {
    if (!db) {
      return { success: false, error: 'Database connection unavailable' };
    }

    await db
      .insert(cmsSiteSettings)
      .values({
        key,
        value: value as any,
      })
      .onConflictDoUpdate({
        target: cmsSiteSettings.key,
        set: {
          value: value as any,
          updatedAt: new Date(),
        },
      });

    for (const p of pathsToRevalidate) {
      revalidatePath(p);
    }

    return { success: true };
  } catch (error: any) {
    console.error(`Failed to save CMS setting for ${key}:`, error);
    return { success: false, error: error?.message || 'Database write error' };
  }
}

// 1. FAQ
export async function getFaqConfigServer(): Promise<FaqConfig> {
  return await getSetting<FaqConfig>(KEY_FAQ, defaultFaqConfig);
}
export async function saveFaqConfigAction(config: FaqConfig) {
  return await saveSetting<FaqConfig>(KEY_FAQ, config, ['/faq', '/help', '/admin/cms']);
}

// 2. Help Center
export async function getHelpCenterConfigServer(): Promise<HelpCenterConfig> {
  return await getSetting<HelpCenterConfig>(KEY_HELP_CENTER, defaultHelpCenterConfig);
}
export async function saveHelpCenterConfigAction(config: HelpCenterConfig) {
  return await saveSetting<HelpCenterConfig>(KEY_HELP_CENTER, config, ['/help', '/admin/cms']);
}

// 3. Shipping Policy
export async function getShippingPolicyConfigServer(): Promise<ShippingPolicyConfig> {
  return await getSetting<ShippingPolicyConfig>(KEY_SHIPPING, defaultShippingPolicyConfig);
}
export async function saveShippingPolicyConfigAction(config: ShippingPolicyConfig) {
  return await saveSetting<ShippingPolicyConfig>(KEY_SHIPPING, config, ['/shipping', '/shipping-policy', '/help', '/admin/cms']);
}

// 4. Returns Policy
export async function getReturnsPolicyConfigServer(): Promise<ReturnsPolicyConfig> {
  return await getSetting<ReturnsPolicyConfig>(KEY_RETURNS, defaultReturnsPolicyConfig);
}
export async function saveReturnsPolicyConfigAction(config: ReturnsPolicyConfig) {
  return await saveSetting<ReturnsPolicyConfig>(KEY_RETURNS, config, ['/returns', '/refund-policy', '/help', '/admin/cms']);
}

// 5. Privacy Policy
export async function getPrivacyPolicyConfigServer(): Promise<PrivacyPolicyConfig> {
  return await getSetting<PrivacyPolicyConfig>(KEY_PRIVACY, defaultPrivacyPolicyConfig);
}
export async function savePrivacyPolicyConfigAction(config: PrivacyPolicyConfig) {
  return await saveSetting<PrivacyPolicyConfig>(KEY_PRIVACY, config, ['/privacy', '/privacy-policy', '/help', '/admin/cms']);
}

// 6. Support & Ticket Config
export async function getSupportTicketConfigServer(): Promise<SupportTicketConfig> {
  return await getSetting<SupportTicketConfig>(KEY_SUPPORT, defaultSupportTicketConfig);
}
export async function saveSupportTicketConfigAction(config: SupportTicketConfig) {
  return await saveSetting<SupportTicketConfig>(KEY_SUPPORT, config, ['/support', '/help', '/admin/cms']);
}

// 7. Track Order Config
export async function getTrackOrderConfigServer(): Promise<TrackOrderConfig> {
  return await getSetting<TrackOrderConfig>(KEY_TRACK_ORDER, defaultTrackOrderConfig);
}
export async function saveTrackOrderConfigAction(config: TrackOrderConfig) {
  return await saveSetting<TrackOrderConfig>(KEY_TRACK_ORDER, config, ['/track-order', '/help', '/admin/cms']);
}

// Create a Customer Support Ticket and sync with admin moderation queue
export async function submitCustomerSupportTicketAction(formData: {
  name: string;
  email: string;
  orderNumber?: string;
  category: string;
  subject: string;
  message: string;
}): Promise<{ success: boolean; ticketId?: string; error?: string }> {
  try {
    if (!formData.name?.trim() || !formData.email?.trim() || !formData.subject?.trim() || !formData.message?.trim()) {
      return { success: false, error: 'Please provide all required fields (name, email, subject, and message).' };
    }

    if (!db) {
      return { success: false, error: 'Database connection is currently unavailable.' };
    }

    // 1. Resolve Profile ID (logged in user, profile by email, or fallback profile)
    let targetProfileId: string | null = null;
    try {
      const user = await getCurrentUser();
      if (user?.id) {
        const [userProfile] = await db
          .select({ id: profiles.id })
          .from(profiles)
          .where(eq(profiles.id, user.id))
          .limit(1);
        if (userProfile) targetProfileId = userProfile.id;
      }
    } catch {
      // Continue to email lookup
    }

    if (!targetProfileId) {
      const [p] = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.email, formData.email.toLowerCase().trim()))
        .limit(1);
      if (p) targetProfileId = p.id;
    }

    if (!targetProfileId) {
      const [firstProfile] = await db
        .select({ id: profiles.id })
        .from(profiles)
        .limit(1);
      if (firstProfile) {
        targetProfileId = firstProfile.id;
      }
    }

    if (!targetProfileId) {
      return { success: false, error: 'Unable to assign customer profile for support ticket.' };
    }

    // 2. Check for optional matching order reference
    let matchedOrderId: string | null = null;
    if (formData.orderNumber?.trim()) {
      try {
        const cleanOrderNumber = formData.orderNumber.trim().toUpperCase();
        const [ord] = await db
          .select({ id: orders.id })
          .from(orders)
          .where(eq(orders.orderNumber, cleanOrderNumber))
          .limit(1);
        if (ord) matchedOrderId = ord.id;
      } catch {
        // Non-fatal, ticket continues without order FK
      }
    }

    // 3. Insert into tickets table
    const subjectLine = `[${formData.category}] ${formData.subject.trim()}${formData.orderNumber?.trim() ? ` (Order #${formData.orderNumber.trim()})` : ''}`;
    const [newTicket] = await db
      .insert(tickets)
      .values({
        profileId: targetProfileId,
        orderId: matchedOrderId,
        subject: subjectLine,
        priority: 'medium',
        status: 'open',
      })
      .returning({ id: tickets.id, subject: tickets.subject });

    // 4. Insert initial message into ticketMessages table
    await db.insert(ticketMessages).values({
      ticketId: newTicket.id,
      senderId: targetProfileId,
      message: `Customer Inquiry from: ${formData.name.trim()} <${formData.email.trim()}>\nCategory: ${formData.category}\n${formData.orderNumber?.trim() ? `Order Number: ${formData.orderNumber.trim()}\n` : ''}\nMessage:\n${formData.message.trim()}`,
      attachments: [],
    });

    const displayTicketCode = newTicket.id.slice(0, 8).toUpperCase();

    // 5. Instantly invalidate cache and revalidate admin ticket moderation queue
    revalidatePath('/admin/tickets');
    revalidatePath('/admin');
    revalidatePath('/help');
    revalidatePath('/contact');

    return {
      success: true,
      ticketId: displayTicketCode,
    };
  } catch (err: any) {
    console.error('[submitCustomerSupportTicketAction] Error creating ticket:', err);
    return { success: false, error: err?.message || 'Failed to submit support ticket.' };
  }
}

