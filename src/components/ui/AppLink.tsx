'use client';
import Link from 'next/link';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { useI18n } from '@/i18n/LocaleProvider';

interface AppLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  /** Internal path WITHOUT locale prefix ('/tools/json-formatter'), a hash ('#x'), or an absolute URL. */
  href: string;
  prefetch?: boolean;
  children?: ReactNode;
}

const isExternal = (h: string): boolean => /^(https?:)?\/\//i.test(h) || h.startsWith('mailto:') || h.startsWith('tel:');

/** Internal links are prefixed with the active language automatically; external links open in a new tab with safe attributes. */
export function AppLink({ href, children, prefetch, ...rest }: AppLinkProps) {
  const { href: localize } = useI18n();
  if (isExternal(href)) {
    const mail = href.startsWith('mailto:') || href.startsWith('tel:');
    return (
      <a href={href} {...(mail ? {} : { target: '_blank', rel: 'noopener noreferrer' })} {...rest}>
        {children}
      </a>
    );
  }
  if (href.startsWith('#')) return <a href={href} {...rest}>{children}</a>;
  return (
    <Link href={localize(href)} prefetch={prefetch} {...rest}>
      {children}
    </Link>
  );
}
