import 'server-only';

import { eq, inArray, and } from 'drizzle-orm';

import { db } from '@/app/db';
import {
  productInventory,
  productVariants,
  productVariantSizes,
} from '@/app/db/schema';

type ProductAvailability = {
  inStock: boolean;
  availableColors: string[];
};

export async function getProductAvailability(
  productIds: string[],
  selectedColor = '',
  selectedSize = '',
) {
  const availabilityByProduct =
    new Map<string, ProductAvailability>();

  if (productIds.length === 0) {
    return availabilityByProduct;
  }

  // Fetch all variants and their sizes in one query.
  const variants = await db
    .select({
      productId: productVariants.productId,
      variantId: productVariants.id,
      color: productVariants.color,
      variantSizeId: productVariantSizes.id,
      size: productVariantSizes.size,
    })
    .from(productVariants)
    .leftJoin(
      productVariantSizes,
      eq(
        productVariantSizes.variantId,
        productVariants.id,
      ),
    )
    .where(
      inArray(productVariants.productId, productIds),
    );

  // Fetch inventory for all requested products.
  const inventory = await db
    .select({
      productId: productInventory.productId,
      variantId: productInventory.variantId,
      variantSizeId: productInventory.variantSizeId,
      stockQuantity: productInventory.stockQuantity,
    })
    .from(productInventory)
    .where(
      and(
        inArray(productInventory.productId, productIds),
      ),
    );

  for (const productId of productIds) {
    const productVariants = variants.filter(
      (variant) => variant.productId === productId,
    );

    const productStock = inventory.filter(
      (item) => item.productId === productId,
    );

    const availableColors = new Set<string>();

    let inStock = false;

    // Products without color variants.
    if (productVariants.length === 0) {
      inStock =
        !selectedColor &&
        !selectedSize &&
        productStock.some(
          (item) =>
            item.variantId === null &&
            item.variantSizeId === null &&
            item.stockQuantity > 0,
        );
    } else {
      // Check each valid color and size combination.
      for (const variant of productVariants) {
        const hasStock = productStock.some(
          (item) =>
            item.variantId === variant.variantId &&
            item.variantSizeId === variant.variantSizeId &&
            item.stockQuantity > 0,
        );

        if (!hasStock) continue;

        const matchesSize =
          !selectedSize ||
          variant.size === selectedSize;

        if (!matchesSize) continue;

        availableColors.add(variant.color);

        const matchesColor =
          !selectedColor ||
          variant.color === selectedColor;

        if (matchesColor) {
          inStock = true;
        }
      }
    }

    availabilityByProduct.set(productId, {
      inStock,
      availableColors: [...availableColors],
    });
  }

  return availabilityByProduct;
}