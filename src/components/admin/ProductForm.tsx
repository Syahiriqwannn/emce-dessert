'use client';
import Link from 'next/link';
import { useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { saveProductAction, type ProductFormState, type ProductFormValues } from '@/app/(admin)/admin/actions';
import { money, priceLabel, productImage, strimwidth } from '@/lib/format';
import type { PriceType } from '@/lib/types';
import GalleryEditor from './GalleryEditor';
import { compressImage } from '@/lib/compress-image';

interface Props {
  categories: { id: number; category_name: string }[];
  initial: ProductFormValues;
  productId: number | null; // null = add
}

/** Price boxes: digits + one dot only. */
const cleanPriceInput = (v: string) => {
  v = v.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const i = v.indexOf('.');
  return i === -1 ? v : v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '');
};
const priceInputProps = {
  type: 'text',
  inputMode: 'decimal' as const,
  autoComplete: 'off',
  className: 'price-input',
  onInput: (e: React.FormEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    const c = cleanPriceInput(el.value);
    if (c !== el.value) el.value = c;
  },
  // tap/click selects the whole value so you can type over it
  onFocus: (e: React.FocusEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    setTimeout(() => el.select(), 0);
  },
};

/** What the live preview shows (read from the form as you type). */
interface Snap {
  name: string;
  category: string;
  description: string;
  price: string;
  priceType: PriceType;
  active: boolean;
  featured: boolean;
  variations: { name: string; price: number }[];
  addons: { name: string; price: number }[];
}

const pairs = (fd: FormData, n: string, p: string) => {
  const names = fd.getAll(n).map(String);
  const prices = fd.getAll(p).map(String);
  return names
    .map((name, i) => ({ name: name.trim(), raw: (prices[i] ?? '').trim(), price: Number(prices[i]) }))
    .filter((r) => r.name !== '' && r.raw !== '' && Number.isFinite(r.price))
    .map(({ name, price }) => ({ name, price }));
};

let rowSeq = 0;
const newRow = (variation_name = '', variation_price = '') => ({ key: ++rowSeq, variation_name, variation_price });

/** Shared product form (add + edit). */
export default function ProductForm({ categories, initial, productId }: Props) {
  const [state, formAction, pending] = useActionState<ProductFormState, FormData>(saveProductAction, { errors: [], seq: 0 });
  const isEdit = productId !== null;

  return (
    <>
      {state.errors.length > 0 && (
        <div className="alert alert-error">
          <strong>Please fix the following:</strong>
          <ul>{state.errors.map((er) => <li key={er}>{er}</li>)}</ul>
        </div>
      )}
      {/* key: re-mount with the submitted values after a failed save */}
      <ProductFields
        key={state.seq}
        action={formAction}
        pending={pending}
        categories={categories}
        d={state.values ?? initial}
        productId={productId}
        isEdit={isEdit}
      />
    </>
  );
}

