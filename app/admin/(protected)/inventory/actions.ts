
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

const bulkInventorySchema = z.object({
  productId: z.uuid(),

  items: z.array(
    z.object({
      id: z.uuid(),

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
    }),
  ).min(1).max(1000),
});

type BulkInventoryResult = {
  success: boolean;
  message: string;
};


export async function updateProductInventory(
  input: z.infer<typeof bulkInventorySchema>,
): Promise<BulkInventoryResult> {
  await requireAdmin();

  // 1. Validate submitted inventory data.
  const parsed = bulkInventorySchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: 'Enter valid inventory quantities and thresholds.',
    };
  }

  const { productId, items } = parsed.data;

  // 2. Prevent duplicate inventory IDs.
  const uniqueIds = new Set(
    items.map((item) => item.id),
  );

  if (uniqueIds.size !== items.length) {
    return {
      success: false,
      message: 'Duplicate inventory records are not allowed.',
    };
  }

  try {
    // 3. Save all modified records in one transaction.
    await db.transaction(async (tx) => {
      const sortedItems = [...items].sort(
        (a, b) => a.id.localeCompare(b.id),
      );

      for (const item of sortedItems) {
        const [updated] = await tx
          .update(productInventory)
          .set({
            stockQuantity: item.stockQuantity,
            lowStockThreshold: item.lowStockThreshold,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(productInventory.id, item.id),

              eq(productInventory.productId, productId),

              eq(
                productInventory.stockQuantity,
                item.expectedStockQuantity,
              ),

              sql`
                date_trunc(
                  'milliseconds',
                  ${productInventory.updatedAt}
                )
                = ${item.expectedUpdatedAt}::timestamptz
              `,
            ),
          )
          .returning({
            id: productInventory.id,
          });

        // Throw an error to roll back the transaction.
        if (!updated) {
          throw new Error('INVENTORY_CONFLICT');
        }
      }
    });

    // 4. Revalidate the affected inventory pages.
    revalidatePath('/admin/inventory');
    revalidatePath(
      `/admin/inventory/product/${productId}`,
    );

    return {
      success: true,
      message: `${items.length} inventory record(s) updated successfully.`,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === 'INVENTORY_CONFLICT'
    ) {
      return {
        success: false,
        message:
          'Inventory has changed or no longer exists. Refresh the page before editing again.',
      };
    }

    console.error('Bulk inventory update error:', error);

    return {
      success: false,
      message: 'Failed to update inventory. Please try again.',
    };
  }
}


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
    revalidatePath(
      `/admin/inventory/product/${updated.productId}`,
    );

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

