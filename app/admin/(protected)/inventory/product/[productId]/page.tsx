import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq, asc } from 'drizzle-orm';
import { z } from 'zod';
import { Boxes, Package, AlertTriangle } from 'lucide-react';

import { db } from '@/app/db';
import {
  products,
  productInventory,
  productVariants,
  productVariantSizes,
} from '@/app/db/schema';

import StatCard from '@/components/admin/StatCard';
import { requireAdmin } from '@/utils/superbase/require-admin';
import ProductInventoryForm from '@/components/admin/ProductInventoryForm';

export const dynamic = 'force-dynamic';

type ProductInventoryPageProps = {
  params: Promise<{
    productId: string;
  }>;
};

export default async function ProductInventoryPage({
  params,
}: ProductInventoryPageProps) {
  await requireAdmin();

  const { productId } = await params;

  // Validate the product ID.
  if (!z.uuid().safeParse(productId).success) {
    notFound();
  }

  // Retrieve product information
  const [product] = await db
    .select({
      id: products.id,
      name: products.name,
      price: products.price,
    })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);

  if (!product) {
    notFound();
  }

  // Retrieve all inventory belonging to this product
  const inventoryList = await db
    .select({
      id: productInventory.id,
      variantId: productInventory.variantId,
      color: productVariants.color,
      size: productVariantSizes.size,
      sku: productInventory.sku,
      stockQuantity: productInventory.stockQuantity,
      lowStockThreshold: productInventory.lowStockThreshold,
      updatedAt: productInventory.updatedAt,
    })
    .from(productInventory)
    .leftJoin(
      productVariants,
      eq(productInventory.variantId, productVariants.id),
    )
    .leftJoin(
      productVariantSizes,
      eq(productInventory.variantSizeId, productVariantSizes.id),
    )
    .where(eq(productInventory.productId, productId))
    .orderBy(
      asc(productVariants.color),
      asc(productVariantSizes.createdAt),
      asc(productInventory.id),
    );

  // Calculate product-level inventory statistics
  const totalSkus = inventoryList.length;

  const totalStock = inventoryList.reduce(
    (total, item) => total + item.stockQuantity,
    0,
  );

  const lowStock = inventoryList.filter(
    (item) =>
      item.stockQuantity > 0 && item.stockQuantity <= item.lowStockThreshold,
  ).length;

  return (
    <div className="p-5">
      {/* Page heading */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-700">
          Manage Product Inventory
        </h1>

        <div className="mt-2 flex flex-wrap gap-2 text-sm text-gray-500">
          <Link href="/admin" className="hover:text-blue-500">
            Home
          </Link>

          <span>/</span>

          <Link href="/admin/inventory" className="hover:text-blue-500">
            Inventory
          </Link>

          <span>/</span>
          <span>Manage Stock</span>
        </div>
      </div>

      {/* Product information */}
      <div className="mb-6 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-700">{product.name}</h2>

        <p className="mt-2 text-sm text-gray-500">
          Manage inventory for all colors and sizes of this product.
        </p>

        <p className="mt-2 text-sm font-medium text-gray-700">
          Price: ${Number(product.price).toFixed(2)}
        </p>
      </div>

      {/* Inventory summary */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Total SKUs"
          value={totalSkus.toLocaleString()}
          color="bg-[#3498db]"
          icon={Boxes}
        />

        <StatCard
          title="Units in Stock"
          value={totalStock.toLocaleString()}
          color="bg-[#26c281]"
          icon={Package}
        />

        <StatCard
          title="Low Stock"
          value={lowStock.toLocaleString()}
          color="bg-[#f39c12]"
          icon={AlertTriangle}
        />
      </div>

      <ProductInventoryForm
        productId={product.id}
        inventory={inventoryList.map((item) => ({
          ...item,
          updatedAt: item.updatedAt.toISOString(),
        }))}
      />

      <div className="mt-6">
        <Link
          href="/admin/inventory"
          className="inline-flex rounded border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Back to Inventory
        </Link>
      </div>
    </div>
  );
}
