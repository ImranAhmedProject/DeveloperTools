import { notFound } from 'next/navigation';

/** Any address that matches no page: render the localized 404 (not-found.tsx). */
export default function CatchAll(): never {
  notFound();
}
