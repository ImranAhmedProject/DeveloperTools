import webDevelopmentRoadmap from '@/content/guides/web-development-roadmap';
import learnJavascriptEffectively from '@/content/guides/learn-javascript-effectively';
import buildAndPublishYourFirstWebsite from '@/content/guides/build-and-publish-your-first-website';
import gitAndGithubForBeginners from '@/content/guides/git-and-github-for-beginners';
import debuggingStepByStep from '@/content/guides/debugging-step-by-step';
import responsiveDesignStepByStep from '@/content/guides/responsive-design-step-by-step';
import accessibilityQuickStart from '@/content/guides/accessibility-quick-start';
import webSecurityChecklist from '@/content/guides/web-security-checklist';
import buildARestApi from '@/content/guides/build-a-rest-api';
import customDomainDnsAndSsl from '@/content/guides/custom-domain-dns-and-ssl';
import websitePerformanceChecklist from '@/content/guides/website-performance-checklist';
import technicalSeoBasics from '@/content/guides/technical-seo-basics';
import chooseAndDesignADatabase from '@/content/guides/choose-and-design-a-database';
import { GUIDE_MANIFEST } from './manifest';
import type { Guide, GuideContent } from './types';

export { GUIDE_MANIFEST, GUIDE_SLUGS } from './manifest';
export type { Guide, GuideContent, GuideMeta, GuideStep } from './types';

const CONTENT: GuideContent[] = [
  webDevelopmentRoadmap,
  learnJavascriptEffectively,
  buildAndPublishYourFirstWebsite,
  gitAndGithubForBeginners,
  debuggingStepByStep,
  responsiveDesignStepByStep,
  accessibilityQuickStart,
  webSecurityChecklist,
  buildARestApi,
  customDomainDnsAndSsl,
  websitePerformanceChecklist,
  technicalSeoBasics,
  chooseAndDesignADatabase,
];

const byslug = new Map(CONTENT.map((c) => [c.slug, c]));

/** Guides that have both a manifest entry and a body with at least one step, in manifest order. */
export const ALL_GUIDES: readonly Guide[] = GUIDE_MANIFEST.flatMap((meta) => {
  const body = byslug.get(meta.slug);
  return body && body.steps.length > 0 ? [{ ...meta, intro: body.intro, prerequisites: body.prerequisites, steps: body.steps, checklist: body.checklist, next: body.next, official: body.official, reviewed: body.reviewed }] : [];
});

export const getGuide = (slug: string): Guide | undefined => ALL_GUIDES.find((g) => g.slug === slug);
