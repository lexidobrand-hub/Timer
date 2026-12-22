'use client';

import * as React from 'react';
import { useSupabase } from '@/providers/SupabaseProvider';
import { getWishlistProductIdsAction, toggleWishlistAction } from '@/app/actions/wishlist';
import { toast } from 'sonner';

export interface WishlistContextValue {
  wishlistedIds: Set<string>;
  isHydrated: boolean;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (productId: string) => Promise<boolean>;
  count: number;
}

const WishlistContext = React.createContext<WishlistContextValue | null>(null);

const STORAGE_KEY_PREFIX = 'lexido_wishlist_ids_';

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const supabaseContext = useSupabase();
  const user = supabaseContext?.user ?? null;

  const [wishlistedIds, setWishlistedIds] = React.useState<Set<string>>(() => new Set());
  const [isHydrated, setIsHydrated] = React.useState(false);
  const inFlightRef = React.useRef<Set<string>>(new Set());

  React.useEffect(() => {
    let active = true;

    if (!user?.id) {
      setWishlistedIds(new Set());
      setIsHydrated(true);
      return;
    }

    const storageKey = `${STORAGE_KEY_PREFIX}${user.id}`;
    // Instant hydration from sessionStorage while verifying with DB
    try {
      const cached = sessionStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          setWishlistedIds(new Set(parsed));
        }
      }
    } catch {
      // Ignore storage errors
    }

    getWishlistProductIdsAction()
      .then((res) => {
        if (!active) return;
        if (res.success && Array.isArray(res.productIds)) {
          const nextSet = new Set(res.productIds);
          setWishlistedIds(nextSet);
          try {
            sessionStorage.setItem(storageKey, JSON.stringify(res.productIds));
          } catch {}
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsHydrated(true);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const isWishlisted = React.useCallback(
    (productId: string) => wishlistedIds.has(productId),
    [wishlistedIds]
  );

  const toggleWishlist = React.useCallback(
    async (productId: string): Promise<boolean> => {
      if (!user?.id) {
        toast.error('Please sign in to save items to your wishlist.', {
          id: `wishlist-auth-${productId}`,
          action: {
            label: 'Sign In',
            onClick: () => {
              if (typeof window !== 'undefined') {
                const next = encodeURIComponent(window.location.pathname + window.location.search);
                window.location.href = `/login?redirect=${next}`;
              }
            },
          },
        });
        return false;
      }

      if (inFlightRef.current.has(productId)) {
        return wishlistedIds.has(productId);
      }

      const wasSaved = wishlistedIds.has(productId);
      const optimisticSaved = !wasSaved;

      // 1. Instant 0ms optimistic update
      setWishlistedIds((prev) => {
        const next = new Set(prev);
        if (optimisticSaved) {
          next.add(productId);
        } else {
          next.delete(productId);
        }
        try {
          sessionStorage.setItem(`${STORAGE_KEY_PREFIX}${user.id}`, JSON.stringify(Array.from(next)));
        } catch {}
        return next;
      });

      toast.success(optimisticSaved ? 'Added to wishlist!' : 'Removed from wishlist.', {
        id: `wishlist-${productId}`,
      });

      inFlightRef.current.add(productId);
      try {
        const res = await toggleWishlistAction(productId);
        if (!res.success) {
          // Rollback on failure
          setWishlistedIds((prev) => {
            const rollback = new Set(prev);
            if (wasSaved) {
              rollback.add(productId);
            } else {
              rollback.delete(productId);
            }
            try {
              sessionStorage.setItem(
                `${STORAGE_KEY_PREFIX}${user.id}`,
                JSON.stringify(Array.from(rollback))
              );
            } catch {}
            return rollback;
          });
          toast.error(res.error || 'Failed to update wishlist.', {
            id: `wishlist-${productId}`,
          });
          return wasSaved;
        }
        return !!res.isSaved;
      } catch {
        // Rollback on network error
        setWishlistedIds((prev) => {
          const rollback = new Set(prev);
          if (wasSaved) {
            rollback.add(productId);
          } else {
            rollback.delete(productId);
          }
          return rollback;
        });
        toast.error('Could not update wishlist.', {
          id: `wishlist-${productId}`,
        });
        return wasSaved;
      } finally {
        inFlightRef.current.delete(productId);
      }
    },
    [user?.id, wishlistedIds]
  );

  const value = React.useMemo(
    () => ({
      wishlistedIds,
      isHydrated,
      isWishlisted,
      toggleWishlist,
      count: wishlistedIds.size,
    }),
    [wishlistedIds, isHydrated, isWishlisted, toggleWishlist]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue | null {
  return React.useContext(WishlistContext);
}
