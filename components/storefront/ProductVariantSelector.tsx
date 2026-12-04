'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';

import ProductGallery from '@/components/storefront/ProductGallery';
import AddToCartButton from '@/components/storefront/AddToCartButton';
import { getColorHex } from '@/utils/color-swatches';
import StockStatus from '@/components/storefront/StockStatus';

type Variant = {
  id: string;
  color: string;
  image: {
    id: string;
    secureUrl: string;
    position: number;
  } | null;
  sizes: string[];
};

type StorefrontInventory = {
  variantId: string | null;
  variantSizeId: string | null;
  size: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
};

type GalleryImage = {
  id: string;
  secureUrl: string;
  position: number;
};

type Props = {
  product: {
    id: string;
    name: string;
    price: number;
    offer: number;
  };
  variants: Variant[];
  legacyImages: GalleryImage[];
  initialColor?: string;
  inventory: StorefrontInventory[];
};

// Check whether a color has any purchasable inventory.
function isVariantInStock(variant: Variant, inventory: StorefrontInventory[]) {
  return inventory.some((item) => {
    if (item.variantId !== variant.id || item.stockQuantity <= 0) {
      return false;
    }

    if (variant.sizes.length === 0) {
      return item.variantSizeId === null;
    }

    return (
      item.variantSizeId !== null &&
      item.size !== null &&
      variant.sizes.includes(item.size)
    );
  });
}

// Check stock for a specific color and size.
function isSizeInStock(
  variantId: string,
  size: string,
  inventory: StorefrontInventory[],
) {
  return inventory.some(
    (item) =>
      item.variantId === variantId &&
      item.variantSizeId !== null &&
      item.size === size &&
      item.stockQuantity > 0,
  );
}

