
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/app/db';

import {
  productInventory,
  products,
  productVariants,
  productVariantSizes,
} from '@/app/db/schema';

import InventoryEditForm from '@/components/admin/InventoryEditForm';
import { requireAdmin } from '@/utils/superbase/require-admin';

export const dynamic = 'force-dynamic';

type InventoryEditPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function InventoryEditPage({
  params,
}: InventoryEditPageProps) {
  await requireAdmin();

  const { id } = await params;

  if (!z.uuid().safeParse(id).success) {
    notFound();
  }

  const [inventory] = await db
    .select({
      id: productInventory.id,
      productName: products.name,
      color: productVariants.color,
      size: productVariantSizes.size,
      sku: productInventory.sku,
      stockQuantity: productInventory.stockQuantity,
      lowStockThreshold: productInventory.lowStockThreshold,
      updatedAt: productInventory.updatedAt,
    })
    .from(productInventory)
    .innerJoin(
      products,
      eq(productInventory.productId, products.id),
    )
    .leftJoin(
      productVariants,
      eq(productInventory.variantId, productVariants.id),
    )
    .leftJoin(
      productVariantSizes,
      eq(
        productInventory.variantSizeId,
        productVariantSizes.id,
      ),
    )
    .where(eq(productInventory.id, id))
    .limit(1);

  if (!inventory) {
    notFound();
  }

  return (
    <div className="p-5">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-700">
          Edit Inventory
        </h1>

        <div className="mt-2 flex flex-wrap gap-2 text-sm text-gray-500">
          <Link href="/admin" className="hover:text-blue-500">
            Home
          </Link>

          <span>/</span>

          <Link
            href="/admin/inventory"
            className="hover:text-blue-500"
          >
            Inventory
          </Link>

          <span>/</span>
          <span>Edit Inventory</span>
        </div>
      </div>

      <InventoryEditForm
        key={`${inventory.id}-${inventory.updatedAt.toISOString()}`}
        inventory={{
          ...inventory,
          updatedAt: inventory.updatedAt.toISOString(),
        }}
      />
    </div>
  );
}
