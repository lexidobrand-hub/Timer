'use server';

import { db } from '@/lib/db';
import { cmsSiteSettings } from '@/lib/db/schema/cms';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import {
  type StoreProfile,
  DEFAULT_STORE_PROFILE,
} from '@/core/config/store-profile';
import { getCurrentProfile } from '@/core/auth/session';
import { getLogisticsConfig, saveLogisticsConfig } from '@/lib/shipping/logistics-manager';

const STORE_PROFILE_STORAGE_KEY = 'store_profile';

export async function getStoreProfileAction(): Promise<{
  success: boolean;
  profile: StoreProfile;
}> {
  try {
    if (db) {
      const [res] = await db
        .select()
        .from(cmsSiteSettings)
        .where(eq(cmsSiteSettings.key, STORE_PROFILE_STORAGE_KEY))
        .limit(1);

      if (res && res.value) {
        return {
          success: true,
          profile: {
            ...DEFAULT_STORE_PROFILE,
            ...(res.value as Partial<StoreProfile>),
            registeredAddress: {
              ...DEFAULT_STORE_PROFILE.registeredAddress,
              ...((res.value as any)?.registeredAddress || {}),
            },
            warehouseAddress: {
              ...DEFAULT_STORE_PROFILE.warehouseAddress,
              ...((res.value as any)?.warehouseAddress || {}),
            },
          },
        };
      }
    }
  } catch (err) {
    console.warn('Failed to retrieve store profile:', err);
  }

  return { success: true, profile: DEFAULT_STORE_PROFILE };
}

export async function updateStoreProfileAction(
  profile: Partial<StoreProfile>
): Promise<{ success: boolean; error?: string }> {
  try {
    const actor = await getCurrentProfile();
    if (!actor || (actor.role !== 'admin' && actor.role !== 'staff')) {
      if (process.env.NODE_ENV === 'production') {
        return { success: false, error: 'Unauthorized: Admin privileges required.' };
      }
    }

    const { profile: current } = await getStoreProfileAction();
    const merged: StoreProfile = {
      ...current,
      ...profile,
      registeredAddress: {
        ...current.registeredAddress,
        ...(profile.registeredAddress || {}),
      },
      warehouseAddress: {
        ...current.warehouseAddress,
        ...(profile.warehouseAddress || {}),
      },
    };

    if (db) {
      await db
        .insert(cmsSiteSettings)
        .values({
          key: STORE_PROFILE_STORAGE_KEY,
          value: merged,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: cmsSiteSettings.key,
          set: {
            value: merged,
            updatedAt: new Date(),
          },
        });

      // Synchronize pickup pincode with logistics config if warehouse pincode changed
      if (merged.warehouseAddress?.postalCode) {
        try {
          const logConfig = await getLogisticsConfig();
          if (logConfig.defaultPickupPincode !== merged.warehouseAddress.postalCode) {
            await saveLogisticsConfig({
              ...logConfig,
              defaultPickupPincode: merged.warehouseAddress.postalCode,
            });
          }
        } catch (syncErr) {
          console.warn('Could not auto-sync logistics pickup pincode:', syncErr);
        }
      }
    }

    revalidatePath('/admin');
    revalidatePath('/admin/settings');
    revalidatePath('/admin/orders');
    return { success: true };
  } catch (err: any) {
    console.error('Failed to update store profile:', err);
    return { success: false, error: err.message || 'Failed to update store profile.' };
  }
}
