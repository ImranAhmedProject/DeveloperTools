import type { ToolLoaderMap } from '@/data/tools/types';

/** slug → lazy import for XML / YAML / CSV tools. Add one line per tool; the slug must exist in TOOL_SLUGS. */
export const loaders: ToolLoaderMap = {
  'xml-formatter': () => import('./XmlFormatter'),
  'xml-validator': () => import('./XmlValidator'),
  'yaml-formatter': () => import('./YamlFormatter'),
  'json-to-yaml': () => import('./JsonToYaml'),
  'yaml-to-json': () => import('./YamlToJson'),
  'csv-to-json': () => import('./CsvToJson'),
  'json-to-csv': () => import('./JsonToCsv')
};
