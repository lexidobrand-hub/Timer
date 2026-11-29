'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { formatPrice } from '@/core/pricing/format-price';
import { useCart } from '@/components/commerce/cart-context';
import { findSelectedVariant, isOptionCombinationAvailable } from '@/core/product/variant';
import { type StorefrontVariant } from '@/core/product/product.types';
import { type UnifiedProduct, type UnifiedProductOption } from './product-adapter';
import { getProductVariantsAction } from '@/app/actions/product-variants';
import { toast } from 'sonner';
import { ShoppingBag, Sparkles, X, Check, Loader2 } from 'lucide-react';
import { Price } from './price';

export interface QuickAddModalProps {
  product: UnifiedProduct | null;
  isOpen: boolean;
  onClose: () => void;
}

export function QuickAddModal({ product, isOpen, onClose }: QuickAddModalProps) {
  const { addItem } = useCart();
  const [variants, setVariants] = React.useState<StorefrontVariant[]>([]);
  const [options, setOptions] = React.useState<UnifiedProductOption[]>([]);
  const [selectedOptions, setSelectedOptions] = React.useState<Record<string, string>>({});
  const [quantity, setQuantity] = React.useState(1);
  const [isAdding, setIsAdding] = React.useState(false);
  const [isLoadingVariants, setIsLoadingVariants] = React.useState(false);

  // Initialize options and variants when opened
  React.useEffect(() => {
    if (!isOpen || !product) return;

    setQuantity(1);

    const hasLoadedVariants = product.variants && product.variants.length > 0;
    const hasLoadedOptions = product.options && product.options.length > 0;

    if (hasLoadedVariants && hasLoadedOptions) {
      setVariants(product.variants || []);
      setOptions(product.options || []);
      initializeSelections(product.options || []);
    } else {
      // Lazy fetch full variant matrices if not already pre-populated
      setIsLoadingVariants(true);
      getProductVariantsAction(product.id || product.slug)
        .then((res) => {
          if (res.success && res.product) {
            const fetchedVariants = res.product.variants || [];
            const fetchedOptions = res.product.options || product.options || [];
            setVariants(fetchedVariants);
            setOptions(fetchedOptions);
            initializeSelections(fetchedOptions);
          } else {
            // Use adapter fallback options
            setVariants(product.variants || []);
            setOptions(product.options || []);
            initializeSelections(product.options || []);
          }
        })
        .catch(() => {
          setVariants(product.variants || []);
          setOptions(product.options || []);
          initializeSelections(product.options || []);
        })
        .finally(() => {
          setIsLoadingVariants(false);
        });
    }
  }, [isOpen, product]);

  const initializeSelections = (opts: UnifiedProductOption[]) => {
    const initial: Record<string, string> = {};
    opts.forEach((opt) => {
      if (opt.values && opt.values.length > 0) {
        // Prefer size 'M' if exists, otherwise first value
        const preferred =
          opt.values.find((v) => v.value.toUpperCase() === 'M') || opt.values[0];
        initial[opt.name] = preferred.value;
      }
    });
    setSelectedOptions(initial);
  };

  if (!product) return null;

  const activeVariant = findSelectedVariant(variants, selectedOptions);

  const activePrice =
    activeVariant?.price !== null && activeVariant?.price !== undefined
      ? activeVariant.price
      : product.price;

  const activeCompareAtPrice =
    activeVariant?.compareAtPrice !== null && activeVariant?.compareAtPrice !== undefined
      ? activeVariant.compareAtPrice
      : product.compareAtPrice;

  const stockLimit = activeVariant !== null ? activeVariant.quantity : product.quantity ?? 10;
  const isOutOfStock = !product.inStock || stockLimit <= 0;

  const primaryImage = product.images[0] || product.imageUrl || '';

  const handleOptionChange = (optionName: string, value: string) => {
    setSelectedOptions((prev) => {
      const updated = { ...prev };
      Object.keys(updated).forEach((k) => {
        if (k.trim().toLowerCase() === optionName.trim().toLowerCase()) {
          delete updated[k];
        }
      });
      updated[optionName] = value;
      return updated;
    });
    setQuantity(1);
  };

  const handleAddToCart = () => {
    if (isOutOfStock) {
      toast.error('The selected variant combination is currently out of stock.');
      return;
    }

    setIsAdding(true);

    const variantImg =
      activeVariant?.id && product.images.length > 0
        ? product.images.find((img) => typeof img === 'object' && (img as any).variantId === activeVariant.id)
        : null;

    const finalImage =
      (variantImg && typeof variantImg === 'string' ? variantImg : (variantImg as any)?.url) ||
      primaryImage;

    addItem({
      productId: product.id,
      variantId: activeVariant?.id || null,
      name: product.name,
      slug: product.slug,
      imageUrl: finalImage,
      price: activePrice,
      options: selectedOptions,
      quantity,
      stockLimit,
    });

    const optionsLabel = Object.values(selectedOptions).join(' · ');
    toast.success(`Added ${product.name}${optionsLabel ? ` (${optionsLabel})` : ''} to bag!`, {
      id: `cart-${product.id}`,
    });

    setIsAdding(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden rounded-none border border-border bg-background shadow-2xl">
        <DialogHeader className="sr-only">
          <DialogTitle>Quick Add: {product.name}</DialogTitle>
          <DialogDescription>Select color, size and options to add item to your shopping bag</DialogDescription>
        </DialogHeader>

        {/* Header Preview Bar */}
        <div className="p-4 sm:p-5 flex items-start gap-4 border-b border-border bg-muted/15">
          <div className="relative h-20 w-16 bg-muted shrink-0 overflow-hidden border border-border">
            {primaryImage ? (
              <Image
                src={primaryImage}
                alt={product.name}
                fill
                className="object-cover object-center"
                sizes="80px"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-muted text-muted-foreground text-[10px]">
                No Image
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 pr-6">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground block">
              {product.brand || 'ATELIER COLLECTION'}
            </span>
            <h3 className="font-heading font-black text-sm uppercase tracking-tight text-foreground truncate mt-0.5">
              {product.name}
            </h3>

            {/* Dynamic Variant Price */}
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-base font-black font-heading tracking-tight text-foreground">
                {formatPrice(activePrice)}
              </span>
              {activeCompareAtPrice && activeCompareAtPrice > activePrice && (
                <span className="text-xs text-muted-foreground line-through font-mono">
                  {formatPrice(activeCompareAtPrice)}
                </span>
              )}
              {activeCompareAtPrice && activeCompareAtPrice > activePrice && (
                <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {Math.round(((activeCompareAtPrice - activePrice) / activeCompareAtPrice) * 100)}% OFF
                </span>
              )}
            </div>
            {activeVariant?.sku && (
              <span className="text-[9px] font-mono text-muted-foreground mt-0.5 block">
                SKU: {activeVariant.sku}
              </span>
            )}
          </div>
        </div>

        {/* Options & Selectors Container */}
        <div className="p-4 sm:p-5 space-y-4 max-h-[60vh] overflow-y-auto">
          {isLoadingVariants ? (
            <div className="py-8 flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-xs font-mono">Loading options & variants...</span>
            </div>
          ) : (
            <>
              {options.map((opt) => {
                const isColor = opt.name.toLowerCase().includes('color');
                const selectedVal = Object.entries(selectedOptions).find(
                  ([k]) => k.trim().toLowerCase() === opt.name.trim().toLowerCase()
                )?.[1];

                return (
                  <div key={opt.id || opt.name} className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-heading font-black uppercase tracking-wider text-foreground">
                        {opt.name}
                        {selectedVal && (
                          <span className="ml-1.5 font-normal text-muted-foreground font-sans lowercase capitalize">
                            — {selectedVal}
                          </span>
                        )}
                      </span>
                      {opt.name.toLowerCase().includes('size') && (
                        <span className="text-[10px] uppercase font-bold text-muted-foreground font-mono">
                          Standard Fit
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {opt.values.map((val) => {
                        const isActive = Object.entries(selectedOptions).some(
                          ([k, v]) =>
                            k.trim().toLowerCase() === opt.name.trim().toLowerCase() &&
                            v.trim().toLowerCase() === val.value.trim().toLowerCase()
                        );

                        const isAvailable =
                          variants.length > 0
                            ? isOptionCombinationAvailable(
                                variants,
                                opt.name,
                                val.value,
                                selectedOptions
                              )
                            : true;

                        if (isColor) {
                          const swatchColor = val.colorHex || val.value.toLowerCase();
                          return (
                            <button
                              key={val.id || val.value}
                              type="button"
                              onClick={() => handleOptionChange(opt.name, val.value)}
                              className={`h-9 px-3 border rounded-none font-heading text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-all ${
                                isActive
                                  ? 'bg-neutral-950 text-white border-neutral-950 font-black shadow-xs dark:bg-white dark:text-neutral-950 dark:border-white ring-1 ring-offset-1 ring-neutral-950 dark:ring-white'
                                  : isAvailable
                                  ? 'bg-white text-neutral-950 border-neutral-300 hover:border-neutral-950 dark:bg-neutral-900 dark:text-white dark:border-neutral-700'
                                  : 'bg-neutral-50 text-neutral-400 border-neutral-200 opacity-60 dark:bg-neutral-950 dark:text-neutral-500'
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                                style={{ backgroundColor: swatchColor }}
                              />
                              <span>{val.value}</span>
                            </button>
                          );
                        }

                        return (
                          <button
                            key={val.id || val.value}
                            type="button"
                            onClick={() => handleOptionChange(opt.name, val.value)}
                            className={`h-10 min-w-[48px] px-3 border rounded-none font-heading font-bold text-xs uppercase tracking-wider flex items-center justify-center cursor-pointer transition-all ${
                              isActive
                                ? 'bg-neutral-950 text-white border-neutral-950 font-black shadow-xs dark:bg-white dark:text-neutral-950 dark:border-white'
                                : isAvailable
                                ? 'bg-white text-neutral-950 border-neutral-300 hover:border-neutral-950 dark:bg-neutral-900 dark:text-white dark:border-neutral-700'
                                : 'bg-neutral-50 text-neutral-400 border-neutral-200 line-through opacity-60 dark:bg-neutral-950 dark:text-neutral-500'
                            }`}
                          >
                            {val.value}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Quantity Stepper & Stock limit indicator */}
              <div className="pt-2 flex items-center justify-between border-t border-border/60">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-heading font-black uppercase tracking-wider text-foreground">
                    QUANTITY
                  </span>
                  <div className="flex items-center border border-border">
                    <button
                      type="button"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="h-8 w-8 flex items-center justify-center font-bold hover:bg-muted text-foreground disabled:opacity-40 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="h-8 w-8 flex items-center justify-center text-xs font-bold font-mono text-foreground border-x border-border">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      disabled={quantity >= stockLimit}
                      onClick={() => setQuantity((q) => Math.min(stockLimit, q + 1))}
                      className="h-8 w-8 flex items-center justify-center font-bold hover:bg-muted text-foreground disabled:opacity-40 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                {stockLimit > 0 && stockLimit <= 5 && (
                  <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Only {stockLimit} left
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer CTA */}
        <div className="p-4 sm:p-5 border-t border-border bg-muted/15 flex gap-3">
          <button
            type="button"
            disabled={isAdding || isOutOfStock || isLoadingVariants}
            onClick={handleAddToCart}
            className="flex-1 h-12 bg-foreground text-background hover:opacity-90 font-heading font-black text-xs sm:text-sm uppercase tracking-[0.2em] rounded-none shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ShoppingBag className="w-4 h-4" />
            {isAdding
              ? 'ADDING TO BAG...'
              : isOutOfStock
              ? 'OUT OF STOCK'
              : `ADD TO BAG • ${formatPrice(activePrice * quantity)}`}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
