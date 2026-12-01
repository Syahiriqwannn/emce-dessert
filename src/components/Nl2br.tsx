import { Fragment } from 'react';

/** Same as PHP nl2br(e($text)): escaped text with line breaks kept. */
export default function Nl2br({ text }: { text: string | null | undefined }) {
  const lines = (text ?? '').split(/\r\n|\r|\n/);
  return (
    <>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {line}
        </Fragment>
      ))}
    </>
  );
}
