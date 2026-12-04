'use client';

import { ShoppingCart, Check } from 'lucide-react';
import { useCart } from './CartProvider';

type Props = {
  product: {
    id: string;
    name: string;
    color: string;
    variantId: string | null;
    size: string | null;
    price: number;
    offer: number;
    image: string | null;
  };
  requiresSize: boolean;
  availableStock: number | null;
};

export default function AddToCartButton({
  product,
  requiresSize,
  availableStock,
}: Props) {
  const { items, addItem, loaded } = useCart();

  const isOutOfStock =
    availableStock !== null && availableStock <= 0;

  const canAdd =
    availableStock !== null &&
    availableStock > 0 &&
    (!requiresSize || product.size !== null);

  // Check whether this exact combination is already in the cart.
  const added = items.some(
    (item) =>
      item.id === product.id &&
      item.variantId === product.variantId &&
      item.color === product.color &&
      item.size === product.size,
  );

  function handleAdd() {
    if (!loaded || !canAdd) return;

    addItem(product);
  }

  return (
    <button
      type="button"
      onClick={handleAdd}
      disabled={!loaded || !canAdd}
      className="flex w-full items-center justify-center gap-3 rounded-lg bg-gray-900 px-6 py-4 font-semibold text-white transition enabled:hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {!loaded ? (
        'Loading Cart...'
      ) : isOutOfStock ? (
        'Out of Stock'
      ) : !canAdd ? (
        'Select a Size'
      ) : added ? (
        <>
          <Check size={20} />
          Added — Add Another
        </>
      ) : (
        <>
          <ShoppingCart size={20} />
          Add to Cart
        </>
      )}
    </button>
  );
}