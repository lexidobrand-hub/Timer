import { db } from '@/lib/db';
import { products } from '@/lib/db/schema/catalog/products';
import { categories } from '@/lib/db/schema/catalog/categories';
import { brands } from '@/lib/db/schema/catalog/brands';
import { productImages } from '@/lib/db/schema/catalog/images';
import {
  productVariants,
  globalAttributes,
  globalAttributeValues,
  productAttributes,
  productAttributeValues,
  variantAttributeValues
} from '@/lib/db/schema/catalog/variants';
import { inventory } from '@/lib/db/schema/inventory';
import { reviews } from '@/lib/db/schema/reviews';
import { productCategories } from '@/lib/db/schema/catalog/product-taxonomy';
import { collections, collectionProducts } from '@/lib/db/schema/catalog/collections';
import { audiences, productAudiences } from '@/lib/db/schema/catalog/audiences';
import { eq, and, or, like, ilike, gte, lte, sql, desc, asc, inArray } from 'drizzle-orm';
import { type ProductFilters, type FilterFacets, type FacetOption } from './product.types';

/**
 * ProductRepository abstracts database access logic for catalogs, categories, and inventory.
 */
export class ProductRepository {
  /**
   * Fetches paginated, filtered products from database.
   */
  async getProducts(filters: ProductFilters) {
    const {
      category,
      brand,
      search,
      minPrice,
      maxPrice,
      availability,
      page = 1,
      limit = 12,
      sort = 'latest',
    } = filters;

    const offset = (page - 1) * limit;
    const conditions = [];

    // Filter out soft-deleted items
    conditions.push(sql`${products.deletedAt} IS NULL`);
    
    // Only filter active products for public users
    if (filters.visibility !== 'admin') {
      conditions.push(eq(products.status, 'active'));
    }

    if (category) {
      const catLower = category.toLowerCase().trim();
      const isGenderCategory = catLower === 'men' || catLower === 'women';

      conditions.push(
        or(
          sql`lower(${categories.slug}) = ${catLower}`,
          sql`lower(${categories.name}) = ${catLower}`,
          sql`lower(${products.gender}) = ${catLower}`,
          isGenderCategory
            ? sql`(lower(${products.gender}) IN ('unisex', 'all', ${catLower}) OR ${products.gender} IS NULL)`
            : sql`false`,
          sql`exists (
            select 1 from ${productCategories}
            inner join ${categories} as sub_cat on sub_cat.id = ${productCategories.categoryId}
            where ${productCategories.productId} = ${products.id} and (lower(sub_cat.slug) = ${catLower} or lower(sub_cat.name) = ${catLower})
          )`,
          sql`exists (
            select 1 from ${categories} as parent_cat
            left join ${categories} as grandparent_cat on grandparent_cat.id = parent_cat.parent_id
            where parent_cat.id = ${categories.parentId} and (
              lower(parent_cat.slug) = ${catLower} or
              lower(parent_cat.name) = ${catLower} or
              lower(grandparent_cat.slug) = ${catLower} or
              lower(grandparent_cat.name) = ${catLower}
            )
          )`,
          sql`exists (
            select 1 from ${productAudiences}
            inner join ${audiences} on ${audiences.id} = ${productAudiences.audienceId}
            where ${productAudiences.productId} = ${products.id} and (
              lower(${audiences.slug}) = ${catLower} or 
              lower(${audiences.name}) = ${catLower}
              ${isGenderCategory ? sql`or lower(${audiences.slug}) in ('unisex', 'all') or lower(${audiences.name}) in ('unisex', 'all')` : sql``}
            )
          )`
        )
      );
    }

    if (brand) {
      conditions.push(eq(brands.slug, brand));
    }

    if (search) {
      const pattern = `%${search.trim()}%`;
      conditions.push(
        or(
          ilike(products.name, pattern),
          ilike(products.description, pattern),
          ilike(products.slug, pattern),
          ilike(products.sku, pattern),
          ilike(products.material, pattern),
          ilike(products.fit, pattern),
          ilike(products.pattern, pattern),
          ilike(products.occasion, pattern),
          ilike(products.season, pattern),
          ilike(products.collection, pattern),
          ilike(products.gender, pattern),
          ilike(categories.name, pattern),
          ilike(categories.slug, pattern),
          ilike(brands.name, pattern),
          ilike(brands.slug, pattern),
          sql`cast(${products.metadata} as text) ILIKE ${pattern}`,
          sql`exists (
            select 1 from ${productCategories}
            inner join ${categories} as sub_cat on sub_cat.id = ${productCategories.categoryId}
            where ${productCategories.productId} = ${products.id} and (
              sub_cat.name ILIKE ${pattern} or sub_cat.slug ILIKE ${pattern}
            )
          )`,
          sql`exists (
            select 1 from ${productAttributeValues} pav
            join ${globalAttributeValues} gav on gav.id = pav.attribute_value_id
            join ${productAttributes} pa on pa.id = pav.product_attribute_id
            left join ${globalAttributes} ga on ga.id = gav.attribute_id
            where pa.product_id = ${products.id} and (
              gav.value ILIKE ${pattern} or ga.name ILIKE ${pattern}
            )
          )`,
          sql`exists (
            select 1 from ${variantAttributeValues} vav
            join ${globalAttributeValues} gav on gav.id = vav.attribute_value_id
            join ${productVariants} pv on pv.id = vav.variant_id
            left join ${globalAttributes} ga on ga.id = gav.attribute_id
            where pv.product_id = ${products.id} and (
              gav.value ILIKE ${pattern} or ga.name ILIKE ${pattern}
            )
          )`,
          sql`exists (
            select 1 from ${productAudiences}
            inner join ${audiences} on ${audiences.id} = ${productAudiences.audienceId}
            where ${productAudiences.productId} = ${products.id} and (
              ${audiences.name} ILIKE ${pattern} or ${audiences.slug} ILIKE ${pattern}
            )
          )`
        )
      );
    }

    if (minPrice !== undefined) {
      conditions.push(gte(products.price, minPrice.toString()));
    }
    if (maxPrice !== undefined) {
      conditions.push(lte(products.price, maxPrice.toString()));
    }

    if (filters.gender) {
      const gLower = filters.gender.toLowerCase().trim();
      const isGenderAudience = gLower === 'men' || gLower === 'women';
      conditions.push(
        or(
          sql`lower(${products.gender}) = ${gLower}`,
          isGenderAudience
            ? sql`(lower(${products.gender}) IN ('unisex', 'all', ${gLower}) OR ${products.gender} IS NULL)`
            : sql`false`,
          sql`exists (
            select 1 from ${productAudiences}
            inner join ${audiences} on ${audiences.id} = ${productAudiences.audienceId}
            where ${productAudiences.productId} = ${products.id} and (
              lower(${audiences.slug}) = ${gLower} or 
              lower(${audiences.name}) = ${gLower}
              ${isGenderAudience ? sql`or lower(${audiences.slug}) in ('unisex', 'all') or lower(${audiences.name}) in ('unisex', 'all')` : sql``}
            )
          )`
        )
      );
    }
    if (filters.fit) {
      conditions.push(eq(products.fit, filters.fit));
    }
    if (filters.pattern) {
      conditions.push(eq(products.pattern, filters.pattern));
    }
    if (filters.season) {
      conditions.push(eq(products.season, filters.season));
    }
    if (filters.collection) {
      conditions.push(
        or(
          eq(products.collection, filters.collection),
          sql`exists (
            select 1 from ${collectionProducts}
            inner join ${collections} on ${collections.id} = ${collectionProducts.collectionId}
            where ${collectionProducts.productId} = ${products.id} and (${collections.slug} = ${filters.collection} or ${collections.name} = ${filters.collection})
          )`
        )
      );
    }
    if (filters.occasion) {
      conditions.push(eq(products.occasion, filters.occasion));
    }
    if (filters.material) {
      conditions.push(like(products.material, `%${filters.material}%`));
    }
    if (filters.edition) {
      conditions.push(sql`exists (
        select 1 from ${productAttributes} pa
        inner join ${globalAttributes} ga on ga.id = pa.attribute_id
        inner join ${productAttributeValues} pav on pav.product_attribute_id = pa.id
        inner join ${globalAttributeValues} gav on gav.id = pav.attribute_value_id
        where pa.product_id = ${products.id} and lower(ga.name) = 'edition' and lower(gav.value) like ${`%${filters.edition.toLowerCase()}%`}
      )`);
    }
    if (filters.festival) {
      conditions.push(sql`exists (
        select 1 from ${productAttributes} pa
        inner join ${globalAttributes} ga on ga.id = pa.attribute_id
        inner join ${productAttributeValues} pav on pav.product_attribute_id = pa.id
        inner join ${globalAttributeValues} gav on gav.id = pav.attribute_value_id
        where pa.product_id = ${products.id} and lower(ga.name) = 'festival' and lower(gav.value) like ${`%${filters.festival.toLowerCase()}%`}
      )`);
    }
    if (filters.tag) {
      conditions.push(sql`exists (
        select 1 from ${productAttributes} pa
        inner join ${globalAttributes} ga on ga.id = pa.attribute_id
        inner join ${productAttributeValues} pav on pav.product_attribute_id = pa.id
        inner join ${globalAttributeValues} gav on gav.id = pav.attribute_value_id
        where pa.product_id = ${products.id} and lower(gav.value) like ${`%${filters.tag.toLowerCase()}%`}
      )`);
    }

    if (availability === 'in-stock') {
      conditions.push(
        sql`coalesce((select sum(quantity) from ${inventory} where ${inventory.productId} = ${products.id}), 0) > 0`
      );
    } else if (availability === 'out-of-stock') {
      conditions.push(
        sql`coalesce((select sum(quantity) from ${inventory} where ${inventory.productId} = ${products.id}), 0) = 0`
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let orderByClause;
    switch (sort) {
      case 'price-asc':
        orderByClause = asc(products.price);
        break;
      case 'price-desc':
        orderByClause = desc(products.price);
        break;
      case 'rating-desc':
        orderByClause = desc(sql`(select avg(rating) from ${reviews} where ${reviews.productId} = ${products.id})`);
        break;
      case 'popular':
        orderByClause = desc(sql`(select count(id) from ${reviews} where ${reviews.productId} = ${products.id})`);
        break;
      case 'latest':
      default:
        orderByClause = desc(products.createdAt);
        break;
    }

    const items = await db
      .select({
        product: products,
        category: categories,
        brand: brands,
        quantity: sql<number>`cast(coalesce((select sum(quantity) from ${inventory} where ${inventory.productId} = ${products.id}), 0) as integer)`,
        rating: sql<number | null>`cast((select avg(rating) from ${reviews} where ${reviews.productId} = ${products.id} and ${reviews.status} = 'approved' and ${reviews.deletedAt} is null) as double precision)`,
        reviewsCount: sql<number>`cast(coalesce((select count(id) from ${reviews} where ${reviews.productId} = ${products.id} and ${reviews.status} = 'approved' and ${reviews.deletedAt} is null), 0) as integer)`,
        primaryImage: sql<string | null>`(select url from ${productImages} where ${productImages.productId} = ${products.id} order by ${productImages.sortOrder} asc limit 1)`,
        images: sql<string[]>`coalesce((select array_agg(url order by sort_order asc) from ${productImages} where ${productImages.productId} = ${products.id}), array[]::text[])`,
        colors: sql<string[]>`coalesce(
          (
            select array_agg(distinct gav.value)
            from ${variantAttributeValues} vav
            join ${globalAttributeValues} gav on gav.id = vav.attribute_value_id
            join ${globalAttributes} ga on ga.id = gav.attribute_id
            join ${productVariants} pv on pv.id = vav.variant_id
            where pv.product_id = ${products.id} and lower(ga.name) = 'color'
          ),
          (
            select array_agg(distinct gav.value)
            from ${productAttributeValues} pav
            join ${globalAttributeValues} gav on gav.id = pav.attribute_value_id
            join ${globalAttributes} ga on ga.id = gav.attribute_id
            join ${productAttributes} pa on pa.id = pav.product_attribute_id
            where pa.product_id = ${products.id} and lower(ga.name) = 'color'
          ),
          array[]::text[]
        )`,
        fullCount: sql<number>`cast(count(*) over() as integer)`,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(brands, eq(products.brandId, brands.id))
      .where(whereClause)
      .orderBy(orderByClause)
      .limit(limit)
      .offset(offset);

    const total = items[0]?.fullCount || 0;

    // Attach universal product attributes and active variants for downstream storefront and CMS visual builder grids
    // Skip in admin catalog view where attributes are not displayed, saving an expensive roundtrip
    if (items.length > 0 && filters.visibility !== 'admin') {
      const prodIds = items.map((i) => i.product.id);

      const [attrs, dbVariants, varOptionValues] = await Promise.all([
        db
          .select({
            productId: productAttributes.productId,
            name: globalAttributes.name,
            value: globalAttributeValues.value,
          })
          .from(productAttributes)
          .innerJoin(globalAttributes, eq(productAttributes.attributeId, globalAttributes.id))
          .innerJoin(productAttributeValues, eq(productAttributeValues.productAttributeId, productAttributes.id))
          .innerJoin(globalAttributeValues, eq(productAttributeValues.attributeValueId, globalAttributeValues.id))
          .where(inArray(productAttributes.productId, prodIds)),
        db
          .select({
            id: productVariants.id,
            productId: productVariants.productId,
            sku: productVariants.sku,
            price: productVariants.price,
            compareAtPrice: productVariants.compareAtPrice,
            stock: productVariants.stock,
            imageUrl: productVariants.imageUrl,
          })
          .from(productVariants)
          .where(
            and(
              inArray(productVariants.productId, prodIds),
              eq(productVariants.status, 'active')
            )
          ),
        db
          .select({
            variantId: variantAttributeValues.variantId,
            optionName: globalAttributes.name,
            optionValue: globalAttributeValues.value,
            colorHex: globalAttributeValues.colorHex,
          })
          .from(variantAttributeValues)
          .innerJoin(productVariants, eq(variantAttributeValues.variantId, productVariants.id))
          .innerJoin(globalAttributeValues, eq(variantAttributeValues.attributeValueId, globalAttributeValues.id))
          .innerJoin(globalAttributes, eq(globalAttributeValues.attributeId, globalAttributes.id))
          .where(
            and(
              inArray(productVariants.productId, prodIds),
              eq(productVariants.status, 'active')
            )
          ),
      ]);

      const itemsWithAttrsAndVariants = items.map((row) => {
        const productAttrs = attrs
          .filter((a) => a.productId === row.product.id)
          .map((a) => ({ name: a.name, value: a.value }));

        const pVariants = dbVariants
          .filter((v) => v.productId === row.product.id)
          .map((v) => {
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

        return {
          ...row,
          attributes: productAttrs,
          variants: pVariants,
        };
      });

      return {
        items: itemsWithAttrsAndVariants,
        total,
      };
    }

    return {
      items,
      total,
    };
  }

  /**
   * Fetches featured items.
   */
  async getFeaturedProducts(limit = 4) {
    return db
      .select({
        product: products,
        category: categories,
        brand: brands,
        quantity: sql<number>`cast(coalesce((select sum(quantity) from ${inventory} where ${inventory.productId} = ${products.id}), 0) as integer)`,
        rating: sql<number | null>`cast((select avg(rating) from ${reviews} where ${reviews.productId} = ${products.id} and ${reviews.status} = 'approved' and ${reviews.deletedAt} is null) as double precision)`,
        reviewsCount: sql<number>`cast(coalesce((select count(id) from ${reviews} where ${reviews.productId} = ${products.id} and ${reviews.status} = 'approved' and ${reviews.deletedAt} is null), 0) as integer)`,
        primaryImage: sql<string | null>`(select url from ${productImages} where ${productImages.productId} = ${products.id} order by ${productImages.sortOrder} asc limit 1)`,
        images: sql<string[]>`coalesce((select array_agg(url order by sort_order asc) from ${productImages} where ${productImages.productId} = ${products.id}), array[]::text[])`,
        colors: sql<string[]>`coalesce(
          (
            select array_agg(distinct gav.value)
            from ${variantAttributeValues} vav
            join ${globalAttributeValues} gav on gav.id = vav.attribute_value_id
            join ${globalAttributes} ga on ga.id = gav.attribute_id
            join ${productVariants} pv on pv.id = vav.variant_id
            where pv.product_id = ${products.id} and lower(ga.name) = 'color'
          ),
          (
            select array_agg(distinct gav.value)
            from ${productAttributeValues} pav
            join ${globalAttributeValues} gav on gav.id = pav.attribute_value_id
            join ${globalAttributes} ga on ga.id = gav.attribute_id
            join ${productAttributes} pa on pa.id = pav.product_attribute_id
            where pa.product_id = ${products.id} and lower(ga.name) = 'color'
          ),
          array[]::text[]
        )`,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(brands, eq(products.brandId, brands.id))
      .where(
        and(
          sql`${products.deletedAt} IS NULL`,
          eq(products.status, 'active')
        )
      )
      .limit(limit)
      .orderBy(desc(sql`(select avg(rating) from ${reviews} where ${reviews.productId} = ${products.id})`));
  }

  /**
   * Fetches single product detailed relations for Product Detail View (PDP).
   */
  async getProductBySlug(slug: string) {
    const cleanSlug = decodeURIComponent(slug).toLowerCase().trim();
    const result = await db
      .select({
        product: products,
        category: categories,
        brand: brands,
        quantity: sql<number>`cast(coalesce((select sum(quantity) from ${inventory} where ${inventory.productId} = ${products.id}), 0) as integer)`,
        rating: sql<number | null>`cast((select avg(rating) from ${reviews} where ${reviews.productId} = ${products.id} and ${reviews.status} = 'approved' and ${reviews.deletedAt} is null) as double precision)`,
        reviewsCount: sql<number>`cast(coalesce((select count(id) from ${reviews} where ${reviews.productId} = ${products.id} and ${reviews.status} = 'approved' and ${reviews.deletedAt} is null), 0) as integer)`,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(brands, eq(products.brandId, brands.id))
      .where(
        and(
          or(
            eq(products.slug, cleanSlug),
            sql`lower(${products.slug}) = ${cleanSlug}`
          ),
          sql`${products.deletedAt} IS NULL`
        )
      )
      .limit(1);

    const match = result[0];
    if (!match) return null;

    // Fetch images, variants, options, option values, variant options, and inventory in ONE single parallel roundtrip
    const [images, variants, dbProductAttributes, rawOptionValues, vOptions, inventoryList] =
      await Promise.all([
        db
          .select()
          .from(productImages)
          .where(eq(productImages.productId, match.product.id))
          .orderBy(asc(productImages.sortOrder)),
        db
          .select()
          .from(productVariants)
          .where(
            and(
              eq(productVariants.productId, match.product.id),
              eq(productVariants.status, 'active')
            )
          ),
        db
          .select({
            id: globalAttributes.id,
            name: globalAttributes.name,
          })
          .from(productAttributes)
          .innerJoin(globalAttributes, eq(productAttributes.attributeId, globalAttributes.id))
          .where(eq(productAttributes.productId, match.product.id)),
        db
          .select({
            id: globalAttributeValues.id,
            value: globalAttributeValues.value,
            optionId: productAttributes.attributeId,
          })
          .from(productAttributeValues)
          .innerJoin(productAttributes, eq(productAttributeValues.productAttributeId, productAttributes.id))
          .innerJoin(globalAttributeValues, eq(productAttributeValues.attributeValueId, globalAttributeValues.id))
          .where(eq(productAttributes.productId, match.product.id)),
        db
          .select({
            variantId: variantAttributeValues.variantId,
            valueId: globalAttributeValues.id,
            value: globalAttributeValues.value,
            attributeName: globalAttributes.name,
          })
          .from(variantAttributeValues)
          .innerJoin(productVariants, eq(variantAttributeValues.variantId, productVariants.id))
          .innerJoin(globalAttributeValues, eq(variantAttributeValues.attributeValueId, globalAttributeValues.id))
          .innerJoin(globalAttributes, eq(globalAttributeValues.attributeId, globalAttributes.id))
          .where(
            and(
              eq(productVariants.productId, match.product.id),
              eq(productVariants.status, 'active')
            )
          ),
        db
          .select()
          .from(inventory)
          .where(eq(inventory.productId, match.product.id)),
      ]);

    // Merge distinct variant images into gallery if not already present
    const existingImageUrls = new Set(images.map((img) => img.url));
    variants.forEach((v, idx) => {
      if (v.imageUrl && v.imageUrl.trim() !== '' && !existingImageUrls.has(v.imageUrl)) {
        images.push({
          id: `var-img-${v.id}`,
          productId: match.product.id,
          url: v.imageUrl,
          altText: `${match.product.name} - ${v.sku || 'Variant view'}`,
          sortOrder: 100 + idx,
          isPrimary: false,
          createdAt: new Date(),
        } as any);
        existingImageUrls.add(v.imageUrl);
      }
    });

    const options = dbProductAttributes.map((pa) => ({
      id: pa.id,
      name: pa.name,
    }));

    const optionValues = rawOptionValues.map((v) => ({
      id: v.id,
      optionId: v.optionId,
      value: v.value,
    }));

    const variantOptionsList: any[] = vOptions.map((vo) => ({
      variantOption: {
        variantId: vo.variantId,
        optionValueId: vo.valueId,
      },
      optionValue: {
        value: vo.value,
      },
      option: {
        name: vo.attributeName,
      },
    }));

    return {
      product: match.product,
      category: match.category,
      brand: match.brand,
      quantity: match.quantity,
      rating: match.rating,
      reviewsCount: match.reviewsCount,
      images,
      variants,
      options,
      optionValues,
      variantOptionsList,
      inventoryList,
    };
  }

  /**
   * Fetches user reviews list for a given product.
   */
  async getProductReviews(productId: string) {
    return db
      .select()
      .from(reviews)
      .where(eq(reviews.productId, productId))
      .orderBy(desc(reviews.createdAt));
  }

  async getCategories() {
    return db
      .select()
      .from(categories)
      .where(and(eq(categories.isActive, true), sql`${categories.deletedAt} IS NULL`))
      .orderBy(asc(categories.name));
  }

  async getBrands() {
    return db
      .select()
      .from(brands)
      .where(sql`${brands.deletedAt} IS NULL`)
      .orderBy(asc(brands.name));
  }

  /**
   * Fetches multiple product details matching an array of slugs.
   */
  async getProductsBySlugs(slugs: string[]) {
    if (slugs.length === 0) return [];
    
    return db
      .select({
        product: products,
        category: categories,
        brand: brands,
        quantity: sql<number>`cast(coalesce((select sum(quantity) from ${inventory} where ${inventory.productId} = ${products.id}), 0) as integer)`,
        rating: sql<number | null>`cast((select avg(rating) from ${reviews} where ${reviews.productId} = ${products.id}) as double precision)`,
        reviewsCount: sql<number>`cast(coalesce((select count(id) from ${reviews} where ${reviews.productId} = ${products.id}), 0) as integer)`,
        primaryImage: sql<string | null>`(select url from ${productImages} where ${productImages.productId} = ${products.id} order by ${productImages.sortOrder} asc limit 1)`,
        images: sql<string[]>`coalesce((select array_agg(url order by sort_order asc) from ${productImages} where ${productImages.productId} = ${products.id}), array[]::text[])`,
        colors: sql<string[]>`coalesce(
          (
            select array_agg(distinct gav.value)
            from ${variantAttributeValues} vav
            join ${globalAttributeValues} gav on gav.id = vav.attribute_value_id
            join ${globalAttributes} ga on ga.id = gav.attribute_id
            join ${productVariants} pv on pv.id = vav.variant_id
            where pv.product_id = ${products.id} and lower(ga.name) = 'color'
          ),
          (
            select array_agg(distinct gav.value)
            from ${productAttributeValues} pav
            join ${globalAttributeValues} gav on gav.id = pav.attribute_value_id
            join ${globalAttributes} ga on ga.id = gav.attribute_id
            join ${productAttributes} pa on pa.id = pav.product_attribute_id
            where pa.product_id = ${products.id} and lower(ga.name) = 'color'
          ),
          array[]::text[]
        )`,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(brands, eq(products.brandId, brands.id))
      .where(
        and(
          inArray(products.slug, slugs),
          sql`${products.deletedAt} IS NULL`,
          eq(products.status, 'active')
        )
      );
  }

  /**
   * Fetches live aggregate facet counts for storefront filtering.
   * Directly computed against active catalog items in PostgreSQL.
   */
  async getFilterFacets(): Promise<FilterFacets> {
    const activeCondition = and(
      sql`${products.deletedAt} IS NULL`,
      eq(products.status, 'active')
    );

    // 1. Categories with counts & hierarchy parentId
    const categoryQuery = db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        parentId: categories.parentId,
        count: sql<number>`cast(count(distinct ${products.id}) as integer)`,
      })
      .from(categories)
      .leftJoin(
        products,
        and(
          or(
            eq(products.categoryId, categories.id),
            sql`exists (
              select 1 from ${productCategories}
              where ${productCategories.productId} = ${products.id} and ${productCategories.categoryId} = ${categories.id}
            )`
          ),
          activeCondition
        )
      )
      .where(and(sql`${categories.deletedAt} IS NULL`, eq(categories.isActive, true)))
      .groupBy(categories.id, categories.name, categories.slug, categories.parentId)
      .orderBy(desc(sql`count(distinct ${products.id})`), asc(categories.name));

    // 2. Brands with counts
    const brandQuery = db
      .select({
        name: brands.name,
        slug: brands.slug,
        count: sql<number>`cast(count(distinct ${products.id}) as integer)`,
      })
      .from(brands)
      .innerJoin(products, and(eq(products.brandId, brands.id), activeCondition))
      .where(sql`${brands.deletedAt} IS NULL`)
      .groupBy(brands.id, brands.name, brands.slug)
      .orderBy(desc(sql`count(distinct ${products.id})`), asc(brands.name));

    // 3. Gender / Audience counts
    const genderQuery = db
      .select({
        gender: sql<string>`lower(${products.gender})`,
        count: sql<number>`cast(count(distinct ${products.id}) as integer)`,
      })
      .from(products)
      .where(and(activeCondition, sql`${products.gender} IS NOT NULL`))
      .groupBy(sql`lower(${products.gender})`)
      .orderBy(desc(sql`count(distinct ${products.id})`));

    // 4. Collections with counts
    const collectionQuery = db
      .select({
        name: collections.name,
        slug: collections.slug,
        count: sql<number>`cast(count(distinct ${products.id}) as integer)`,
      })
      .from(collections)
      .innerJoin(collectionProducts, eq(collectionProducts.collectionId, collections.id))
      .innerJoin(products, and(eq(products.id, collectionProducts.productId), activeCondition))
      .where(and(sql`${collections.deletedAt} IS NULL`, eq(collections.isActive, true)))
      .groupBy(collections.id, collections.name, collections.slug)
      .orderBy(desc(sql`count(distinct ${products.id})`), asc(collections.name));

    // 5. Universal Attributes (Edition, Festival, Material, etc.)
    const attributeQuery = db
      .select({
        attrName: sql<string>`lower(${globalAttributes.name})`,
        attrValue: globalAttributeValues.value,
        count: sql<number>`cast(count(distinct ${productAttributes.productId}) as integer)`,
      })
      .from(globalAttributes)
      .innerJoin(productAttributes, eq(productAttributes.attributeId, globalAttributes.id))
      .innerJoin(productAttributeValues, eq(productAttributeValues.productAttributeId, productAttributes.id))
      .innerJoin(globalAttributeValues, eq(globalAttributeValues.id, productAttributeValues.attributeValueId))
      .innerJoin(products, and(eq(products.id, productAttributes.productId), activeCondition))
      .groupBy(sql`lower(${globalAttributes.name})`, globalAttributeValues.value)
      .orderBy(desc(sql`count(distinct ${productAttributes.productId})`));

    // 6. Price range & total count
    const statsQuery = db
      .select({
        minPrice: sql<number>`cast(coalesce(min(${products.price}), 0) as double precision)`,
        maxPrice: sql<number>`cast(coalesce(max(${products.price}), 0) as double precision)`,
        totalProducts: sql<number>`cast(count(${products.id}) as integer)`,
      })
      .from(products)
      .where(activeCondition);

    // 7. In-stock count
    const inStockQuery = db
      .select({
        inStockCount: sql<number>`cast(count(distinct ${products.id}) as integer)`,
      })
      .from(products)
      .where(
        and(
          activeCondition,
          sql`coalesce((select sum(quantity) from ${inventory} where ${inventory.productId} = ${products.id}), 0) > 0`
        )
      );

    const [
      categoryRows,
      brandRows,
      genderRows,
      collectionRows,
      attributeRows,
      [statsRow],
      [inStockRow],
    ] = await Promise.all([
      categoryQuery,
      brandQuery,
      genderQuery,
      collectionQuery,
      attributeQuery,
      statsQuery,
      inStockQuery,
    ]);

    const editions: FacetOption[] = [];
    const festivals: FacetOption[] = [];
    const materials: FacetOption[] = [];

    for (const attr of attributeRows) {
      if (attr.attrName === 'edition') {
        editions.push({ label: attr.attrValue, value: attr.attrValue.toLowerCase(), count: attr.count });
      } else if (attr.attrName === 'festival') {
        festivals.push({ label: attr.attrValue, value: attr.attrValue.toLowerCase(), count: attr.count });
      } else if (attr.attrName === 'material') {
        materials.push({ label: attr.attrValue, value: attr.attrValue.toLowerCase(), count: attr.count });
      }
    }

    const formatGenderLabel = (g: string) => {
      if (g === 'men') return 'Men';
      if (g === 'women') return 'Women';
      if (g === 'kids') return 'Kids';
      if (g === 'unisex') return 'Unisex';
      return g.charAt(0).toUpperCase() + g.slice(1);
    };

    return {
      categories: categoryRows.map((r) => ({
        id: r.id,
        label: r.name,
        value: r.slug,
        count: r.count,
        parentId: r.parentId,
      })),
      brands: brandRows.map((r) => ({ label: r.name, value: r.slug, count: r.count })),
      genders: genderRows.map((r) => ({ label: formatGenderLabel(r.gender), value: r.gender, count: r.count })),
      collections: collectionRows.map((r) => ({ label: r.name, value: r.slug, count: r.count })),
      editions,
      festivals,
      materials,
      priceRange: {
        min: statsRow?.minPrice ?? 0,
        max: statsRow?.maxPrice ?? 10000,
      },
      inStockCount: inStockRow?.inStockCount ?? 0,
      totalProducts: statsRow?.totalProducts ?? 0,
    };
  }
}

export const productRepository = new ProductRepository();
export default productRepository;
