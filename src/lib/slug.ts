/** 'Hello, World & Co.' → 'hello-world-co' (ASCII slug for heading anchors). */
export function slugify(text: string): string {
  return (
    text
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9ঀ-৿]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}
