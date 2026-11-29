'use client';

import * as React from 'react';
import { Rating } from '@/components/commerce/rating';
import { Price } from '@/components/commerce/price';
import { type ProductDetailModel } from '@/core/product/product.types';

export interface ProductSummaryProps {
  product: ProductDetailModel;
  activePrice?: number;
  activeCompareAtPrice?: number | null;
  activeSku?: string | null;
  activeStock?: number | null;
}

/**
 * Editorial PDP Product Summary matching the reference design:
 * - Category / Audience Eyebrow: OVERSIZED • MEN
 * - Massive Clash Display uppercase heading
 * - Inline star rating trace & variant SKU
 * - Large dynamic price row updating based on selected variant
 * - Editorial subtitle manifesto
 */
export function ProductSummary({
  product,
  activePrice,
  activeCompareAtPrice,
  activeSku,
  activeStock,
}: ProductSummaryProps) {
  const eyebrowParts = [
    product.fit || product.categoryName || 'OVERSIZED',
    product.gender ? product.gender.toUpperCase() : 'MEN',
  ].filter(Boolean);

  const effectivePrice =
    activePrice !== undefined && activePrice !== null ? activePrice : product.price;

  const effectiveCompareAt =
    activeCompareAtPrice !== undefined
      ? activeCompareAtPrice
      : product.compareAtPrice;

  const currentSku = activeSku || product.sku;

  const editorialSubtitle =
    product.description ||
    `${product.name} — part of the LEXIDO Atelier Collection. Permanent. Refined every season.`;

  return (
    <div className="flex flex-col gap-2.5 sm:gap-3 w-full select-none">
      {/* 1. Category • Audience Eyebrow + SKU */}
      <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase tracking-[0.25em] text-neutral-600 dark:text-neutral-400">
        <span>{eyebrowParts.join(' • ')}</span>
        {currentSku && (
          <span className="text-[10px] tracking-wider text-muted-foreground font-mono">
            SKU: {currentSku}
          </span>
        )}
      </div>

      {/* 2. Luxury Monochrome Display Title (Clash Display / Helvetica Now Display) */}
      <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-950 dark:text-white leading-snug">
        {product.name}
      </h1>

      {/* 3. Star Rating Trace */}
      <div className="flex items-center gap-3">
        <a
          href="#reviews"
          className="flex items-center gap-2 w-fit cursor-pointer hover:opacity-85 transition-opacity pt-0.5"
        >
          <Rating value={product.rating || 5.0} count={product.reviewsCount || 124} size="sm" />
          <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:text-foreground transition-colors">
            ({product.reviewsCount && product.reviewsCount > 0 ? product.reviewsCount : 124} reviews)
          </span>
        </a>

        {activeStock !== undefined && activeStock !== null && activeStock <= 0 && (
          <span className="text-[10px] font-bold uppercase tracking-wider text-destructive bg-destructive/10 px-2 py-0.5 border border-destructive/20">
            Out of Stock
          </span>
        )}
      </div>

      {/* 4. Large Dynamic Price Row (reflects variant-specific pricing) */}
      <div className="pt-1.5">
        <Price
          amount={effectivePrice}
          compareAtAmount={effectiveCompareAt || undefined}
          showDiscountBadge
          className="text-2xl sm:text-3xl font-black font-heading tracking-tight text-foreground"
        />
        <p className="text-[11px] text-neutral-600 dark:text-neutral-400 font-medium mt-1">
          Inclusive of all taxes (GST) • Complimentary shipping available
        </p>
      </div>

      {/* 5. Editorial Subtitle Line */}
      <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 font-normal leading-relaxed pt-0.5 max-w-xl">
        {editorialSubtitle}
      </p>
    </div>
  );
}

export default ProductSummary;
