'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/app/db';
import { products, productImages, productInventory } from '@/app/db/schema';
import { cloudinary } from '@/utils/cloudinary';
import { requireAdmin } from '@/utils/superbase/require-admin';

const productSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(255),

  description: z.string().trim().min(1, 'Description is required'),

  price: z.number().positive('Price must be greater than 0'),

  offer: z.number().int().min(0).max(100),

  categoryId: z.number().int().positive(),
});
const updateProductSchema = productSchema;

const createProductSchema = productSchema;

export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export type CreateProductInput = z.infer<typeof createProductSchema>;

export type ProductInput = z.infer<typeof productSchema>;

type CreateProductResult =
  | {
      success: true;
      message: string;
      productId: string;
    }
  | {
      success: false;
      message: string;
    };

type UpdateProductResult =
  | {
      success: true;
      message: string;
    }
  | {
      success: false;
      message: string;
    };

/* CREATE PRODUCT */

export async function createProduct(
  input: CreateProductInput,
): Promise<CreateProductResult> {
  // verify administrator before performing any database work
  await requireAdmin();

  // Validate product information
  const parsed = createProductSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? 'Invalid product data',
    };
  }

  try {
    const newProduct = await db.transaction(async (tx) => {
      // Create the product
      const [product] = await tx
        .insert(products)
        .values({
          name: parsed.data.name,
          description: parsed.data.description,
          price: parsed.data.price,
          offer: parsed.data.offer,
          categoryId: parsed.data.categoryId,
        })
        .returning({
          id: products.id,
        });

      // Verify that the product was created
      if (!product) {
        throw new Error('Could not create product.');
      }

      // Create its inventory record
      await tx.insert(productInventory).values({
        productId: product.id,
        sku: `PRD-${product.id.replace(/-/g, '').toUpperCase()}`,
        stockQuantity: 0,
        lowStockThreshold: 5,
      });

      // Return the created product
      return product;
    });
    revalidatePath('/admin/products');
    revalidatePath('/admin/inventory');

    return {
      success: true,
      message: 'Product created successfully.',
      productId: newProduct.id,
    };
  } catch (error) {
    console.error('CREATE PRODUCT ERROR:', error);

    return {
      success: false,
      message: 'Could not create product.',
    };
  }
}

/*  UPDATE PRODUCT */

export async function updateProduct(
  productId: string,
  input: UpdateProductInput,
): Promise<UpdateProductResult> {
  // verify administrator before performing any database work
  await requireAdmin();

  const productIdSchema = z.string().uuid();

  const parsedId = productIdSchema.safeParse(productId);

  if (!parsedId.success) {
    return {
      success: false,
      message: 'Invalid product ID.',
    };
  }

  const parsed = updateProductSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? 'Invalid product data',
    };
  }

  try {
    const [updatedProduct] = await db
      .update(products)
      .set({
        name: parsed.data.name,
        description: parsed.data.description,
        price: parsed.data.price,
        offer: parsed.data.offer,
        categoryId: parsed.data.categoryId,
        updatedAt: new Date(),
      })
      .where(eq(products.id, parsedId.data))
      .returning({
        id: products.id,
      });

    if (!updatedProduct) {
      return {
        success: false,
        message: 'Product could not be found.',
      };
    }

    revalidatePath('/admin/products');
    revalidatePath('/admin/inventory');
    revalidatePath(`/admin/products/${productId}/edit`);
    revalidatePath(`/admin/products/${productId}/images`);
    revalidatePath(`/products/${parsedId.data}`);
    return {
      success: true,
      message: 'Product updated successfully.',
    };
  } catch (error) {
    console.error('UPDATE PRODUCT ERROR:', error);

    return {
      success: false,
      message: 'Could not update product.',
    };
  }
}

/* DELETE PRODUCT */

export async function deleteProduct(productId: string) {
  // verify administrator before performing any database work
  await requireAdmin();

  const parsed = z.uuid().safeParse(productId);

  if (!parsed.success) {
    return {
      success: false,
      message: 'Invalid product ID.',
    };
  }

  try {
    const result = await db.transaction(async (tx) => {
      // Lock the product before checking its inventory.
const [product] = await tx
  .select({ id: products.id })
  .from(products)
  .where(eq(products.id, parsed.data))
  .for('update');

if (!product) {
  return {
    deleted: false,
    message: 'Product not found.',
    publicIds: [],
    missingIds: 0,
  };
}

// Get and lock all inventory records for this product.
const inventory = await tx
  .select({
    stockQuantity: productInventory.stockQuantity,
  })
  .from(productInventory)
  .where(eq(productInventory.productId, parsed.data))
  .for('update');

// Check whether any inventory still has stock.
const hasStock = inventory.some(
  (item) => item.stockQuantity > 0,
);

if (hasStock) {
  return {
    deleted: false,
    message: 'Cannot delete this product because it still has available stock.',
    publicIds: [],
    missingIds: 0,
  };
}

      // Get Cloudinary IDs before deleting the product.
      const images = await tx
        .select({
          publicId: productImages.publicId,
        })
        .from(productImages)
        .where(eq(productImages.productId, parsed.data));

      // Delete the product.
      const [deletedProduct] = await tx
        .delete(products)
        .where(eq(products.id, parsed.data))
        .returning({
          id: products.id,
        });

      return {
        deleted: Boolean(deletedProduct),
        publicIds: images
          .map((image) => image.publicId)
          .filter((id): id is string => id !== null),
        missingIds: images.filter((image) => image.publicId === null).length,
      };
    });

    

    if (!result.deleted) {
      return {
        success: false,
        message: result.message ?? 'Product not found.',
      };
    }

    // Delete associated Cloudinary assets after DB succeeds.
    const cleanup = await Promise.allSettled(
      result.publicIds.map(async (publicId) => {
        const response = await cloudinary.uploader.destroy(publicId, {
          invalidate: true,
        });

        if (response.result !== 'ok' && response.result !== 'not found') {
          throw new Error(`Could not delete Cloudinary asset: ${publicId}`);
        }
      }),
    );

    const failed = cleanup.filter((item) => {
      if (item.status === 'rejected') {
        console.error('Cloudinary cleanup failed:', item.reason);
        return true;
      }

      return false;
    }).length;

    revalidatePath('/admin/products');
    revalidatePath('/admin/inventory');

    if (failed > 0 || result.missingIds > 0) {
      return {
        success: true,
        message:
          'Product deleted, but some Cloudinary images may require manual cleanup.',
      };
    }

    return {
      success: true,
      message: 'Product deleted successfully.',
    };
  } catch (error) {
    console.error('DELETE PRODUCT ERROR:', error);

    return {
      success: false,
      message: 'Could not delete product.',
    };
  }
}
