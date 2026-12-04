
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { updateProductInventory } from '@/app/admin/(protected)/inventory/actions';

type InventoryItem = {
  id: string;
  variantId: string | null;
  color: string | null;
  size: string | null;
  sku: string;
  stockQuantity: number;
  lowStockThreshold: number;
  updatedAt: string;
};

type ProductInventoryFormProps = {
  productId: string;
  inventory: InventoryItem[];
};

export default function ProductInventoryForm({
  productId,
  inventory,
}: ProductInventoryFormProps) {
    const router = useRouter();

const [pending, setPending] = useState(false);

const [message, setMessage] = useState('');

const [messageType, setMessageType] = useState<
  'success' | 'error'
>('success');

  // Store editable values separately from original data.
  const [rows, setRows] = useState(() =>
    inventory.map((item) => ({
      ...item,
      stockQuantity: String(item.stockQuantity),
      lowStockThreshold: String(item.lowStockThreshold),
    })),
  );

  // Update one field in one inventory row.
  function updateRow(
    id: string,
    field: 'stockQuantity' | 'lowStockThreshold',
    value: string,
  ) {
    setRows((currentRows) =>
      currentRows.map((row) =>
        row.id === id
          ? { ...row, [field]: value }
          : row,
      ),
    );
  }

  // Validate stock quantities and thresholds.
  function isValidQuantity(value: string) {
    const quantity = Number(value);

    return (
      value.trim() !== '' &&
      Number.isInteger(quantity) &&
      quantity >= 0 &&
      quantity <= 2147483647
    );
  }

  // Find only rows that have been modified.
  const changedRows = rows.filter((row) => {
    const original = inventory.find(
      (item) => item.id === row.id,
    );

    if (!original) return false;

    return (
      row.stockQuantity !==
        String(original.stockQuantity) ||
      row.lowStockThreshold !==
        String(original.lowStockThreshold)
    );
  });

  const hasInvalidValues = rows.some(
    (row) =>
      !isValidQuantity(row.stockQuantity) ||
      !isValidQuantity(row.lowStockThreshold),
  );

  // Restore original inventory values.
  function resetChanges() {
    setRows(
      inventory.map((item) => ({
        ...item,
        stockQuantity: String(item.stockQuantity),
        lowStockThreshold: String(item.lowStockThreshold),
      })),
    );
  }

  async function handleSave() {
    if (
      pending ||
      hasInvalidValues ||
      changedRows.length === 0
    ) {
      return;
    }
  
    setPending(true);
    setMessage('');
  
    try {
      const items = changedRows.map((row) => {
        const original = inventory.find(
          (item) => item.id === row.id,
        );
  
        if (!original) {
          throw new Error('Original inventory not found.');
        }
  
        return {
          id: row.id,
          stockQuantity: Number(row.stockQuantity),
          lowStockThreshold: Number(row.lowStockThreshold),
          expectedStockQuantity: original.stockQuantity,
          expectedUpdatedAt: original.updatedAt,
        };
      });
  
      const result = await updateProductInventory({
        productId,
        items,
      });
  
      setMessage(result.message);
  
      setMessageType(
        result.success ? 'success' : 'error',
      );
  
      if (result.success) {
        // Return to the updated inventory dashboard.
        router.push('/admin/inventory');
      }
    } catch {
      setMessageType('error');
      setMessage('Failed to save inventory. Please try again.');
    } finally {
      setPending(false);
    }
  }

  const inputClass =
    'w-24 rounded border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500';

  return (
    <section
      data-product-id={productId}
      className="overflow-hidden bg-white shadow-sm"
    >
      <div className="border-b border-gray-200 p-5">
        <h2 className="text-lg font-semibold text-gray-700">
          Inventory Combinations
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          Update stock quantities and low-stock thresholds
          for each color and size.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-5 py-4">Color</th>
              <th className="px-5 py-4">Size</th>
              <th className="px-5 py-4">SKU</th>
              <th className="px-5 py-4">Stock</th>
              <th className="px-5 py-4">Threshold</th>
              <th className="px-5 py-4">Status</th>
            </tr>
          </thead>

          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-5 py-10 text-center text-gray-400"
                >
                  No inventory records found.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const stock = Number(row.stockQuantity);
                const threshold = Number(
                  row.lowStockThreshold,
                );

                const valid =
                  isValidQuantity(row.stockQuantity) &&
                  isValidQuantity(row.lowStockThreshold);

                const isChanged = changedRows.some(
                  (item) => item.id === row.id,
                );

                const status = !valid
                  ? 'Invalid quantity'
                  : stock === 0
                    ? 'Out of stock'
                    : stock <= threshold
                      ? 'Low stock'
                      : 'In stock';

                const statusClass =
                  !valid || stock === 0
                    ? 'bg-red-100 text-red-700'
                    : stock <= threshold
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-green-100 text-green-700';

                return (
                  <tr
                    key={row.id}
                    className={`border-t border-gray-100 ${
                      isChanged
                        ? 'bg-blue-50'
                        : 'hover:bg-gray-50'
                    }`}
                  >
                    <td className="px-5 py-4 text-gray-700">
                      {row.color ?? '—'}
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {row.size ?? '—'}
                    </td>

                    <td className="px-5 py-4 text-xs text-gray-600">
                      {row.sku}
                    </td>

                    <td className="px-5 py-4">
                      <input
                        type="number"
                        min={0}
                        max={2147483647}
                        step={1}
                        disabled={pending}
                        aria-label={`Stock for ${row.sku}`}
                        value={row.stockQuantity}
                        onChange={(event) =>
                          updateRow(
                            row.id,
                            'stockQuantity',
                            event.target.value,
                          )
                        }
                        className={inputClass}
                      />
                    </td>

                    <td className="px-5 py-4">
                      <input
                        type="number"
                        min={0}
                        max={2147483647}
                        step={1}
                        disabled={pending}
                        aria-label={`Threshold for ${row.sku}`}
                        value={row.lowStockThreshold}
                        onChange={(event) =>
                          updateRow(
                            row.id,
                            'lowStockThreshold',
                            event.target.value,
                          )
                        }
                        className={inputClass}
                      />
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${statusClass}`}
                      >
                        {status}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {hasInvalidValues && (
        <p
          role="alert"
          className="mx-5 mt-4 rounded bg-red-50 p-3 text-sm text-red-700"
        >
          Stock and threshold values must be valid,
          non-negative whole numbers.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-200 p-5">
        <p className="text-sm text-gray-500">
          {changedRows.length} modified inventory record(s)
        </p>

        {message && (
  <p
    role="status"
    className={`mx-5 mt-4 rounded border p-3 text-sm ${
      messageType === 'success'
        ? 'border-green-200 bg-green-50 text-green-700'
        : 'border-red-200 bg-red-50 text-red-700'
    }`}
  >
    {message}
  </p>
)}

        <div className="flex flex-wrap gap-3">
        <button
  type="button"
  onClick={handleSave}
  disabled={
    pending ||
    hasInvalidValues ||
    changedRows.length === 0
  }
  className="rounded bg-[#26c281] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#20a66e] disabled:cursor-not-allowed disabled:opacity-50"
>
  {pending ? 'Saving...' : 'Save All Changes'}
</button>

          <button
            type="button"
            onClick={resetChanges}
            disabled={pending || changedRows.length === 0}
            className="rounded border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Reset Changes
          </button>
        </div>
      </div>
    </section>
  );
}
