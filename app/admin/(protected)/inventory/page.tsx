import {
  and,
  count,
  desc,
  eq,
  gt,
  ilike,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import Link from 'next/link';
import { Boxes, Package, PackageX, AlertTriangle, Pencil } from 'lucide-react';

import StatCard from '@/components/admin/StatCard';
import { db } from '@/app/db';
import {
  productInventory,
  products,
  productVariants,
  productVariantSizes,
} from '@/app/db/schema';

import Pagination from '@/components/admin/Pagination';
import { requireAdmin } from '@/utils/superbase/require-admin';

export const dynamic = 'force-dynamic';

const pageSize = 10;

type InventoryPageProps = {
  searchParams: Promise<{
    page?: string | string[];
    q?: string | string[];
    status?: string | string[];
  }>;
};

export default async function InventoryPage({
  searchParams,
}: InventoryPageProps) {
  await requireAdmin();

  const params = await searchParams;

  const search =
    typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';

  const allowedStatuses = ['all', 'in-stock', 'low-stock', 'out-of-stock'];

  const status =
    typeof params.status === 'string' && allowedStatuses.includes(params.status)
      ? params.status
      : 'all';

  const conditions: SQL[] = [];

  // Search conditions
  if (search) {
    const searchPattern = `%${search}%`;

    const searchCondition = or(
      ilike(products.name, searchPattern),
      ilike(productInventory.sku, searchPattern),
      ilike(productVariants.color, searchPattern),
      ilike(productVariantSizes.size, searchPattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  // Stock status conditions
  if (status === 'in-stock') {
    conditions.push(
      gt(productInventory.stockQuantity, productInventory.lowStockThreshold),
    );
  }

  if (status === 'low-stock') {
    conditions.push(
      gt(productInventory.stockQuantity, 0),
      lte(productInventory.stockQuantity, productInventory.lowStockThreshold),
    );
  }

  if (status === 'out-of-stock') {
    conditions.push(eq(productInventory.stockQuantity, 0));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const requestedPage = Number(params.page ?? 1);

  const validPage =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  // Retrieve inventory statistics
  const [inventoryStats] = await db
    .select({
      totalSkus: count(),

      totalStock: sql<number>`
            COALESCE(SUM(${productInventory.stockQuantity}), 0)
          `.mapWith(Number),

      lowStock: sql<number>`
            COUNT(*) FILTER (
              WHERE ${productInventory.stockQuantity} > 0
              AND ${productInventory.stockQuantity}
                  <= ${productInventory.lowStockThreshold}
            )
          `.mapWith(Number),

      outOfStock: sql<number>`
            COUNT(*) FILTER (
              WHERE ${productInventory.stockQuantity} = 0
            )
          `.mapWith(Number),
    })
    .from(productInventory);

  const totalInventory = inventoryStats?.totalSkus ?? 0;
  const totalStock = inventoryStats?.totalStock ?? 0;
  const lowStock = inventoryStats?.lowStock ?? 0;
  const outOfStock = inventoryStats?.outOfStock ?? 0;

  // Count only matching inventory records
  const [filteredCountResult] = await db
    .select({
      total: count(),
    })
    .from(productInventory)
    .innerJoin(products, eq(productInventory.productId, products.id))
    .leftJoin(
      productVariants,
      eq(productInventory.variantId, productVariants.id),
    )
    .leftJoin(
      productVariantSizes,
      eq(productInventory.variantSizeId, productVariantSizes.id),
    )
    .where(whereClause);

  const filteredTotal = filteredCountResult?.total ?? 0;

  const totalPages = Math.max(1, Math.ceil(filteredTotal / pageSize));

  const currentPage = Math.min(validPage, totalPages);

  const offset = (currentPage - 1) * pageSize;

  const inventoryList = await db
    .select({
      id: productInventory.id,
      productId: productInventory.productId,
      productName: products.name,
      color: productVariants.color,
      size: productVariantSizes.size,
      sku: productInventory.sku,
      stockQuantity: productInventory.stockQuantity,
      lowStockThreshold: productInventory.lowStockThreshold,
      updatedAt: productInventory.updatedAt,
    })
    .from(productInventory)
    .innerJoin(products, eq(productInventory.productId, products.id))
    .leftJoin(
      productVariants,
      eq(productInventory.variantId, productVariants.id),
    )
    .leftJoin(
      productVariantSizes,
      eq(productInventory.variantSizeId, productVariantSizes.id),
    )
    .where(whereClause)
    .orderBy(desc(productInventory.createdAt), desc(productInventory.id))
    .limit(pageSize)
    .offset(offset);

  return (
    <div className="p-5">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-700">Inventory</h1>

        <div className="mt-2 flex gap-2 text-sm text-gray-500">
          <Link href="/admin" className="hover:text-blue-500">
            Home
          </Link>

          <span>/</span>
          <span>Inventory</span>
        </div>
      </div>

      {/* Inventory Summary Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total SKUs"
          value={totalInventory.toLocaleString()}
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

        <StatCard
          title="Out of Stock"
          value={outOfStock.toLocaleString()}
          color="bg-[#e74c3c]"
          icon={PackageX}
        />
      </div>

      <section className="overflow-hidden bg-white shadow-sm">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-gray-700">
            Product Inventory
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Manage product SKUs and monitor stock availability.
          </p>
        </div>

        {/* Search and Filter */}
        <form
          action="/admin/inventory"
          method="GET"
          className="border-b border-gray-200 px-5 py-4"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="flex-1">
              <label
                htmlFor="inventory-search"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Search Inventory
              </label>

              <input
                id="inventory-search"
                type="search"
                name="q"
                defaultValue={search}
                maxLength={100}
                placeholder="Search product, SKU, color or size..."
                className="w-full rounded border border-gray-300 px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="w-full lg:w-52">
              <label
                htmlFor="stock-status"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Stock Status
              </label>

              <select
                id="stock-status"
                name="status"
                defaultValue={status}
                className="w-full rounded border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-700 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              >
                <option value="all">All Statuses</option>
                <option value="in-stock">In Stock</option>
                <option value="low-stock">Low Stock</option>
                <option value="out-of-stock">Out of Stock</option>
              </select>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded bg-[#26c281] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#20a66e]"
              >
                Search
              </button>

              <Link
                href="/admin/inventory"
                className="rounded border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
              >
                Reset
              </Link>
            </div>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-4">Product</th>
                <th className="px-5 py-4">SKU</th>
                <th className="px-5 py-4">Color</th>
                <th className="px-5 py-4">Size</th>
                <th className="px-5 py-4">Stock</th>
                <th className="px-5 py-4">Threshold</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Last Updated</th>
                <th className="px-5 py-4">Actions</th>
              </tr>
            </thead>

            <tbody>
              {inventoryList.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-10 text-center text-gray-400"
                  >
                    No inventory records found.
                  </td>
                </tr>
              ) : (
                inventoryList.map((item) => {
                  const isOutOfStock = item.stockQuantity === 0;

                  const isLowStock =
                    !isOutOfStock &&
                    item.stockQuantity <= item.lowStockThreshold;

                  const status = isOutOfStock
                    ? 'Out of stock'
                    : isLowStock
                      ? 'Low stock'
                      : 'In stock';

                  const statusClass = isOutOfStock
                    ? 'bg-red-100 text-red-700'
                    : isLowStock
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-green-100 text-green-700';

                  return (
                    <tr
                      key={item.id}
                      className="border-t border-gray-100 transition hover:bg-gray-50"
                    >
                      <td className="px-5 py-4 font-medium text-gray-700">
                        <Link
                          href={`/admin/products/${item.productId}/edit`}
                          className="hover:text-blue-500"
                        >
                          {item.productName}
                        </Link>
                      </td>

                      <td className="px-5 py-4 text-xs text-gray-600">
                        {item.sku}
                      </td>

                      <td className="px-5 py-4 text-gray-700">
                        {item.color ?? '—'}
                      </td>

                      <td className="px-5 py-4 text-gray-700">
                        {item.size ?? '—'}
                      </td>

                      <td className="px-5 py-4 font-semibold text-gray-700">
                        {item.stockQuantity}
                      </td>

                      <td className="px-5 py-4 text-gray-700">
                        {item.lowStockThreshold}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${statusClass}`}
                        >
                          {status}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                        {item.updatedAt.toLocaleDateString('en-GB', {
                          timeZone: 'UTC',
                        })}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/admin/inventory/${item.id}/edit`}
                            className="inline-flex items-center gap-2 whitespace-nowrap rounded bg-blue-500 px-3 py-2 text-xs font-medium text-white transition hover:bg-blue-600"
                          >
                            <Pencil size={16} />
                            Edit
                          </Link>

                          <Link
                            href={`/admin/inventory/product/${item.productId}`}
                            className="inline-flex items-center gap-2 whitespace-nowrap rounded bg-[#26c281] px-3 py-2 text-xs font-medium text-white transition hover:bg-[#20a66e]"
                          >
                            <Package size={16} />
                            Manage Stock
                          </Link>

                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-4 text-center text-sm text-gray-500">
        Showing {inventoryList.length} of {filteredTotal}
        {' matching inventory records · '}
        Page {currentPage} of {totalPages}
      </p>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        basePath="/admin/inventory"
        queryParams={{
          q: search,
          status: status === 'all' ? '' : status,
        }}
      />
    </div>
  );
}
