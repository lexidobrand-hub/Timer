import { toast } from 'sonner';

/**
 * Displays a consistent, actionable toast notification when adding a product to the shopping bag,
 * with a direct Checkout shortcut.
 */
export function showAddedToCartToast(
  productId: string,
  productName: string,
  optionsLabel?: string
) {
  toast.success(
    `Added ${productName}${optionsLabel ? ` (${optionsLabel})` : ''} to bag`,
    {
      id: `cart-${productId}`,
      action: {
        label: 'Checkout',
        onClick: () => {
          if (typeof window !== 'undefined') {
            window.location.href = '/checkout';
          }
        },
      },
    }
  );
}
