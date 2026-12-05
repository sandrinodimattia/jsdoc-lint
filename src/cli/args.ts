import type { ParsedArgs } from './types.ts';

/**
 * Parses CLI flags and positional targets.
 *
 * @param argv CLI argument list.
 * @returns Parsed arguments.
 */
export function parseArgs(argv: Array<string>): ParsedArgs {
  const parsedArgs: ParsedArgs = {
    excludePaths: [],
    excludeFiles: [],
    includeExtensions: [],
    roots: [],
    targets: [],
    json: false,
    help: false,
  };

  const args = argv.values();
  for (const value of args) {
    if (value === '--') {
      parsedArgs.targets.push(...args);
      break;
    }

    if (value === '--help' || value === '-h') {
      parsedArgs.help = true;
      continue;
    }

    if (value === '--json') {
      parsedArgs.json = true;
      continue;
    }

    if (value === '--require-drizzle-jsdoc') {
      parsedArgs.requireDrizzleJsDoc = true;
      continue;
    }

    if (value === '--require-zod-jsdoc') {
      parsedArgs.requireZodJsDoc = true;
      continue;
    }

    if (value === '--config') {
      parsedArgs.configPath = readFlagValue(args, value);
      continue;
    }

    if (value === '--exclude-path') {
      parsedArgs.excludePaths.push(readFlagValue(args, value));
      continue;
    }

    if (value === '--exclude-file') {
      parsedArgs.excludeFiles.push(readFlagValue(args, value));
      continue;
    }

    if (value === '--include-ext') {
      parsedArgs.includeExtensions.push(readFlagValue(args, value));
      continue;
    }

    if (value === '--root') {
      parsedArgs.roots.push(readFlagValue(args, value));
      continue;
    }

    if (value.startsWith('--')) {
      throw new Error(`Unknown option: ${value}`);
    }

    parsedArgs.targets.push(value);
  }

  return parsedArgs;
}

/**
 * Returns CLI help text.
 *
 * @returns Usage instructions.
 */
export function getHelpText(): string {
  return [
    'Usage: jsdoc-lint [targets...] [options]',
    '',
    'Options:',
    '  --config <path>         Load config from a specific JSON file.',
    '  --root <path>           Add a root to scan when no positional targets are provided.',
    '  --exclude-path <path>   Exclude a path segment or relative path prefix.',
    '  --exclude-file <regex>  Exclude filenames or relative paths matching a regex.',
    '  --include-ext <ext>     Restrict scanned file extensions.',
    '  --require-drizzle-jsdoc Require JSDoc on direct Drizzle table members.',
    '  --require-zod-jsdoc     Require JSDoc on direct Zod object members.',
    '  --json                  Emit machine-readable JSON.',
    '  -h, --help              Show help.',
  ].join('\n');
}

/**
 * Reads and consumes the value that follows a flag.
 *
 * @param args Remaining CLI arguments, positioned after the flag.
 * @param flagName Flag name.
 * @returns Flag value.
 * @throws When the flag is the last argument or is followed by another flag.
 */
function readFlagValue(args: ArrayIterator<string>, flagName: string): string {
  const { value: nextValue } = args.next();
  if (!nextValue || nextValue.startsWith('--')) {
    throw new Error(`Missing value for ${flagName}`);
  }

  return nextValue;
}
