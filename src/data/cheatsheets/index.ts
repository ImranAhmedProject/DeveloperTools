import html from '@/content/cheatsheets/html';
import css from '@/content/cheatsheets/css';
import javascript from '@/content/cheatsheets/javascript';
import typescript from '@/content/cheatsheets/typescript';
import react from '@/content/cheatsheets/react';
import nextjs from '@/content/cheatsheets/nextjs';
import nodejs from '@/content/cheatsheets/nodejs';
import php from '@/content/cheatsheets/php';
import python from '@/content/cheatsheets/python';
import sql from '@/content/cheatsheets/sql';
import git from '@/content/cheatsheets/git';
import linux from '@/content/cheatsheets/linux';
import docker from '@/content/cheatsheets/docker';
import regex from '@/content/cheatsheets/regex';
import httpStatusCodes from '@/content/cheatsheets/http-status-codes';
import cssFlexbox from '@/content/cheatsheets/css-flexbox';
import cssGrid from '@/content/cheatsheets/css-grid';
import jsArrayMethods from '@/content/cheatsheets/js-array-methods';
import jsStringMethods from '@/content/cheatsheets/js-string-methods';
import htmlEntities from '@/content/cheatsheets/html-entities';
import { CHEATSHEET_MANIFEST } from './manifest';
import type { Cheatsheet, CheatsheetContent } from './types';

export { CHEATSHEET_MANIFEST } from './manifest';
export type { Cheatsheet, CheatsheetContent, CheatItem, CheatSection, CheatsheetMeta } from './types';

const CONTENT: CheatsheetContent[] = [
  html,
  css,
  javascript,
  typescript,
  react,
  nextjs,
  nodejs,
  php,
  python,
  sql,
  git,
  linux,
  docker,
  regex,
  httpStatusCodes,
  cssFlexbox,
  cssGrid,
  jsArrayMethods,
  jsStringMethods,
  htmlEntities,
];

const byslug = new Map(CONTENT.map((c) => [c.slug, c]));

/** Cheatsheets that have both a manifest entry and a body with at least one section, in manifest order. */
export const ALL_CHEATSHEETS: readonly Cheatsheet[] = CHEATSHEET_MANIFEST.flatMap((meta) => {
  const body = byslug.get(meta.slug);
  return body && body.sections.length > 0 ? [{ ...meta, sections: body.sections, official: body.official, related: body.related, reviewed: body.reviewed }] : [];
});

export const getCheatsheet = (slug: string): Cheatsheet | undefined => ALL_CHEATSHEETS.find((c) => c.slug === slug);
