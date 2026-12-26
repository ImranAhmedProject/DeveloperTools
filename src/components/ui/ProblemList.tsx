import type { Problem, ProblemLevel } from '@/lib/web/problems';
import { Status } from './Status';

interface ProblemListProps {
  problems: readonly Problem[];
  /** Headings for each kind of finding. */
  titles: Record<ProblemLevel, string>;
  /** Text for a line reference, for example “Line 3”. */
  lineLabel: (line: number) => string;
}

/** Shows checker findings grouped by seriousness: errors first, then warnings, then notes. */
export function ProblemList({ problems, titles, lineLabel }: ProblemListProps) {
  const groups = (['error', 'warning', 'info'] as const)
    .map((level) => ({ level, items: problems.filter((p) => p.level === level) }))
    .filter((g) => g.items.length > 0);
  if (groups.length === 0) return null;
  return (
    <div className="stack">
      {groups.map(({ level, items }) => (
        <Status key={level} kind={level} title={titles[level]}>
          <ul className="problems">
            {items.map((p, i) => (
              <li key={`${p.line ?? 'x'}-${i}`}>
                {p.line !== undefined ? <strong>{lineLabel(p.line)}: </strong> : null}
                {p.message}
              </li>
            ))}
          </ul>
        </Status>
      ))}
    </div>
  );
}
