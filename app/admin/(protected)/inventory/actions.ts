
'use server';

import { and, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/app/db';
import { productInventory } from '@/app/db/schema';
import { requireAdmin } from '@/utils/superbase/require-admin';

const updateInventorySchema = z.object({
  id: z.uuid(),

  sku: z.string()
    .trim()
    .min(1)
    .max(100),

  stockQuantity: z.number()
    .int()
    .min(0)
    .max(2147483647),

  lowStockThreshold: z.number()
    .int()
    .min(0)
    .max(2147483647),

  expectedStockQuantity: z.number()
    .int()
    .min(0)
    .max(2147483647),

  expectedUpdatedAt: z.iso.datetime(),
});

export async function updateInventory(
  input: z.infer<typeof updateInventorySchema>,
) {
  await requireAdmin();

  const parsed = updateInventorySchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: 'Enter a valid SKU, stock quantity and threshold.',
    };
  }

  const {
    id,
    sku,
    stockQuantity,
    lowStockThreshold,
    expectedStockQuantity,
    expectedUpdatedAt,
  } = parsed.data;

  try {
    const [existing] = await db
      .select({
        id: productInventory.id,
      })
      .from(productInventory)
      .where(eq(productInventory.sku, sku))
      .limit(1);

    if (existing && existing.id !== id) {
      return {
        success: false,
        message: 'This SKU is already assigned to another item.',
      };
    }

    const [updated] = await db
      .update(productInventory)
      .set({
        sku,
        stockQuantity,
        lowStockThreshold,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(productInventory.id, id),
          eq(
            productInventory.stockQuantity,
            expectedStockQuantity,
          ),
          // Compare at JavaScript Date precision.
          sql`
  date_trunc('milliseconds', ${productInventory.updatedAt})
  = ${expectedUpdatedAt}::timestamptz
`,
        ),
      )
      .returning({
        id: productInventory.id,
        productId: productInventory.productId,
      });

    if (!updated) {
      return {
        success: false,
        message:
          'Inventory changed or no longer exists. Refresh the page before editing again.',
      };
    }

    revalidatePath('/admin/inventory');
    revalidatePath(`/admin/inventory/${id}/edit`);
    revalidatePath(`/products/${updated.productId}`);
    revalidatePath('/shop');
    revalidatePath('/');

    return {
      success: true,
      message: 'Inventory updated successfully.',
    };

  } catch (error) {
    console.error('Update inventory error:', error);

    return {
      success: false,
      message:
        'Failed to update inventory. The SKU may already exist. Please try again.',
    };
  }
}
