'use client';

import { ShoppingCart, Check } from 'lucide-react';
import { useCart, getCartkey, getCartQuantityLimit } from './CartProvider';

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

  const productKey = getCartkey(
    product.id,
    product.color,
    product.variantId,
    product.size,
  );

  const cartQuantity = items
    .filter(
      (item) =>
        getCartkey(item.id, item.color, item.variantId, item.size) ===
        productKey,
    )
    .reduce((sum, item) => sum + item.quantity, 0);

  const quantityLimit = getCartQuantityLimit(availableStock ?? 0);

  const isOutOfStock = availableStock !== null && availableStock <= 0;

  const isLimitReached = quantityLimit > 0 && cartQuantity >= quantityLimit;

  const canAdd =
    availableStock !== null &&
    availableStock > 0 &&
    !isLimitReached &&
    (!requiresSize || product.size !== null);

  function handleAdd() {
    if (!loaded || !canAdd || availableStock === null) return;

    addItem({
      ...product,
      availableStock,
    });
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
      ) : availableStock === null || (requiresSize && !product.size) ? (
        'Select a Size'
      ) : isLimitReached ? (
        'Maximum Quantity in Cart'
      ) : cartQuantity ? (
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
