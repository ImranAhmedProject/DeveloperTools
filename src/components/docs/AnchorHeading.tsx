import type { ReactNode } from 'react';
import { CopyLinkButton } from './CopyLinkButton';

/** A heading with a stable id and a small "copy link" button. */
export function AnchorHeading({ id, level = 2, children }: { id: string; level?: 2 | 3; children: ReactNode }) {
  const Tag = level === 2 ? 'h2' : 'h3';
  return (
    <Tag id={id} className="anchor">
      <span>{children}</span>
      <CopyLinkButton id={id} />
    </Tag>
  );
}
