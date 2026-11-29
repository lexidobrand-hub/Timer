'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Star, ShoppingCart, Heart, ExternalLink, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatPrice } from '@/core/pricing/format-price';
import { useCart } from '@/components/commerce/cart-context';
import { toggleWishlistAction } from '@/app/actions/wishlist';
import { findSelectedVariant, isOptionCombinationAvailable } from '@/core/product/variant';
import { type StorefrontVariant } from '@/core/product/product.types';
import { type UnifiedProduct, type UnifiedProductOption } from './product-adapter';
import { getProductVariantsAction } from '@/app/actions/product-variants';
import { toast } from 'sonner';

export type QuickViewProduct = UnifiedProduct;

interface QuickViewModalProps {
  product: QuickViewProduct | null;
  isOpen: boolean;
  onClose: () => void;
}

export function QuickViewModal({ product, isOpen, onClose }: QuickViewModalProps) {
  const { addItem } = useCart();
  const [selectedImageIndex, setSelectedImageIndex] = React.useState(0);
  const [variants, setVariants] = React.useState<StorefrontVariant[]>([]);
  const [options, setOptions] = React.useState<UnifiedProductOption[]>([]);
  const [selectedOptions, setSelectedOptions] = React.useState<Record<string, string>>({});
  const [quantity, setQuantity] = React.useState(1);
  const [isWishlisted, setIsWishlisted] = React.useState(false);
  const [isAdding, setIsAdding] = React.useState(false);
  const [isTogglingWishlist, setIsTogglingWishlist] = React.useState(false);
  const [isLoadingVariants, setIsLoadingVariants] = React.useState(false);

  React.useEffect(() => {
    if (!isOpen || !product) return;

    setSelectedImageIndex(0);
    setQuantity(1);

    const hasLoadedVariants = product.variants && product.variants.length > 0;
    const hasLoadedOptions = product.options && product.options.length > 0;

    if (hasLoadedVariants && hasLoadedOptions) {
      setVariants(product.variants || []);
      setOptions(product.options || []);
      initializeSelections(product.options || []);
    } else {
      setIsLoadingVariants(true);
      getProductVariantsAction(product.id || product.slug)
        .then((res) => {
          if (res.success && res.product) {
            setVariants(res.product.variants || []);
            setOptions(res.product.options || product.options || []);
            initializeSelections(res.product.options || product.options || []);
          } else {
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
        const preferred =
          opt.values.find((v) => v.value.toUpperCase() === 'M') || opt.values[0];
        initial[opt.name] = preferred.value;
      }
    });
    setSelectedOptions(initial);
  };

  if (!product) return null;

  const images =
    product.images && product.images.length > 0
      ? product.images
      : ['https://images.unsplash.com/photo-1523381210434-271e8be1f52b?q=80&w=600&auto=format&fit=crop'];

  const currentImage = images[selectedImageIndex] || images[0];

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

  const discountPercent =
    activeCompareAtPrice && activeCompareAtPrice > activePrice
      ? Math.round(((activeCompareAtPrice - activePrice) / activeCompareAtPrice) * 100)
      : null;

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
    addItem({
      productId: product.id,
      variantId: activeVariant?.id || null,
      name: product.name,
      slug: product.slug,
      imageUrl: currentImage,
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

  const handleWishlistToggle = async () => {
    setIsTogglingWishlist(true);
    try {
      const res = await toggleWishlistAction(product.id);
      if (res.success) {
        setIsWishlisted(!!res.isSaved);
        toast.success(res.isSaved ? 'Added to wishlist!' : 'Removed from wishlist.', {
          id: `wishlist-${product.id}`,
        });
      } else {
        toast.error(res.error || 'Failed to update wishlist.', {
          id: `wishlist-${product.id}`,
        });
      }
    } catch {
      toast.error('Could not update wishlist.', {
        id: `wishlist-${product.id}`,
      });
    } finally {
      setIsTogglingWishlist(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl sm:max-w-4xl p-0 overflow-hidden bg-card border-border rounded-none shadow-2xl">
        <DialogHeader className="sr-only">
          <DialogTitle>{product.name} - Quick View</DialogTitle>
          <DialogDescription>Preview product details, pricing, and add to bag</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-0 max-h-[85vh] overflow-y-auto">
          {/* Left Column: Image Gallery */}
          <div className="bg-muted/30 p-6 flex flex-col items-center justify-between border-b md:border-b-0 md:border-r border-border">
            <div className="relative w-full aspect-[4/5] rounded-none overflow-hidden bg-background shadow-xs border border-border">
              <Image
                src={currentImage}
                alt={product.name}
                fill
                className="object-cover object-center"
                sizes="(max-width: 768px) 100vw, 50vw"
                priority
              />
              {discountPercent && (
                <span className="absolute top-3 left-3 bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider shadow-xs">
                  -{discountPercent}% OFF
                </span>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex gap-2 mt-4 overflow-x-auto w-full pb-1">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImageIndex(idx)}
                    className={`relative w-14 h-16 rounded-none overflow-hidden border transition-all cursor-pointer flex-shrink-0 ${
                      selectedImageIndex === idx
                        ? 'border-neutral-950 dark:border-white ring-1 ring-neutral-950 dark:ring-white'
                        : 'border-border hover:border-muted-foreground'
                    }`}
                  >
                    <Image src={img} alt="" fill className="object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Details & Actions */}
          <div className="p-6 md:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              {/* Category & Stock Badges */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-bold tracking-widest text-muted-foreground uppercase">
                  {product.category || product.fit || 'ATELIER COLLECTION'}
                </span>
                {!isOutOfStock ? (
                  <Badge variant="outline" className="text-[10px] uppercase font-bold border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    In Stock
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px] uppercase font-bold border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400">
                    Out of Stock
                  </Badge>
                )}
              </div>

              {/* Title & SKU */}
              <div>
                <h2 className="text-xl md:text-2xl font-black tracking-tight text-foreground font-heading uppercase leading-tight">
                  {product.name}
                </h2>
                {activeVariant?.sku && (
                  <span className="text-[10px] font-mono text-muted-foreground mt-0.5 block">
                    SKU: {activeVariant.sku}
                  </span>
                )}
              </div>

              {/* Rating */}
              {product.rating !== undefined && product.rating !== null && (
                <div className="flex items-center gap-1.5 text-xs">
                  <div className="flex items-center gap-0.5 text-amber-500">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span className="font-bold text-xs text-foreground">{product.rating}</span>
                  </div>
                  {product.reviewCount !== undefined && (
                    <span className="text-muted-foreground text-xs font-normal">
                      ({product.reviewCount} customer reviews)
                    </span>
                  )}
                </div>
              )}

              {/* Live Variant-Specific Price */}
              <div className="flex items-baseline gap-3 pt-1">
                <span className="text-2xl font-black font-heading tracking-tight text-foreground">
                  {formatPrice(activePrice)}
                </span>
                {activeCompareAtPrice && activeCompareAtPrice > activePrice && (
                  <span className="text-sm text-muted-foreground line-through font-mono">
                    {formatPrice(activeCompareAtPrice)}
                  </span>
                )}
              </div>

              {/* Description */}
              <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                {product.description ||
                  'Crafted with premium materials for maximum comfort and stylish everyday versatility.'}
              </p>

              {/* Dynamic Options (Color, Size) */}
              {isLoadingVariants ? (
                <div className="py-4 flex items-center justify-center gap-2 text-xs text-muted-foreground font-mono">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading options...
                </div>
              ) : (
                <div className="space-y-3.5 pt-2">
                  {options.map((opt) => {
                    const isColor = opt.name.toLowerCase().includes('color');
                    const selectedVal = Object.entries(selectedOptions).find(
                      ([k]) => k.trim().toLowerCase() === opt.name.trim().toLowerCase()
                    )?.[1];

                    return (
                      <div key={opt.id || opt.name} className="space-y-1.5">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-heading font-black uppercase tracking-wider text-foreground">
                            {opt.name}
                            {selectedVal && (
                              <span className="ml-1.5 font-normal text-muted-foreground font-sans lowercase capitalize">
                                — {selectedVal}
                              </span>
                            )}
                          </span>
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
                                      ? 'bg-neutral-950 text-white border-neutral-950 font-black dark:bg-white dark:text-neutral-950 dark:border-white ring-1 ring-offset-1 ring-neutral-950 dark:ring-white'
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
                                className={`h-9 min-w-[44px] px-3 border rounded-none font-heading font-bold text-xs uppercase tracking-wider flex items-center justify-center cursor-pointer transition-all ${
                                  isActive
                                    ? 'bg-neutral-950 text-white border-neutral-950 font-black dark:bg-white dark:text-neutral-950 dark:border-white'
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
                </div>
              )}

              {/* Quantity Selector */}
              <div className="space-y-1.5 pt-2">
                <span className="text-xs font-heading font-black uppercase tracking-wider text-foreground">
                  Quantity
                </span>
                <div className="flex items-center gap-3">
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
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-3 pt-4 border-t border-border">
              <div className="flex gap-3">
                <Button
                  onClick={handleAddToCart}
                  disabled={isAdding || isOutOfStock}
                  className="flex-1 h-12 bg-foreground text-background hover:opacity-90 font-heading font-black text-xs uppercase tracking-[0.2em] rounded-none shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  <ShoppingCart className="h-4 w-4 mr-2" />
                  {isAdding
                    ? 'Adding...'
                    : isOutOfStock
                    ? 'Out of Stock'
                    : `Add to Bag • ${formatPrice(activePrice * quantity)}`}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleWishlistToggle}
                  disabled={isTogglingWishlist}
                  className="h-12 w-12 rounded-none border border-border cursor-pointer hover:border-foreground"
                  aria-label="Wishlist"
                >
                  <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-foreground text-foreground' : ''}`} />
                </Button>
              </div>

              <Button
                variant="ghost"
                asChild
                className="w-full text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer rounded-none"
              >
                <Link href={`/products/${product.slug}`} onClick={onClose}>
                  View Full Product Details <ExternalLink className="h-3.5 w-3.5 ml-1.5 inline" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
