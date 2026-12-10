export type Locale = 'en' | 'bn';

/** A user-visible string in both interface languages. Technical terms and code keep their original spelling. */
export type Bi<T = string> = { en: T; bn: T };

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

/** An external reference. `kind` says honestly what the source is — never present a community site as "official". */
export interface LinkRef {
  label: string;
  url: string;
  /** official = maintained by the technology's own project/vendor · spec = a standard or RFC · reference = respected community/vendor-neutral reference (e.g. MDN) */
  kind: 'official' | 'spec' | 'reference';
}
