import { DM_Sans, Fraunces } from 'next/font/google';

/** Headings + logo: warm, soft serif that suits a homemade dessert brand. */
export const headingFont = Fraunces({
  subsets: ['latin'],
  variable: '--ff-head',
  display: 'swap',
});

/** Body text, buttons, forms: clean and very readable. */
export const bodyFont = DM_Sans({
  subsets: ['latin'],
  variable: '--ff-body',
  display: 'swap',
});

/** Put on <html> so both CSS variables are available everywhere. */
export const fontVariables = `${headingFont.variable} ${bodyFont.variable}`;
