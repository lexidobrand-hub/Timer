import { db } from '@/lib/db';
import { categories } from '@/lib/db/schema/catalog/categories';
import { products } from '@/lib/db/schema/catalog/products';
import { productCategories } from '@/lib/db/schema/catalog/product-taxonomy';
import { brands } from '@/lib/db/schema/catalog/brands';
import { productImages } from '@/lib/db/schema/catalog/images';
import { inventory } from '@/lib/db/schema/inventory';
import { eq, and, or, sql, desc, asc, ilike, inArray } from 'drizzle-orm';
import { type ProductData } from '@/components/commerce/configurable-product-card';
import { type BreadcrumbItem } from '@/components/navigation/Breadcrumb/breadcrumb';

import { DEPARTMENTS } from './departments';
import { getOrSetCached, getCachedCategories } from '@/core/performance/cache';

export const KNOWN_AUDIENCES = new Set(['men', 'women', 'kids', 'unisex', 'baby']);

export interface HierarchicalTaxonomyResolution {
  audience?: string;
  categorySlug?: string;
  subcategorySlug?: string;
  childSlug?: string;
  matchedCategory?: typeof categories.$inferSelect | null;
  matchedChildCategory?: typeof categories.$inferSelect | null;
  matchedProduct?: typeof products.$inferSelect | null;
  isProduct: boolean;
  breadcrumbs: BreadcrumbItem[];
  pageTitle: string;
  pageSubtitle: string;
  pageDescription: string;
  breadcrumbString: string;
  subtags: Array<{ label: string; href?: string; slug?: string }>;
  heroImage?: string | null;
}

