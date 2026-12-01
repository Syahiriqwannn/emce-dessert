'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { productImage } from '@/lib/format';
import { IMAGE_BUCKET, MAX_UPLOAD_BYTES } from '@/lib/env';
import { compressImage } from '@/lib/compress-image';

const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_PHOTOS = 12;

function uniqueName(ext: string) {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}_${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
  return `emce_${stamp}_${rand}.${ext}`;
}

/**
 * Extra product photos. New photos upload straight to Supabase Storage from the
 * browser (so several big photos never hit Vercel's request size limit); the form
 * then only sends their names. Ticked photos are removed when the product is saved.
 */
export default function GalleryEditor({
  saved,
  initialAdded,
  initialRemoved,
}: {
  saved: { id: number; image: string }[];
  initialAdded: string[];
  initialRemoved: number[];
}) {
  const [added, setAdded] = useState<string[]>(initialAdded);
  const [removed, setRemoved] = useState<number[]>(initialRemoved);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState('');

  const total = saved.length - removed.length + added.length;

  const onFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    setError('');
    if (!files.length) return;
    if (total + files.length > MAX_PHOTOS) {
      setError(`Maximum ${MAX_PHOTOS} gallery photos per product.`);
      return;
    }
    const supabase = createClient();
    for (const original of files) {
      if (!TYPES[original.type]) { setError(`"${original.name}": only JPG, PNG and WEBP are allowed.`); continue; }
      setBusy((b) => b + 1);
      const f = await compressImage(original); // shrink big phone photos first
      const ext = TYPES[f.type];
      if (f.size > MAX_UPLOAD_BYTES) {
        setBusy((b) => b - 1);
        setError(`"${original.name}" is still larger than 3 MB after compressing.`);
        continue;
      }
      const name = uniqueName(ext);
      const { error: upErr } = await supabase.storage
        .from(IMAGE_BUCKET)
        .upload(name, f, { contentType: f.type, cacheControl: '31536000', upsert: false });
      setBusy((b) => b - 1);
      if (upErr) setError(`Could not upload "${f.name}" (${upErr.message}).`);
      else setAdded((a) => [...a, name]);
    }
  };

  /** Remove a photo that was uploaded in this session but not saved yet. */
  const discard = async (name: string) => {
    setAdded((a) => a.filter((x) => x !== name));
    await createClient().storage.from(IMAGE_BUCKET).remove([name]);
  };

  const toggleRemove = (id: number) =>
    setRemoved((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));

  return (
    <div className="card full">
      <div className="card-head">
        <h2>Gallery (extra photos)</h2>
        <label className="btn btn-soft btn-sm gallery-upload">
          + Add photos
          <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={onFiles} hidden />
        </label>
      </div>
      <p className="hint">
        Shown as thumbnails under the main image on the product page. JPG / PNG / WEBP (big phone photos are shrunk automatically), up to {MAX_PHOTOS} photos.
        Changes are saved when you press Save.
      </p>
      {error && <div className="alert alert-error">{error}</div>}
      {busy > 0 && <p className="hint">Uploading {busy} photo{busy > 1 ? 's' : ''}…</p>}

      <div className="gallery-grid">
        {saved.map((g) => {
          const isRemoved = removed.includes(g.id);
          return (
            <div key={g.id} className={`gallery-item${isRemoved ? ' removed' : ''}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={productImage(g.image)} alt="" />
              <button type="button" className="btn btn-danger btn-sm" onClick={() => toggleRemove(g.id)}>
                {isRemoved ? 'Undo' : 'Remove'}
              </button>
              {isRemoved && <input type="hidden" name="gallery_remove" value={g.id} />}
            </div>
          );
        })}
        {added.map((name) => (
          <div key={name} className="gallery-item new">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={productImage(name)} alt="" />
            <span className="badge on">New</span>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => discard(name)}>Remove</button>
            <input type="hidden" name="gallery_add" value={name} />
          </div>
        ))}
        {!saved.length && !added.length && <p className="muted">No extra photos yet.</p>}
      </div>
    </div>
  );
}
