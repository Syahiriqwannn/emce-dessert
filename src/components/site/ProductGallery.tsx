'use client';
import { useState } from 'react';

/** Main photo + clickable thumbnails (only shown when there is more than one photo). */
export default function ProductGallery({
  images,
  alt,
  soldOut,
  soldOutLabel,
}: {
  images: string[];
  alt: string;
  soldOut: boolean;
  soldOutLabel: string;
}) {
  const [current, setCurrent] = useState(0);
  const main = images[current] ?? images[0];

  return (
    <div className="gallery">
      <div className={`detail-img${soldOut ? ' is-unavailable' : ''}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={main} alt={alt} />
        {soldOut && <span className="na-badge">{soldOutLabel}</span>}
      </div>
      {images.length > 1 && (
        <div className="thumbs">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              className={`thumb-btn${i === current ? ' on' : ''}`}
              onClick={() => setCurrent(i)}
              aria-label={`${alt} ${i + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
