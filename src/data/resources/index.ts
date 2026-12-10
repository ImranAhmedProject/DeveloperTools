import { RESOURCES } from '@/content/resources';
import type { Resource } from './types';

export { RESOURCE_CATEGORIES, getResourceCategory } from './categories';
export type { Resource, ResourceCategory, ResourceCategoryId } from './types';

export const ALL_RESOURCES: readonly Resource[] = RESOURCES;
export const resourcesInCategory = (id: string) => ALL_RESOURCES.filter((r) => r.category === id);