export interface HierarchicalCatalogResult {
  resolution: HierarchicalTaxonomyResolution;
  items: ProductData[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Normalizes slug or name into a human-readable display title.
 */
export function formatTaxonomyTitle(slugOrName: string): string {
  return slugOrName
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Normalizes slugs for resilient matching (e.g. "bottoms---" -> "bottoms").
 */
function normalizeSlug(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Finds a category from an in-memory array using exact, normalized, or fuzzy matching.
 */
function findCategoryInMemory(
  allCats: Array<typeof categories.$inferSelect>,
  slug: string,
  parentId?: string | null
): typeof categories.$inferSelect | undefined {
  const rawLower = slug.toLowerCase().trim();
  const norm = normalizeSlug(slug);
  const noHyphen = norm.replace(/-/g, '');
  const withSpace = norm.replace(/-/g, ' ');

  const pool =
    parentId !== undefined ? allCats.filter((c) => c.parentId === parentId) : allCats;

  // 1. Exact slug or normalized slug match
  const exact = pool.find(
    (c) =>
      c.slug.toLowerCase() === rawLower ||
      normalizeSlug(c.slug) === norm ||
      c.name.toLowerCase() === withSpace
  );
  if (exact) return exact;

  // 2. Hyphen-stripped or partial match
  return pool.find((c) => {
    const cSlugNorm = normalizeSlug(c.slug);
    const cSlugNoHyphen = cSlugNorm.replace(/-/g, '');
    const cNameLower = c.name.toLowerCase();
    return (
      cSlugNoHyphen === noHyphen ||
      (noHyphen.length >= 3 && cSlugNoHyphen.includes(noHyphen)) ||
      (withSpace.length >= 3 && cNameLower.includes(withSpace))
    );
  });
}

/**
 * Collects a category ID and all descendant category IDs in-memory in O(N).
 */
function collectDescendantIds(
  rootId: string,
  allCats: Array<typeof categories.$inferSelect>
): string[] {
  const result = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const c of allCats) {
      if (c.parentId === curr && !result.has(c.id)) {
        result.add(c.id);
        queue.push(c.id);
      }
    }
  }
  return Array.from(result);
}

/**
 * Resolves a stacked path such as:
 * - ['men', 'streetwear', 'oversized-shirt']
 * - ['bottoms---', 'jorts--']
 * - ['streetwear']
 *
 * Optimized: Resolves 3-tier category hierarchy in-memory from cached categories
 * and executes a single paginated SQL query (1 roundtrip total).
 */
export async function resolveHierarchicalCatalog(
  segments: string[],
  sort: string = 'newest',
  page: number = 1,
  limit: number = 16
): Promise<HierarchicalCatalogResult> {
  const cleanSegments = segments.map((s) => decodeURIComponent(s).toLowerCase().trim());
  const safePage = Math.max(1, Number.isFinite(page) ? page : 1);
  const safeLimit = Math.min(48, Math.max(1, Number.isFinite(limit) ? limit : 16));
  const cacheKey = `hierarchical_catalog_${cleanSegments.join('/')}_${sort}_p${safePage}_l${safeLimit}`;

  return getOrSetCached(cacheKey, 60 * 1000, ['catalog', 'categories', 'products'], () =>
    resolveHierarchicalCatalogInternal(cleanSegments, sort, safePage, safeLimit)
  );
}

async function resolveHierarchicalCatalogInternal(
  cleanSegments: string[],
  sort: string = 'newest',
  page: number = 1,
  limit: number = 16
): Promise<HierarchicalCatalogResult> {
  if (cleanSegments.length === 0) {
    return {
      resolution: {
        breadcrumbs: [{ label: 'Shop All', href: '/products' }],
        pageTitle: 'ALL COLLECTIONS',
        pageSubtitle: 'Minimalist luxury apparel crafted in India.',
        pageDescription:
          'Explore our comprehensive catalog of elevated essentials, contemporary tailoring, and seasonal drops.',
        breadcrumbString: 'LEXIDO · EDITORIAL',
        subtags: [{ label: 'All' }],
        isProduct: false,
      },
      items: [],
      total: 0,
      page,
      limit,
      totalPages: 0,
    };
  }

  // 1. Fetch cached categories in parallel with potential product slug check
  const lastSegment = cleanSegments[cleanSegments.length - 1];
  const lastNorm = normalizeSlug(lastSegment);

  const [allCats, matchedProdRows] = await Promise.all([
    getCachedCategories().catch(() => [] as Array<typeof categories.$inferSelect>),
    db
      ? db
          .select()
          .from(products)
          .where(
            and(
              or(eq(products.slug, lastSegment), eq(products.slug, lastNorm)),
              sql`${products.deletedAt} IS NULL`
            )
          )
          .limit(1)
          .catch(() => [] as Array<typeof products.$inferSelect>)
      : Promise.resolve([]),
  ]);

  const matchedProduct = matchedProdRows[0] || null;

  // If this route points to an exact product
  if (matchedProduct) {
    const parentSegments = cleanSegments.slice(0, cleanSegments.length - 1);
    const breadcrumbs: BreadcrumbItem[] = [{ label: 'Home', href: '/' }];

    let accHref = '';
    for (const seg of parentSegments) {
      accHref += `/${seg}`;
      breadcrumbs.push({
        label: formatTaxonomyTitle(seg),
        href: accHref,
      });
    }
    breadcrumbs.push({ label: matchedProduct.name });

    return {
      resolution: {
        matchedProduct,
        isProduct: true,
        breadcrumbs,
        pageTitle: matchedProduct.name,
        pageSubtitle: matchedProduct.gender
          ? `${formatTaxonomyTitle(matchedProduct.gender)}'s Collection`
          : 'Lexido Atelier',
        pageDescription: matchedProduct.description || '',
        breadcrumbString: breadcrumbs.map((b) => b.label).join(' · '),
        subtags: [{ label: 'All' }],
        heroImage: null,
      },
      items: [],
      total: 1,
      page: 1,
      limit: 1,
      totalPages: 1,
    };
  }

  // 2. Parse stacked taxonomy hierarchy: [audience] / [category] / [child]
  let audience: string | undefined;
  let categorySlug: string | undefined;
  let childSlug: string | undefined;

  if (KNOWN_AUDIENCES.has(cleanSegments[0])) {
    audience = cleanSegments[0];
    categorySlug = cleanSegments[1];
    childSlug = cleanSegments[2];
    if (categorySlug && categorySlug.toLowerCase() === audience.toLowerCase()) {
      categorySlug = childSlug;
      childSlug = undefined;
    }
  } else {
    categorySlug = cleanSegments[0];
    childSlug = cleanSegments[1];
  }

  // 3. In-Memory Category Lookups (0ms, zero DB roundtrips)
  let matchedCategory: typeof categories.$inferSelect | null = null;
  let matchedChildCategory: typeof categories.$inferSelect | null = null;
  let childCategories: Array<typeof categories.$inferSelect> = [];

  const audienceCat = audience
    ? allCats.find(
        (c) =>
          normalizeSlug(c.slug) === normalizeSlug(audience!) ||
          c.name.toLowerCase() === audience!.toLowerCase()
      )
    : undefined;

  if (categorySlug) {
    let cat: typeof categories.$inferSelect | undefined;
    if (audienceCat) {
      cat = findCategoryInMemory(allCats, categorySlug, audienceCat.id);
    }
    if (!cat) {
      cat = findCategoryInMemory(allCats, categorySlug);
    }

    if (cat) {
      matchedCategory = cat;
      childCategories = allCats
        .filter((c) => c.parentId === cat!.id)
        .sort((a, b) => a.name.localeCompare(b.name));
    }

    if (childSlug) {
      let childCat: typeof categories.$inferSelect | undefined;
      if (matchedCategory) {
        childCat = findCategoryInMemory(allCats, childSlug, matchedCategory.id);
      }
      if (!childCat) {
        childCat = findCategoryInMemory(allCats, childSlug);
      }
      if (childCat) {
        matchedChildCategory = childCat;
      }
    }
  } else if (audience && audienceCat) {
    childCategories = allCats
      .filter((c) => c.parentId === audienceCat.id)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  // 4. Construct Structured Breadcrumbs
  const breadcrumbs: BreadcrumbItem[] = [{ label: 'Home', href: '/' }];
  let basePath = '';

  if (audience) {
    basePath += `/${audience}`;
    breadcrumbs.push({
      label: formatTaxonomyTitle(audience),
      href: basePath,
    });
  }

  if (categorySlug) {
    basePath += `/${categorySlug}`;
    breadcrumbs.push({
      label: matchedCategory?.name || formatTaxonomyTitle(categorySlug),
      href: childSlug ? basePath : undefined,
    });
  }

  if (childSlug) {
    basePath += `/${childSlug}`;
    breadcrumbs.push({
      label: matchedChildCategory?.name || formatTaxonomyTitle(childSlug),
    });
  }

  // 5. Build Titles and Meta Descriptions
  const categoryTitle =
    matchedCategory?.name || (categorySlug ? formatTaxonomyTitle(categorySlug) : '');
  const childTitle =
    matchedChildCategory?.name || (childSlug ? formatTaxonomyTitle(childSlug) : '');
  const audienceTitle = audience ? formatTaxonomyTitle(audience) : '';

  let pageTitle = 'COLLECTIONS';
  let pageSubtitle = 'Precision luxury apparel crafted in India.';

  if (childTitle && categoryTitle && audienceTitle) {
    pageTitle = `${childTitle.toUpperCase()}`;
    pageSubtitle = `${audienceTitle}'s ${categoryTitle} • Engineered cuts, luxury textiles & modern silhouettes`;
  } else if (childTitle && categoryTitle) {
    pageTitle = `${childTitle.toUpperCase()}`;
    pageSubtitle = `${categoryTitle} • Atelier craftsmanship & timeless silhouettes`;
  } else if (categorySlug && categoryTitle && audienceTitle) {
    if (categoryTitle.toLowerCase() === audienceTitle.toLowerCase()) {
      const deptConfig = audience ? DEPARTMENTS[audience] : undefined;
      pageTitle = deptConfig?.title || `${audienceTitle.toUpperCase()}'S COLLECTION`;
      pageSubtitle =
        deptConfig?.subtitle || `Elevated essentials curated for ${audienceTitle.toLowerCase()}`;
    } else {
      pageTitle = `${audienceTitle.toUpperCase()}'S ${categoryTitle.toUpperCase()}`;
      pageSubtitle = `Elevated ${categoryTitle.toLowerCase()} essentials curated for ${audienceTitle.toLowerCase()}`;
    }
  } else if (categorySlug && categoryTitle) {
    pageTitle = `${categoryTitle.toUpperCase()} COLLECTION`;
    pageSubtitle =
      matchedCategory?.description ||
      `Curated ${categoryTitle.toLowerCase()} garments with atelier precision`;
  } else if (audienceTitle) {
    const deptConfig = audience ? DEPARTMENTS[audience] : undefined;
    pageTitle = deptConfig?.title || `${audienceTitle.toUpperCase()}'S COLLECTION`;
    pageSubtitle =
      deptConfig?.subtitle ||
      `Explore luxury apparel, contemporary streetwear, and refined essentials for ${audienceTitle.toLowerCase()}`;
  }

  const breadcrumbString = breadcrumbs.map((b) => b.label.toUpperCase()).join(' · ');
  const pageDescription =
    matchedChildCategory?.description ||
    matchedCategory?.description ||
    `Shop ${pageTitle} at Lexido — minimalist luxury apparel, organic textiles, and atelier precision.`;

  // 6. Build Interactive Subtags / Filter Pills
  const subtags: Array<{ label: string; href?: string; slug?: string }> = [];
  const audiencePrefix = audience ? `/${audience}` : '';
  const categoryPrefix = categorySlug ? `${audiencePrefix}/${categorySlug}` : audiencePrefix;

  if (categorySlug && childCategories.length > 0) {
    subtags.push({
      label: `All ${categoryTitle}`,
      href: categoryPrefix,
    });
    for (const c of childCategories) {
      subtags.push({
        label: c.name,
        href: `${categoryPrefix}/${c.slug}`,
        slug: c.slug,
      });
    }
  } else if (audience && !categorySlug) {
    subtags.push({ label: `All ${audienceTitle}`, href: audiencePrefix });
    for (const cat of childCategories) {
      subtags.push({
        label: cat.name,
        href: `${audiencePrefix}/${cat.slug}`,
        slug: cat.slug,
      });
    }
  } else {
    subtags.push({ label: 'All' });
  }

  // 7. Single Paginated Database Products Query
  let items: ProductData[] = [];
  let total = 0;

  try {
    if (db) {
      const conditions: any[] = [
        sql`${products.deletedAt} IS NULL`,
        eq(products.status, 'active'),
      ];

      // A. Filter by Audience / Gender
      if (audience) {
        if (audience === 'men') {
          conditions.push(
            or(
              sql`${products.gender} IS NULL`,
              eq(sql`lower(${products.gender})`, 'men'),
              eq(sql`lower(${products.gender})`, 'unisex'),
              eq(sql`lower(${products.gender})`, 'male')
            )
          );
        } else if (audience === 'women') {
          conditions.push(
            or(
              sql`${products.gender} IS NULL`,
              eq(sql`lower(${products.gender})`, 'women'),
              eq(sql`lower(${products.gender})`, 'unisex'),
              eq(sql`lower(${products.gender})`, 'female')
            )
          );
        } else if (audience === 'kids') {
          conditions.push(
            or(
              sql`${products.gender} IS NULL`,
              eq(sql`lower(${products.gender})`, 'kids'),
              eq(sql`lower(${products.gender})`, 'boys'),
              eq(sql`lower(${products.gender})`, 'girls')
            )
          );
        } else if (audience === 'unisex') {
          conditions.push(eq(sql`lower(${products.gender})`, 'unisex'));
        }
      }

      // B. Filter by Child or Parent Category using pre-resolved in-memory descendant IDs (no recursive SQL CTE)
      const targetCat = matchedChildCategory || matchedCategory;
      if (targetCat) {
        const descendantIds = collectDescendantIds(targetCat.id, allCats);
        conditions.push(
          or(
            inArray(products.categoryId, descendantIds),
            inArray(
              products.id,
              db
                .select({ productId: productCategories.productId })
                .from(productCategories)
                .where(inArray(productCategories.categoryId, descendantIds))
            )
          )
        );
      } else if (categorySlug) {
        const cleanCatName = normalizeSlug(categorySlug).replace(/-/g, ' ');
        conditions.push(
          or(
            ilike(products.name, `%${cleanCatName}%`),
            ilike(products.description, `%${cleanCatName}%`),
            ilike(products.collection, `%${cleanCatName}%`)
          )
        );
      }

      if (!matchedChildCategory && childSlug) {
        const childKeywords = normalizeSlug(childSlug).split('-').filter(Boolean);
        const childClauses = childKeywords.map((w) =>
          or(
            ilike(products.name, `%${w}%`),
            ilike(products.description, `%${w}%`),
            ilike(products.fit, `%${w}%`)
          )
        );
        if (childClauses.length > 0) {
          conditions.push(and(...childClauses));
        }
      }

      let orderByClause = desc(products.createdAt);
      if (sort === 'price-low') orderByClause = asc(products.price);
      if (sort === 'price-high') orderByClause = desc(products.price);

      const offset = (page - 1) * limit;

      const dbProducts = await db
        .select({
          product: products,
          category: categories,
          brand: brands,
          quantity: sql<number>`cast(coalesce((select sum(quantity) from ${inventory} where ${inventory.productId} = ${products.id}), 0) as integer)`,
          primaryImage: sql<string | null>`(select url from ${productImages} where ${productImages.productId} = ${products.id} order by ${productImages.sortOrder} asc limit 1)`,
          images: sql<string[]>`coalesce((select array_agg(url order by sort_order asc) from ${productImages} where ${productImages.productId} = ${products.id}), array[]::text[])`,
          fullCount: sql<number>`cast(count(*) over() as integer)`,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .leftJoin(brands, eq(products.brandId, brands.id))
        .where(and(...conditions))
        .orderBy(orderByClause)
        .limit(limit)
        .offset(offset);

      total = dbProducts[0]?.fullCount || 0;

      items = dbProducts.map((p) => {
        const imgs =
          p.images && p.images.length > 0
            ? p.images
            : p.primaryImage
            ? [p.primaryImage]
            : [];
        return {
          id: p.product.id,
          name: p.product.name,
          slug: p.product.slug,
          price: Number(p.product.price),
          compareAtPrice: p.product.compareAtPrice ? Number(p.product.compareAtPrice) : undefined,
          category: p.category?.name || categoryTitle || pageTitle,
          brand: p.brand?.name || undefined,
          fit: p.product.fit || undefined,
          rating: 5.0,
          reviewCount: 0,
          images: imgs,
          imageUrl: imgs[0] || undefined,
          badges: childTitle ? [childTitle.toUpperCase()] : categoryTitle ? [categoryTitle.toUpperCase()] : [],
          quantity: p.quantity ?? 0,
          inStock: (p.quantity ?? 0) > 0,
        };
      });

      // Graceful fallback when a category has no directly assigned products yet (page 1 only)
      if (items.length === 0 && page === 1) {
        const relaxedConditions: any[] = [
          sql`${products.deletedAt} IS NULL`,
          eq(products.status, 'active'),
        ];
        if (audience === 'men') {
          relaxedConditions.push(or(sql`${products.gender} IS NULL`, eq(sql`lower(${products.gender})`, 'men'), eq(sql`lower(${products.gender})`, 'unisex'), eq(sql`lower(${products.gender})`, 'male')));
        } else if (audience === 'women') {
          relaxedConditions.push(or(sql`${products.gender} IS NULL`, eq(sql`lower(${products.gender})`, 'women'), eq(sql`lower(${products.gender})`, 'unisex'), eq(sql`lower(${products.gender})`, 'female')));
        } else if (audience === 'kids') {
          relaxedConditions.push(or(sql`${products.gender} IS NULL`, eq(sql`lower(${products.gender})`, 'kids'), eq(sql`lower(${products.gender})`, 'boys'), eq(sql`lower(${products.gender})`, 'girls')));
        }

        const fallbackDbProducts = await db
          .select({
            product: products,
            category: categories,
            brand: brands,
            quantity: sql<number>`cast(coalesce((select sum(quantity) from ${inventory} where ${inventory.productId} = ${products.id}), 0) as integer)`,
            primaryImage: sql<string | null>`(select url from ${productImages} where ${productImages.productId} = ${products.id} order by ${productImages.sortOrder} asc limit 1)`,
            images: sql<string[]>`coalesce((select array_agg(url order by sort_order asc) from ${productImages} where ${productImages.productId} = ${products.id}), array[]::text[])`,
          })
          .from(products)
          .leftJoin(categories, eq(products.categoryId, categories.id))
          .leftJoin(brands, eq(products.brandId, brands.id))
          .where(and(...relaxedConditions))
          .orderBy(orderByClause)
          .limit(limit);

        if (fallbackDbProducts.length > 0) {
          total = fallbackDbProducts.length;
          items = fallbackDbProducts.map((p) => {
            const imgs =
              p.images && p.images.length > 0
                ? p.images
                : p.primaryImage
                ? [p.primaryImage]
                : [];
            return {
              id: p.product.id,
              name: p.product.name,
              slug: p.product.slug,
              price: Number(p.product.price),
              compareAtPrice: p.product.compareAtPrice ? Number(p.product.compareAtPrice) : undefined,
              category: p.category?.name || categoryTitle || pageTitle,
              brand: p.brand?.name || undefined,
              fit: p.product.fit || undefined,
              rating: 5.0,
              reviewCount: 0,
              images: imgs,
              imageUrl: imgs[0] || undefined,
              badges: ['FEATURED COLLECTION'],
              quantity: p.quantity ?? 0,
              inStock: (p.quantity ?? 0) > 0,
            };
          });
        }
      }
    }
  } catch (dbErr) {
    console.error('resolveHierarchicalCatalog query error:', dbErr);
  }

  const heroImage =
    matchedChildCategory?.imageUrl ||
    matchedCategory?.imageUrl ||
    (audience ? DEPARTMENTS[audience]?.heroImage : null) ||
    null;

  const totalPages = Math.ceil(total / limit);

  return {
    resolution: {
      audience,
      categorySlug,
      subcategorySlug: childSlug,
      childSlug,
      matchedCategory,
      matchedChildCategory,
      matchedProduct: null,
      isProduct: false,
      breadcrumbs,
      pageTitle,
      pageSubtitle,
      pageDescription,
      breadcrumbString,
      subtags,
      heroImage,
    },
    items,
    total,
    page,
    limit,
    totalPages,
  };
}
