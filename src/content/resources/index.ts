import { officialDocsResources } from './official-docs';
import { learningResources } from './learning';
import { apiDirectoriesResources } from './api-directories';
import { iconsResources } from './icons';
import { typographyResources } from './typography';
import { colorResources } from './color';
import { uiLibrariesResources } from './ui-libraries';
import { cssResources } from './css';
import { javascriptLibrariesResources } from './javascript-libraries';
import { testingResources } from './testing';
import { platformsResources } from './platforms';
import { cloudDeployResources } from './cloud-deploy';
import { gitResources } from './git';
import { openSourceResources } from './open-source';
import type { Resource } from '@/data/resources/types';

/** The curated resource directory. Every entry must point at the project's own website and must have been checked to load. */
export const RESOURCES: Resource[] = [
  ...officialDocsResources,
  ...learningResources,
  ...apiDirectoriesResources,
  ...iconsResources,
  ...typographyResources,
  ...colorResources,
  ...uiLibrariesResources,
  ...cssResources,
  ...javascriptLibrariesResources,
  ...testingResources,
  ...platformsResources,
  ...cloudDeployResources,
  ...gitResources,
  ...openSourceResources,
];
