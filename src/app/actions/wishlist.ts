'use server';

import { getCurrentUser } from '@/core/auth/session';
import { wishlistService } from '@/core/wishlist/wishlist.service';
import { wishlistRepository } from '@/core/wishlist/wishlist.repository';
import { revalidatePath } from 'next/cache';

/**
 * Helper to safely extract error message from unknown catch blocks.
 */
function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return 'An unexpected error occurred';
}

/**
 * Lightweight server action returning only saved product IDs for the current user.
 */
export async function getWishlistProductIdsAction(): Promise<{
  success: boolean;
  productIds: string[];
}> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: true, productIds: [] };
    }
    const productIds = await wishlistRepository.getWishlistProductIds(user.id);
    return { success: true, productIds };
  } catch {
    return { success: false, productIds: [] };
  }
}

/**
 * Server action to toggle wishlist item saved status.
 * Returns true if added, false if removed.
 * Only revalidates the personal /account/wishlist route (never invalidates global catalog caches).
 */
export async function toggleWishlistAction(
  productId: string
): Promise<{ success: boolean; isSaved?: boolean; error?: string }> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: 'Please log in to save items to your wishlist.' };
    }

    const isSaved = await wishlistService.toggleItem(user.id, productId);

    revalidatePath('/account/wishlist');

    return { success: true, isSaved };
  } catch (err) {
    return { success: false, error: getErrorMessage(err) };
  }
}