function ProductFields({
  action, pending, categories, d, productId, isEdit,
}: {
  action: (fd: FormData) => void;
  pending: boolean;
  categories: Props['categories'];
  d: ProductFormValues;
  productId: number | null;
  isEdit: boolean;
}) {
  const [rows, setRows] = useState(() =>
    d.variations.length ? d.variations.map((v) => newRow(v.variation_name, String(v.variation_price))) : [newRow()],
  );
  const [addonRows, setAddonRows] = useState(() =>
    d.addons.map((a) => newRow(a.addon_name, String(a.addon_price))),
  );
  const [preview, setPreview] = useState(productImage(d.image));

  // ---- live preview ----
  const formRef = useRef<HTMLFormElement>(null);
  const catName = (id: string) => categories.find((c) => String(c.id) === id)?.category_name ?? 'Category';
  const [snap, setSnap] = useState<Snap>(() => ({
    name: d.product_name,
    category: catName(d.category_id),
    description: d.description,
    price: d.price,
    priceType: d.price_type,
    active: d.is_active,
    featured: d.is_featured,
    variations: d.variations.map((v) => ({ name: v.variation_name, price: Number(v.variation_price) })),
    addons: d.addons.map((a) => ({ name: a.addon_name, price: Number(a.addon_price) })),
  }));
  const readForm = useCallback(() => {
    const f = formRef.current;
    if (!f) return;
    const fd = new FormData(f);
    const g = (k: string) => String(fd.get(k) ?? '');
    setSnap({
      name: g('product_name').trim(),
      category: catName(g('category_id')),
      description: g('description').trim(),
      price: g('price'),
      priceType: (g('price_type') || 'fixed') as PriceType,
      active: g('is_active') !== '0',
      featured: g('is_featured') === '1',
      variations: pairs(fd, 'var_name', 'var_price'),
      addons: pairs(fd, 'addon_name', 'addon_price'),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories]);
  // removing a row doesn't fire an input event
  useEffect(() => { readForm(); }, [rows, addonRows, readForm]);

  useEffect(() => () => {
    if (preview.startsWith('blob:')) URL.revokeObjectURL(preview);
  }, [preview]);

  // Shrink the photo in the browser, then show a live preview before saving
  const [compressing, setCompressing] = useState(false);
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const original = input.files?.[0];
    if (!original) return;
    setCompressing(true);
    const f = await compressImage(original);
    setCompressing(false);
    if (f.size > 3 * 1024 * 1024) {
      alert('Image is still larger than 3 MB after compressing. Please choose a smaller photo.');
      input.value = '';
      return;
    }
    if (f !== original) {
      // Replace the selected file with the smaller one
      const dt = new DataTransfer();
      dt.items.add(f);
      input.files = dt.files;
    }
    setPreview(URL.createObjectURL(f));
  };

  return (
    <form action={action} className="form-grid pf-layout" ref={formRef} onInput={readForm} onChange={readForm}>
      {productId !== null && <input type="hidden" name="id" value={productId} />}

      {/* Left: every form section. Right: the live preview, sticky for the whole form height. */}
      <div className="pf-main">
      <div className="card">
        <h2>Product Details</h2>
        <label>Product Name *<input type="text" name="product_name" maxLength={150} required defaultValue={d.product_name} /></label>
        <label>Category *
          <select name="category_id" required defaultValue={d.category_id}>
            <option value="">Select category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.category_name}</option>)}
          </select>
        </label>
        <label>Description<textarea name="description" rows={5} defaultValue={d.description} /></label>

        <div className="row-3">
          <label>Price (RM)
            <input {...priceInputProps} name="price" defaultValue={d.price} placeholder="e.g. 55 or 55.50 (empty = price on request)" />
          </label>
          <label>Price Type
            <select name="price_type" defaultValue={d.price_type}>
              <option value="fixed">Fixed Price</option>
              <option value="range">Price Range</option>
              <option value="starting_from">Starting From</option>
            </select>
          </label>
          <label>Availability
            <select name="is_active" defaultValue={d.is_active ? '1' : '0'}>
              <option value="1">Available (shown on website)</option>
              <option value="0">Sold out (shown as &quot;Sold Out&quot;)</option>
            </select>
          </label>
        </div>
        <label>Featured Product (show on homepage)
          <select name="is_featured" defaultValue={d.is_featured ? '1' : '0'}>
            <option value="0">No</option>
            <option value="1">Yes</option>
          </select>
        </label>
      </div>

      <div className="card">
        <h2>Product Image</h2>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img id="imgPreview" className="preview" src={preview} alt="Preview" />
        <label>Upload image (JPG, PNG, WEBP · big phone photos are shrunk automatically)
          <input
            type="file"
            name="image"
            id="imageInput"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={onFile}
          />
        </label>
        {compressing && <p className="hint">Compressing photo…</p>}
        {isEdit && d.image && (
          <label className="check"><input type="checkbox" name="remove_image" value="1" /> Remove current image (use placeholder)</label>
        )}
        <p className="hint">Uploading a new image replaces the old one.</p>
      </div>

      <GalleryEditor saved={d.gallery} initialAdded={d.galleryAdd} initialRemoved={d.galleryRemove} />

      <div className="card full">
        <div className="card-head">
          <h2>Variations (sizes / flavours)</h2>
          <button className="btn btn-soft btn-sm" type="button" id="addVar" onClick={() => setRows((r) => [...r, newRow()])}>
            + Add variation
          </button>
        </div>
        <p className="hint">Example: &quot;Mini Plain&quot; = 5, &quot;5-inch Nutella&quot; = 40. Empty rows are ignored.</p>
        <div id="varRows">
          {rows.map((r) => (
            <div className="var-row" key={r.key}>
              <input type="text" name="var_name" placeholder="Variation name" maxLength={150} defaultValue={r.variation_name} />
              <input {...priceInputProps} name="var_price" placeholder="Price (RM)" defaultValue={r.variation_price} />
              <button
                type="button"
                className="btn btn-danger btn-sm rm-var"
                onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="card full">
        <div className="card-head">
          <h2>Add-ons (optional extras)</h2>
          <button className="btn btn-soft btn-sm" type="button" onClick={() => setAddonRows((r) => [...r, newRow()])}>
            + Add add-on
          </button>
        </div>
        <p className="hint">
          Customers can tick these on the product page. Example: &quot;Fondant wording&quot; = 3, &quot;Ferrero Rocher&quot; = 15.
          Leave empty if this product has no add-ons.
        </p>
        <div>
          {addonRows.map((r) => (
            <div className="var-row" key={r.key}>
              <input type="text" name="addon_name" placeholder="Add-on name" maxLength={150} defaultValue={r.variation_name} />
              <input {...priceInputProps} name="addon_price" placeholder="Extra price (RM)" defaultValue={r.variation_price} />
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setAddonRows((all) => all.filter((x) => x.key !== r.key))}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="form-actions full">
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Product'}
        </button>
        <Link className="btn btn-outline" href="/admin/products">Cancel</Link>
      </div>
      </div>

      <LivePreview snap={snap} image={preview} />
    </form>
  );
}

/** Live card + detail preview, styled like the public product card. */
function LivePreview({ snap, image }: { snap: Snap; image: string }) {
  const price = snap.price.trim() === '' ? null : Number(snap.price);
  const label = priceLabel({
    price: price !== null && Number.isFinite(price) ? price : null,
    price_type: snap.priceType,
    variations: snap.variations.map((v, i) => ({ id: i, variation_name: v.name, variation_price: v.price })) as never,
  });
  return (
    <aside className="card pp-wrap" aria-label="Live preview">
      <div className="card-head">
        <h2>Live Preview</h2>
        <span className="pp-tag">Updates as you type</span>
      </div>
      <article className={`pp-card${snap.active ? '' : ' is-na'}`}>
        <div className="pp-img">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" />
          {!snap.active && <span className="pp-badge">Sold Out</span>}
          {snap.featured && <span className="pp-star">★ Featured</span>}
        </div>
        <div className="pp-body">
          <span className="pp-pill">{snap.category}</span>
          <h3>{snap.name || 'Product name'}</h3>
          <p className="pp-desc">{strimwidth(snap.description, 95) || 'Short description shows here.'}</p>
          <div className="pp-price">{label}</div>
        </div>
      </article>
      {(snap.variations.length > 0 || snap.addons.length > 0) && (
        <div className="pp-detail">
          {snap.variations.length > 0 && (
            <>
              <h4>Sizes &amp; variations</h4>
              <ul>{snap.variations.map((v, i) => <li key={i}><span>{v.name}</span><b>{money(v.price)}</b></li>)}</ul>
            </>
          )}
          {snap.addons.length > 0 && (
            <>
              <h4>Add-ons</h4>
              <ul>{snap.addons.map((a, i) => <li key={i}><span>{a.name}</span><b>+{money(a.price)}</b></li>)}</ul>
            </>
          )}
        </div>
      )}
    </aside>
  );
}
