'use server';

import { db } from '@/lib/db';
import { products } from '@/lib/db/schema/catalog/products';
import {
  productVariants,
  globalAttributes,
  globalAttributeValues,
  variantAttributeValues,
} from '@/lib/db/schema/catalog/variants';
import { productImages } from '@/lib/db/schema/catalog/images';
import { eq, and, or, asc, inArray } from 'drizzle-orm';
import { type StorefrontVariant } from '@/core/product/product.types';

export interface ProductQuickDetailsResult {
  success: boolean;
  product?: {
    id: string;
    name: string;
    slug: string;
    price: number;
    compareAtPrice: number | null;
    images: string[];
    variants: StorefrontVariant[];
    options: Array<{
      id: string;
      name: string;
      values: Array<{ id: string; value: string; colorHex?: string | null }>;
    }>;
  };
  error?: string;
}

/**
 * Server action to fetch authoritative variant and option data for Quick Add / Quick View.
 */
export async function getProductVariantsAction(
  productIdOrSlug: string
): Promise<ProductQuickDetailsResult> {
  try {
    const cleanIdOrSlug = decodeURIComponent(productIdOrSlug).trim().toLowerCase();

    // 1. Locate product
    const [matchedProduct] = await db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        price: products.price,
        compareAtPrice: products.compareAtPrice,
        status: products.status,
      })
      .from(products)
      .where(
        and(
          or(
            eq(products.id, cleanIdOrSlug),
            eq(products.slug, cleanIdOrSlug),
            eq(products.id, productIdOrSlug)
          ),
          eq(products.status, 'active')
        )
      )
      .limit(1);

    if (!matchedProduct) {
      return { success: false, error: 'Product not found or inactive' };
    }

    // 2. Fetch images & active variants
    const [imagesRaw, variantsRaw] = await Promise.all([
      db
        .select({ url: productImages.url })
        .from(productImages)
        .where(eq(productImages.productId, matchedProduct.id))
        .orderBy(asc(productImages.sortOrder)),
      db
        .select({
          id: productVariants.id,
          sku: productVariants.sku,
          price: productVariants.price,
          compareAtPrice: productVariants.compareAtPrice,
          stock: productVariants.stock,
          imageUrl: productVariants.imageUrl,
        })
        .from(productVariants)
        .where(
          and(
            eq(productVariants.productId, matchedProduct.id),
            eq(productVariants.status, 'active')
          )
        ),
    ]);

    const varIds = variantsRaw.map((v) => v.id);
    const varOptionValues =
      varIds.length > 0
        ? await db
            .select({
              variantId: variantAttributeValues.variantId,
              optionName: globalAttributes.name,
              optionValue: globalAttributeValues.value,
              colorHex: globalAttributeValues.colorHex,
            })
            .from(variantAttributeValues)
            .innerJoin(
              globalAttributeValues,
              eq(variantAttributeValues.attributeValueId, globalAttributeValues.id)
            )
            .innerJoin(
              globalAttributes,
              eq(globalAttributeValues.attributeId, globalAttributes.id)
            )
            .where(inArray(variantAttributeValues.variantId, varIds))
        : [];

    // 3. Map StorefrontVariants
    const mappedVariants: StorefrontVariant[] = variantsRaw.map((v) => {
      const optionsDict: Record<string, string> = {};
      varOptionValues
        .filter((vov) => vov.variantId === v.id)
        .forEach((vov) => {
          optionsDict[vov.optionName] = vov.optionValue;
        });

      return {
        id: v.id,
        sku: v.sku,
        price: v.price ? parseFloat(v.price) : null,
        compareAtPrice: v.compareAtPrice ? parseFloat(v.compareAtPrice) : null,
        quantity: v.stock ?? 10,
        options: optionsDict,
      };
    });

    // 4. Derive distinct options (Color, Size, etc.)
    const optionsMap: Record<
      string,
      Map<string, { id: string; value: string; colorHex?: string | null }>
    > = {};

    varOptionValues.forEach((vov) => {
      if (!optionsMap[vov.optionName]) {
        optionsMap[vov.optionName] = new Map();
      }
      if (!optionsMap[vov.optionName].has(vov.optionValue)) {
        optionsMap[vov.optionName].set(vov.optionValue, {
          id: `opt-val-${vov.optionValue.toLowerCase().replace(/\s+/g, '-')}`,
          value: vov.optionValue,
          colorHex: vov.colorHex || null,
        });
      }
    });

    const options = Object.entries(optionsMap).map(([optName, valMap], idx) => ({
      id: `opt-${idx}-${optName.toLowerCase()}`,
      name: optName,
      values: Array.from(valMap.values()),
    }));

    return {
      success: true,
      product: {
        id: matchedProduct.id,
        name: matchedProduct.name,
        slug: matchedProduct.slug,
        price: parseFloat(matchedProduct.price),
        compareAtPrice: matchedProduct.compareAtPrice
          ? parseFloat(matchedProduct.compareAtPrice)
          : null,
        images: imagesRaw.map((img) => img.url),
        variants: mappedVariants,
        options,
      },
    };
  } catch (error: any) {
    console.error('Error fetching product variants for quick view/add:', error);
    return {
      success: false,
      error: error?.message || 'Failed to fetch variants',
    };
  }
}
