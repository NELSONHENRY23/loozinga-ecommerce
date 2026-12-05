
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import type { ReactNode } from "react";

export type CartItem = {
  id: string;
  name: string;
  color: string;
  variantId: string | null;
  size: string | null;
  price: number;
  offer: number;
  image: string | null;
  quantity: number;
  availableStock: number;
};

type NewCartItem = Omit<CartItem, "quantity">;

type CartContextType = {
  items: CartItem[];
  loaded: boolean;
  addItem: (product: NewCartItem) => void;
  removeItem: (id: string, color: string, variantId: string | null, size: string | null) => void;
  updateQuantity: (
    id: string,
    color: string,
    variantId: string | null,
    size: string | null,
    quantity: number,
  ) => void;
  clearCart: () => void;
  itemCount: number;
  total: number;
};

const CartContext = createContext<CartContextType | null>(null);

const STORAGE_KEY = "loozinga-cart";
export const MAX_QUANTITY = 99;

export function getCartQuantityLimit(availableStock: number){
  return  Math.max(
    0,
    Math.min(availableStock, MAX_QUANTITY)
  );
}

// Use the variant ID when available.
// Fall back to color for older products without variants.
export function getCartkey(
  id: string,
  color: string,
  variantId?: string | null,
  size?: string | null,
) {
  return JSON.stringify([id, variantId ?? color, size ?? null]);
}

// Read saved cart data and support older items without variantId.
function getSavedCart(): CartItem[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(
        (item): item is Record<string, unknown> =>
          item !== null && typeof item === "object",
      )
      .filter(
        (item) =>
          typeof item.id === "string" &&
          typeof item.name === "string" &&
          typeof item.color === "string" &&
          typeof item.price === "number" &&
          Number.isFinite(item.price) &&
          item.price >= 0 &&
          typeof item.offer === "number" &&
          Number.isFinite(item.offer) &&
          item.offer >= 0 &&
          item.offer <= 100 &&
          (item.image === null ||
            typeof item.image === "string") &&
          typeof item.quantity === "number" &&
          Number.isInteger(item.quantity) &&
          item.quantity >= 1 &&
          item.quantity <= MAX_QUANTITY &&
          (item.variantId === undefined ||
            item.variantId === null ||
            typeof item.variantId === "string")&&
          (item.size === undefined ||
            item.size === null ||
            typeof item.size === "string")
          
      )
      .map(
        (item): CartItem => ({
          id: item.id as string,
          name: item.name as string,
          color: item.color as string,
          variantId:
            typeof item.variantId === "string"
              ? item.variantId
              : null,
              size: typeof item.size === "string"
              ? item.size
              : null,
          price: item.price as number,
          offer: item.offer as number,
          image: item.image as string | null,
          quantity: item.quantity as number,
          availableStock: 
            typeof item.availableStock === "number" &&
            Number.isInteger(item.availableStock) &&
            item.availableStock >= 0
              ? item.availableStock
              : 0,
        }),
      );
  } catch {
    console.error("Could not read saved cart");
    return [];
  }
}

export function CartProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  // Restore the saved cart after the browser loads.
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setItems(getSavedCart());
      setLoaded(true);
    }, 0);

    return () => window.clearTimeout(timeout);
  }, []);

  // Save cart changes only after restoration finishes.
  useEffect(() => {
    if (!loaded) return;

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      console.error("Could not save shopping cart");
    }
  }, [items, loaded]);

  function addItem(product: NewCartItem) {
    if (!Number.isInteger(product.availableStock) || product.availableStock <= 0){
      return;
    }

    const quantityLimit = getCartQuantityLimit(product.availableStock);
   

    // Size requirements are validated against the database
    // during checkout
    setItems((previous) => {
      const productKey = getCartkey(
        product.id,
        product.color,
        product.variantId,
        product.size,
      );

      const existing = previous.find(
        (item) =>
          getCartkey(item.id, item.color, item.variantId, item.size) ===
          productKey,
      );

      if (existing) {
        return previous.map((item) =>
          getCartkey(item.id, item.color, item.variantId, item.size) ===
          productKey
            ? {
                ...item,
                availableStock: product.availableStock,
                quantity: 
                    item.quantity >= quantityLimit
                    ? item.quantity
                    : item.quantity + 1,
                
              }
            : item,
        );
      }

      return [
        ...previous,
        {
          ...product,
          quantity: 1,
        },
      ];
    });
  }

  function removeItem(id: string, color: string, variantId: string | null, size: string | null) {
    const productKey = getCartkey(id, color, variantId, size);

    setItems((previous) =>
      previous.filter(
        (item) => getCartkey(item.id, item.color, item.variantId, item.size) !== productKey,
      ),
    );
  }

  function updateQuantity(
    id: string,
    color: string,
    variantId: string | null,
    size: string | null,
    quantity: number,
  ) {
    if (!Number.isInteger(quantity)) return;

    if (quantity <= 0) {
      removeItem(id, color, variantId, size);
      return;
    }

    const productKey = getCartkey(id, color, variantId, size);

    setItems((previous) =>
      previous.map((item) =>{
        const itemKey = getCartkey(item.id, item.color, item.variantId, item.size);

        if(itemKey !== productKey){
          return item;
        }

        const quantityLimit = getCartQuantityLimit(item.availableStock);

        // Prevent increases beyond the available stock
        if(
          quantity > item.quantity &&
          quantity > quantityLimit
        ){
          return item;
        }

        return {
          ...item,
          quantity,
        };
      }
          
      ),
    );
  }

  function clearCart() {
    setItems([]);
  }

  const itemCount = items.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );

  const totalCents = items.reduce((sum, item) => {
    const unitPriceCents =
      Math.round(item.price * (1 - item.offer / 100) * 100);

    return sum + unitPriceCents * item.quantity;
  }, 0);

  const total = totalCents / 100;

  return (
    <CartContext.Provider
      value={{
        items,
        loaded,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        itemCount,
        total,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}
