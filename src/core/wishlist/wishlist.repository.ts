import { db } from '@/lib/db';
import { wishlistItems } from '@/lib/db/schema/wishlist';
import { products } from '@/lib/db/schema/catalog/products';
import { categories } from '@/lib/db/schema/catalog/categories';
import { brands } from '@/lib/db/schema/catalog/brands';
import { productImages } from '@/lib/db/schema/catalog/images';
import { inventory } from '@/lib/db/schema/inventory';
import { eq, and, desc, sql } from 'drizzle-orm';
import { type WishlistItem } from './wishlist.types';

/**
 * WishlistRepository manages wishlist database persistence queries.
 */
export class WishlistRepository {
  /**
   * Retrieves only the saved product IDs for fast client hydration (lightweight index scan).
   */
  async getWishlistProductIds(profileId: string): Promise<string[]> {
    const rows = await db
      .select({ productId: wishlistItems.productId })
      .from(wishlistItems)
      .where(eq(wishlistItems.profileId, profileId));
    return rows.map((r) => r.productId);
  }

  /**
   * Retrieves the customer's saved items in a single flat SQL query with images, brand, category, and stock.
   */
  async getWishlist(profileId: string): Promise<WishlistItem[]> {
    const rows = await db
      .select({
        profileId: wishlistItems.profileId,
        productId: wishlistItems.productId,
        createdAt: wishlistItems.createdAt,
        product: products,
        brandName: brands.name,
        categoryName: categories.name,
        primaryImage: sql<string | null>`(select url from ${productImages} where ${productImages.productId} = ${products.id} order by ${productImages.sortOrder} asc limit 1)`,
        images: sql<string[]>`coalesce((select array_agg(url order by sort_order asc) from ${productImages} where ${productImages.productId} = ${products.id}), array[]::text[])`,
        quantity: sql<number>`cast(coalesce((select sum(quantity) from ${inventory} where ${inventory.productId} = ${products.id}), 0) as integer)`,
      })
      .from(wishlistItems)
      .innerJoin(products, eq(wishlistItems.productId, products.id))
      .leftJoin(brands, eq(products.brandId, brands.id))
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(eq(wishlistItems.profileId, profileId), sql`${products.deletedAt} IS NULL`))
      .orderBy(desc(wishlistItems.createdAt));

    return rows.map((row) => ({
      profileId: row.profileId,
      productId: row.productId,
      createdAt: row.createdAt,
      product: {
        ...row.product,
        brandName: row.brandName,
        categoryName: row.categoryName,
        imageUrl: row.primaryImage || row.images?.[0] || null,
        images:
          row.images && row.images.length > 0
            ? row.images
            : row.primaryImage
            ? [row.primaryImage]
            : [],
        quantity: row.quantity ?? 0,
        inStock: (row.quantity ?? 0) > 0 && row.product.status === 'active',
      },
    })) as unknown as WishlistItem[];
  }

  /**
   * Atomically toggles a product in the wishlist using delete-first strategy (1-2 queries max).
   * Returns true if added, false if removed.
   */
  async toggle(profileId: string, productId: string): Promise<boolean> {
    const deleted = await db
      .delete(wishlistItems)
      .where(and(eq(wishlistItems.profileId, profileId), eq(wishlistItems.productId, productId)))
      .returning({ productId: wishlistItems.productId });

    if (deleted.length > 0) {
      return false;
    }

    await db
      .insert(wishlistItems)
      .values({ profileId, productId })
      .onConflictDoNothing();
    return true;
  }

  /**
   * Checks if an item is already saved in the user's wishlist.
   */
  async exists(profileId: string, productId: string): Promise<boolean> {
    const [row] = await db
      .select()
      .from(wishlistItems)
      .where(and(eq(wishlistItems.profileId, profileId), eq(wishlistItems.productId, productId)));
    return !!row;
  }

  /**
   * Adds a product to the user's wishlist.
   */
  async add(profileId: string, productId: string): Promise<boolean> {
    const [inserted] = await db
      .insert(wishlistItems)
      .values({ profileId, productId })
      .returning();
    return !!inserted;
  }

  /**
   * Removes a product from the user's wishlist.
   */
  async remove(profileId: string, productId: string): Promise<boolean> {
    const [deleted] = await db
      .delete(wishlistItems)
      .where(and(eq(wishlistItems.profileId, profileId), eq(wishlistItems.productId, productId)))
      .returning();
    return !!deleted;
  }
}

export const wishlistRepository = new WishlistRepository();
export default wishlistRepository;
