/** A finding reported by a web-file checker (robots.txt, sitemap, …). Messages are written in English. */
export type ProblemLevel = 'error' | 'warning' | 'info';

export interface Problem {
  level: ProblemLevel;
  message: string;
  /** 1-based line of the input the finding refers to, when there is one. */
  line?: number;
}

export function hasErrors(problems: readonly Problem[]): boolean {
  return problems.some((p) => p.level === 'error');
}

/** Shortens a value for use inside a message. */
export function clip(value: string, max = 60): string {
  const flat = value.replace(/\s+/g, ' ');
  return flat.length <= max ? flat : `${flat.slice(0, max - 1)}…`;
}
