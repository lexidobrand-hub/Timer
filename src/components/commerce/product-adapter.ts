import { type StorefrontVariant } from '@/core/product/product.types';

export interface UnifiedProductOptionValue {
  id?: string;
  value: string;
  colorHex?: string | null;
}

export interface UnifiedProductOption {
  id?: string;
  name: string;
  values: UnifiedProductOptionValue[];
}

export interface UnifiedProduct {
  id: string;
  name: string;
  slug: string;
  sku?: string;
  description?: string;
  price: number;
  compareAtPrice?: number;
  category?: string;
  rating?: number;
  reviewCount?: number;
  images: string[];
  badges?: string[];
  inStock?: boolean;
  status?: string;
  quantity?: number;
  isNew?: boolean;
  imageUrl?: string;
  fit?: string;
  brand?: string;
  colors?: string[];
  attributes?: Array<{ name: string; value: string }>;
  variants?: StorefrontVariant[];
  options?: UnifiedProductOption[];
}

/**
 * Normalizes any raw product model (ProductCardModel, CatalogProduct, ProductData)
 * into a standard UnifiedProduct structure used by the e-commerce product card system.
 */
export function normalizeProduct(product: any): UnifiedProduct {
  if (!product) {
    return {
      id: '',
      name: 'Product',
      slug: '',
      price: 0,
      images: ['https://images.unsplash.com/photo-1523381210434-271e8be1f52b?q=80&w=600&auto=format&fit=crop'],
    };
  }

  const rawPrice = product.price;
  const price = typeof rawPrice === 'number' ? rawPrice : parseFloat(rawPrice) || 0;

  const rawCompare = product.compareAtPrice;
  const compareAtPrice =
    rawCompare !== undefined && rawCompare !== null && rawCompare !== ''
      ? typeof rawCompare === 'number'
        ? rawCompare
        : parseFloat(rawCompare)
      : undefined;

  let images: string[] = [];
  if (Array.isArray(product.images)) {
    images = product.images
      .map((img: any) => (typeof img === 'string' ? img : img?.url))
      .filter(Boolean);
  }
  if (images.length === 0 && product.imageUrl) {
    images = [product.imageUrl];
  }
  // When no image is present, keep images as empty array so UI shows proper 'No Image Found' fallback

  const category = product.category || product.categoryName || undefined;

  const rating =
    product.rating !== undefined && product.rating !== null ? Number(product.rating) : undefined;
  const reviewCount =
    product.reviewCount !== undefined
      ? Number(product.reviewCount)
      : product.reviewsCount !== undefined
      ? Number(product.reviewsCount)
      : undefined;

  let badges: string[] = [];
  if (Array.isArray(product.badges)) {
    badges = [...product.badges];
  } else {
    if (product.isNew) badges.push('NEW');
  }

  const quantity = typeof product.quantity === 'number' ? product.quantity : 10;
  const inStock =
    product.inStock !== undefined
      ? Boolean(product.inStock)
      : product.status !== 'out_of_stock' && quantity > 0;

  // Extract raw variants
  const rawVariants: any[] = Array.isArray(product.variants) ? product.variants : [];
  const variants: StorefrontVariant[] = rawVariants.map((v: any) => ({
    id: String(v.id),
    sku: String(v.sku || ''),
    price:
      v.price !== null && v.price !== undefined
        ? typeof v.price === 'number'
          ? v.price
          : parseFloat(v.price)
        : null,
    compareAtPrice:
      v.compareAtPrice !== null && v.compareAtPrice !== undefined
        ? typeof v.compareAtPrice === 'number'
          ? v.compareAtPrice
          : parseFloat(v.compareAtPrice)
        : null,
    quantity: typeof v.quantity === 'number' ? v.quantity : 10,
    options: typeof v.options === 'object' && v.options !== null ? v.options : {},
  }));

  // Resolve options
  let options: UnifiedProductOption[] = [];
  if (Array.isArray(product.options) && product.options.length > 0) {
    options = product.options.map((opt: any, idx: number) => ({
      id: opt.id || `opt-${idx}`,
      name: opt.name,
      values: Array.isArray(opt.values)
        ? opt.values.map((val: any, vIdx: number) => ({
            id: val.id || `val-${vIdx}`,
            value: typeof val === 'string' ? val : val.value,
            colorHex: typeof val === 'object' ? val.colorHex || null : null,
          }))
        : [],
    }));
  } else if (variants.length > 0) {
    // Reconstruct options from variant dimensions
    const optMap: Record<string, Set<string>> = {};
    variants.forEach((v) => {
      Object.entries(v.options || {}).forEach(([k, val]) => {
        if (!optMap[k]) optMap[k] = new Set();
        if (typeof val === 'string' && val.trim()) optMap[k].add(val.trim());
      });
    });

    options = Object.entries(optMap).map(([name, vals], idx) => ({
      id: `opt-${idx}-${name.toLowerCase()}`,
      name,
      values: Array.from(vals).map((val, vIdx) => ({
        id: `opt-${idx}-val-${vIdx}`,
        value: val,
      })),
    }));
  }

  // Extract colors
  const resolvedColors: string[] =
    Array.isArray(product.colors) && product.colors.length > 0
      ? product.colors
      : options.find((o) => o.name?.toLowerCase() === 'color')?.values?.map((v) => v.value) ||
        product.attributes?.filter((a: any) => a.name?.toLowerCase() === 'color')?.map((a: any) => a.value) ||
        [];

  // Fallback: If apparel with no size option, provide standard sizes
  const isClothing = !!(
    product.gender ||
    product.fit ||
    product.material ||
    (category &&
      /men|women|clothing|t-shirt|shirt|hoodie|jeans|pant|dress|jacket|top|sweatshirt/i.test(
        category
      ))
  );

  if (!options.some((o) => o.name.toLowerCase() === 'size') && isClothing) {
    options.push({
      id: 'opt-size',
      name: 'Size',
      values: [
        { id: 'sz-s', value: 'S' },
        { id: 'sz-m', value: 'M' },
        { id: 'sz-l', value: 'L' },
        { id: 'sz-xl', value: 'XL' },
      ],
    });
  }

  return {
    id: String(product.id || ''),
    name: String(product.name || 'Untitled Product'),
    slug: String(product.slug || ''),
    sku: product.sku ? String(product.sku) : undefined,
    description: product.description ? String(product.description) : undefined,
    price,
    compareAtPrice: compareAtPrice && compareAtPrice > price ? compareAtPrice : undefined,
    category,
    rating,
    reviewCount,
    images,
    badges,
    inStock,
    status: product.status || (inStock ? 'active' : 'out_of_stock'),
    quantity,
    isNew: Boolean(product.isNew),
    imageUrl: images[0],
    fit: product.fit || undefined,
    brand: product.brand || product.brandName || product.vendor || undefined,
    colors: resolvedColors,
    attributes: product.attributes || [],
    variants,
    options,
  };
}
