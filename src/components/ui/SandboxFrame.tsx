'use client';

import { cx } from '@/lib/cx';

interface Props {
  /** A complete HTML document made by previewDocument(). Scripts never run in this frame. */
  html: string;
  /** Names the frame for screen readers. */
  title: string;
  height?: number;
  className?: string;
}

/**
 * A preview that cannot touch the rest of the page. `sandbox=""` turns on every restriction: no scripts, no forms, no pop-ups, no
 * access to this site's storage or cookies (the frame has its own empty origin), and links inside it cannot navigate anything.
 * The document it shows also carries its own Content-Security-Policy (see lib/gen/preview-document.ts).
 */
export function SandboxFrame({ html, title, height = 320, className }: Props) {
  return <iframe className={cx('sandbox-frame', className)} title={title} sandbox="" srcDoc={html} referrerPolicy="no-referrer" style={{ height }} />;
}
