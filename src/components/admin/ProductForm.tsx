'use client';
import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
import { saveProductAction, type ProductFormState, type ProductFormValues } from '@/app/(admin)/admin/actions';
import { productImage } from '@/lib/format';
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
    <form action={action} className="form-grid">
      {productId !== null && <input type="hidden" name="id" value={productId} />}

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
    </form>
  );
}
