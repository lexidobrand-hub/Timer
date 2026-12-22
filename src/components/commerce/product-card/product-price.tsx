'use client';

import * as React from 'react';
import { useProductCard } from './product-card';
import { formatPrice } from '@/core/pricing/format-price';
import { cn } from '@/core/utils/cn';

export interface ProductCardPriceProps {
  className?: string;
  showCompareAt?: boolean;
}

export function ProductCardPrice({ className, showCompareAt = true }: ProductCardPriceProps) {
  const { product } = useProductCard();
  const hasDiscount = showCompareAt && product.compareAtPrice && product.compareAtPrice > product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.compareAtPrice! - product.price) / product.compareAtPrice!) * 100)
    : 0;

  return (
    <div className={cn('flex items-baseline gap-2 pt-0.5 flex-wrap', className)}>
      <span className="text-sm sm:text-base font-bold text-foreground tracking-tight">
        {formatPrice(product.price)}
      </span>
      {hasDiscount && (
        <>
          <span className="text-[11px] sm:text-xs text-muted-foreground line-through">
            {formatPrice(product.compareAtPrice!)}
          </span>
          {discountPercent > 0 && (
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-tight">
              -{discountPercent}%
            </span>
          )}
        </>
      )}
    </div>
  );
}

export default ProductCardPrice;
