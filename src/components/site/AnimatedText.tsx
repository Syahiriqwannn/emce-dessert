import { Fragment, type CSSProperties } from 'react';

/**
 * Splits a heading into words that fade + rise in one after another on page load.
 * Pure CSS (see `.anim-words` in site.css): runs once, no JS, and is switched off
 * for people who prefer reduced motion.
 */
export default function AnimatedText({ text, delay = 0, step = 70 }: { text: string; delay?: number; step?: number }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span className="anim-words" style={{ '--wd': `${delay}ms`, '--ws': `${step}ms` } as CSSProperties}>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className="w" style={{ '--i': i } as CSSProperties}>{w}</span>
          {i < words.length - 1 ? ' ' : ''}
        </Fragment>
      ))}
    </span>
  );
}