export default function ProductVariantSelector({
  product,
  variants,
  legacyImages,
  inventory,
  initialColor = '',
}: Props) {
  const requestedVariant = variants.find(
    (variant) => variant.color.toLowerCase() === initialColor.toLowerCase(),
  );

  const firstAvailableVariant = variants.find((variant) =>
    isVariantInStock(variant, inventory),
  );

  const initialVariant =
    requestedVariant ?? firstAvailableVariant ?? variants[0];

  const [selectedVariantId, setSelectedVariantId] = useState(
    initialVariant?.id ?? '',
  );

  const [selectedSize, setSelectedSize] = useState('');

  const selectedVariant = variants.find(
    (variant) => variant.id === selectedVariantId,
  );

  // Products without variants continue using their existing images.
  const fallbackImage =
    legacyImages[0] ?? variants.find((variant) => variant.image)?.image;

  const images = selectedVariant
    ? selectedVariant.image
      ? [selectedVariant.image]
      : fallbackImage
        ? [fallbackImage]
        : []
    : legacyImages;

  const selectedColor = selectedVariant?.color ?? '';
  const availableSizes = selectedVariant?.sizes ?? [];
  const requiresSize = availableSizes.length > 0;

  // Find inventory for the selected product combination.
  const selectedInventory = inventory.find((item) => {
    // Products without color variants.
    if (variants.length === 0) {
      return item.variantId === null && item.variantSizeId === null;
    }

    // Ensure the inventory belongs to the selected color.
    if (!selectedVariant || item.variantId !== selectedVariant.id) {
      return false;
    }

    // Color variants without sizes.
    if (!requiresSize) {
      return item.variantSizeId === null;
    }

    // Color variants with sizes.
    return (
      selectedSize !== '' &&
      item.variantSizeId !== null &&
      item.size === selectedSize
    );
  });

  const hasAvailableSelection =
    variants.length === 0
      ? (selectedInventory?.stockQuantity ?? 0) > 0
      : selectedVariant !== undefined &&
        isVariantInStock(selectedVariant, inventory);

  const availableStock = !hasAvailableSelection
    ? 0
    : requiresSize && !selectedSize
      ? null
      : (selectedInventory?.stockQuantity ?? 0);

  const lowStockThreshold = selectedInventory?.lowStockThreshold ?? 5;

  function handleVariantChange(variantId: string) {
    setSelectedVariantId(variantId);
    setSelectedSize('');
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 sm:gap-8 lg:grid-cols-2 lg:gap-12">
      {/* Left: Product Gallery */}
      <div className="min-w-0">
        <ProductGallery
          key={selectedVariant?.id ?? 'legacy'}
          productName={`${product.name} - ${selectedColor}`}
          images={images}
        />
      </div>

      {/* Right: Product options */}
      <div className="min-w-0 space-y-7 lg:pt-4">
        {variants.length > 0 && (
          <>
            <div>
              <h2 className="mb-3 flex items-center gap-1 text-sm font-semibold text-gray-900">
                Color:
                <span className="font-normal">{selectedColor}</span>
              </h2>

              <div className="flex flex-wrap items-center gap-3">
                {variants.map((variant) => {
                  const isSelected = selectedVariantId === variant.id;
                  const hex = getColorHex(variant.color);
                  const isInStock = isVariantInStock(variant, inventory);

                  const lightColors = [
                    '#FFFFFF',
                    '#FFFDD0',
                    '#D1D5DB',
                    '#C0C0C0',
                    '#87CEEB',
                    '#E5E7EB',
                  ];

                  const isLight = lightColors.includes(hex.toUpperCase());
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={!isInStock}
                      onClick={() => handleVariantChange(variant.id)}
                      aria-label={`${variant.color}${
                        !isInStock ? ' - Out of stock' : ''
                      }`}
                      aria-pressed={isSelected}
                      title={
                        isInStock
                          ? variant.color
                          : `${variant.color} - Out of stock`
                      }
                      className={`relative flex h-11 w-11 items-center justify-center rounded-full border-2 p-1 transition enabled:hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 disabled:cursor-not-allowed disabled:opacity-40 ${
                        isSelected ? 'border-gray-900' : 'border-transparent'
                      }`}
                    >
                      <span
                        className="flex h-full w-full items-center justify-center rounded-full border border-gray-300"
                        style={{ backgroundColor: hex }}
                      >
                        {isSelected && (
                          <Check
                            size={18}
                            strokeWidth={3}
                            className={isLight ? 'text-gray-900' : 'text-white'}
                          />
                        )}
                      </span>

                      {!isInStock && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-1/2 top-1/2 h-0.5 w-9 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-red-600"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {!selectedVariant?.image && (
                <p className="mt-2 text-sm text-amber-700">
                  No image is available for this color yet. The gallery may show
                  another color.
                </p>
              )}
            </div>

            <div className="pt-5 sm:pt-6">
              <h2 className="mb-4 text-sm font-semibold text-gray-900">
                Available Sizes
              </h2>

              {availableSizes.length > 0 ? (
                <div className="flex flex-wrap gap-2.5">
                  {availableSizes.map((size) => {
                    const isSelected = selectedSize === size;

                    const isInStock =
                      selectedVariant !== undefined &&
                      isSizeInStock(selectedVariant.id, size, inventory);

                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={!isInStock}
                        onClick={() => setSelectedSize(size)}
                        aria-pressed={isSelected}
                        aria-label={`${size}${
                          !isInStock ? ' - Out of stock' : ''
                        }`}
                        title={
                          isInStock
                            ? `Size ${size}`
                            : `Size ${size} - Out of stock`
                        }
                        className={`flex h-11 min-w-11 items-center justify-center rounded-lg border px-3 text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 ${
                          !isInStock
                            ? 'cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400 line-through'
                            : isSelected
                              ? 'border-gray-900 bg-gray-900 text-white'
                              : 'border-gray-300 bg-white hover:border-gray-600'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-gray-500">
                  No sizes have been added for this color yet.
                </p>
              )}
            </div>
          </>
        )}

        <div className="pt-3 sm:pt-4">
          <div className="mb-4">
            <StockStatus
              stock={availableStock}
              lowStockThreshold={lowStockThreshold}
            />
          </div>
          <AddToCartButton
            requiresSize={requiresSize}
            availableStock={availableStock}
            product={{
              id: product.id,
              name: product.name,
              color: selectedColor,
              variantId: selectedVariant?.id ?? null,
              size: selectedSize || null,
              price: product.price,
              offer: product.offer,
              image:
                selectedVariant?.image?.secureUrl ??
                fallbackImage?.secureUrl ??
                null,
            }}
          />
        </div>
      </div>
    </div>
  );
}
