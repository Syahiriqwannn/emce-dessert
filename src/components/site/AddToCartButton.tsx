'use client';
import { addToCart, toast } from '@/lib/cart';

/** "Add to Cart" on a product card (products without variations). */
export default function AddToCartButton({ id, name }: { id: number; name: string }) {
  return (
    <button
      className="btn btn-primary btn-sm js-add"
      type="button"
      onClick={() => {
        addToCart(id, 0, 1);
        toast(`✓ ${name} added`, true);
      }}
    >
      Add to Cart
    </button>
  );
}
