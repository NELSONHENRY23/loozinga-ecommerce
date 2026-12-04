
'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import { updateInventory } from '@/app/admin/(protected)/inventory/actions';

type InventoryEditFormProps = {
  inventory: {
    id: string;
    productName: string;
    color: string | null;
    size: string | null;
    sku: string;
    stockQuantity: number;
    lowStockThreshold: number;
    updatedAt: string;
  };
};

export default function InventoryEditForm({
  inventory,
}: InventoryEditFormProps) {
  const router = useRouter();

  const [sku, setSku] = useState(inventory.sku);

  const [stockQuantity, setStockQuantity] = useState(
    String(inventory.stockQuantity),
  );

  const [lowStockThreshold, setLowStockThreshold] = useState(
    String(inventory.lowStockThreshold),
  );

  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  const stock = Number(stockQuantity);
  const threshold = Number(lowStockThreshold);

  const validNumbers =
    stockQuantity.trim() !== '' &&
    lowStockThreshold.trim() !== '' &&
    Number.isInteger(stock) &&
    Number.isInteger(threshold) &&
    stock >= 0 &&
    threshold >= 0 &&
    stock <= 2147483647 &&
    threshold <= 2147483647;

  const status = !validNumbers
    ? 'Invalid quantity'
    : stock === 0
      ? 'Out of stock'
      : stock <= threshold
        ? 'Low stock'
        : 'In stock';

  const statusClass = !validNumbers || stock === 0
    ? 'bg-red-100 text-red-700'
    : stock <= threshold
      ? 'bg-amber-100 text-amber-700'
      : 'bg-green-100 text-green-700';

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (pending) return;

    setMessage('');

    if (!sku.trim() || !validNumbers) {
      setMessage('Please enter valid inventory information.');
      return;
    }

    setPending(true);

    try {
      const result = await updateInventory({
        id: inventory.id,
        sku,
        stockQuantity: stock,
        lowStockThreshold: threshold,
        expectedStockQuantity: inventory.stockQuantity,
        expectedUpdatedAt: inventory.updatedAt,
      });

      if (!result.success) {
        setMessage(result.message);
        return;
      }

      router.push('/admin/inventory');
      router.refresh();

    } catch {
      setMessage('Failed to save inventory. Please try again.');
    } finally {
      setPending(false);
    }
  }

  const inputClass =
    'w-full rounded border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100';

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 bg-white p-5 shadow-sm"
    >
      <div className="border-b border-gray-200 pb-5">
        <h2 className="text-lg font-semibold text-gray-700">
          Inventory Information
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-sm text-gray-500">Product</p>
            <p className="mt-1 font-medium text-gray-700">
              {inventory.productName}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Color</p>
            <p className="mt-1 font-medium text-gray-700">
              {inventory.color ?? '—'}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Size</p>
            <p className="mt-1 font-medium text-gray-700">
              {inventory.size ?? '—'}
            </p>
          </div>
        </div>
      </div>

      <div>
        <label
          htmlFor="sku"
          className="mb-2 block text-sm font-medium text-gray-700"
        >
          SKU
        </label>

        <input
          id="sku"
          type="text"
          value={sku}
          onChange={(event) => setSku(event.target.value)}
          maxLength={100}
          required
          disabled={pending}
          className={inputClass}
        />

        <p className="mt-2 text-xs text-gray-500">
          Unique identifier for this sellable product combination.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="stockQuantity"
            className="mb-2 block text-sm font-medium text-gray-700"
          >
            Stock Quantity
          </label>

          <input
            id="stockQuantity"
            type="number"
            min={0}
            max={2147483647}
            step={1}
            value={stockQuantity}
            onChange={(event) =>
              setStockQuantity(event.target.value)
            }
            required
            disabled={pending}
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor="lowStockThreshold"
            className="mb-2 block text-sm font-medium text-gray-700"
          >
            Low-stock Threshold
          </label>

          <input
            id="lowStockThreshold"
            type="number"
            min={0}
            max={2147483647}
            step={1}
            value={lowStockThreshold}
            onChange={(event) =>
              setLowStockThreshold(event.target.value)
            }
            required
            disabled={pending}
            className={inputClass}
          />

          <p className="mt-2 text-xs text-gray-500">
            Show a warning when stock reaches this quantity.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span className="text-sm font-medium text-gray-700">
          Stock Status:
        </span>

        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${statusClass}`}
        >
          {status}
        </span>
      </div>

      {message && (
        <p
          role="alert"
          className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {message}
        </p>
      )}

      <div className="flex flex-wrap gap-3 border-t border-gray-200 pt-5">
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-[#26c281] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#20a66e] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? 'Saving...' : 'Save Changes'}
        </button>

        <Link
          href="/admin/inventory"
          className="rounded border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
