'use client';
import { addToCart, toast } from '@/lib/cart';
import { useT } from '@/components/LangProvider';

/** "Add to Cart" on a product card (products without variations / add-ons). */
export default function AddToCartButton({ id, name }: { id: number; name: string }) {
  const { t } = useT();
  return (
    <button
      className="btn btn-primary btn-sm js-add"
      type="button"
      onClick={() => {
        addToCart(id, 0, 1);
        toast(t.detail.added(name), t.detail.viewCartLink);
      }}
    >
      {t.card.addToCart}
    </button>
  );
}
