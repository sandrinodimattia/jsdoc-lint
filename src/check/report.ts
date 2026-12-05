import type { CheckResult } from './types.ts';

/**
 * An array with at least one item, so its first item is always defined.
 */
type NonEmptyArray<T> = [T, ...Array<T>];

/**
 * Formats checker failures for terminal output.
 *
 * @param result Checker result.
 * @returns Human-readable report.
 */
export function formatReport(result: CheckResult): string {
  if (result.failures.length === 0) {
    return 'All checked declarations have multiline JSDoc.';
  }

  const packageGroups = groupBy(result.failures, (failure) => failure.packageName);
  const lines = [
    `Missing multiline JSDoc comments in ${result.failures.length} declaration${result.failures.length === 1 ? '' : 's'} across ${packageGroups.size} package${packageGroups.size === 1 ? '' : 's'}.`,
    '',
  ];

  for (const [packageName, packageFailures] of sortByKey(packageGroups)) {
    const [{ packageRelativeRoot }] = packageFailures;
    lines.push(`${packageName} (${packageRelativeRoot})`);

    const fileGroups = groupBy(packageFailures, (failure) => failure.relativeFilePath);
    for (const [filePath, failures] of sortByKey(fileGroups)) {
      lines.push(`  ${filePath}`);

      const fileFailures = failures.toSorted((left, right) => left.line - right.line);
      for (const failure of fileFailures) {
        const line = String(failure.line).padStart(4, ' ');
        const kind = failure.kind.padEnd(20, ' ');
        lines.push(`    ${line}  ${kind}  ${failure.name}`);
      }
    }

    lines.push('');
  }

  return lines.join('\n').trimEnd();
}

/**
 * Serializes checker results for machine-readable consumers.
 *
 * @param result Checker result.
 * @returns JSON report string.
 */
export function formatJsonReport(result: CheckResult): string {
  return JSON.stringify(result, null, 2);
}

/**
 * Groups items by a derived string key.
 *
 * @template T
 * @param items Items to group.
 * @param getKey Key selector.
 * @returns Grouped items.
 */
function groupBy<T>(items: Array<T>, getKey: (item: T) => string): Map<string, NonEmptyArray<T>> {
  const groups = new Map<string, NonEmptyArray<T>>();

  for (const item of items) {
    const key = getKey(item);
    const current = groups.get(key);
    if (current) {
      current.push(item);
      continue;
    }

    groups.set(key, [item]);
  }

  return groups;
}

/**
 * Returns a map's entries ordered by key.
 *
 * @template T
 * @param groups Groups to order.
 * @returns Key and group pairs, sorted by key.
 */
function sortByKey<T>(groups: Map<string, T>): Array<[string, T]> {
  return [...groups].toSorted(([left], [right]) => left.localeCompare(right));
}
