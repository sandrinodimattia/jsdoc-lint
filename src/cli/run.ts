import process from 'node:process';

import type { CheckResult, NormalizedOptions, NormalizeOptionsInput } from '../check/index.ts';
import type { CliContext, ParsedArgs } from './types.ts';

import { errorMessage } from '../check/error-message.ts';
import {
  formatJsonReport,
  formatReport,
  loadConfig,
  normalizeOptions,
  runCheck,
} from '../check/index.ts';
import { getHelpText, parseArgs } from './args.ts';

/**
 * Exit code when no diagnostics are found.
 */
const EXIT_OK = 0;

/**
 * Exit code when lint diagnostics are found.
 */
const EXIT_DIAGNOSTICS = 1;

/**
 * Exit code for usage or runtime errors.
 */
const EXIT_ERROR = 2;

/**
 * Runs the JSDoc checker CLI.
 *
 * @param argv CLI argument list.
 * @param context Optional IO and process context.
 * @returns Exit code.
 */
export async function runCli(
  argv: Array<string> = process.argv.slice(2),
  context: CliContext = {},
): Promise<number> {
  const cwd = context.cwd ?? process.cwd();
  const stdout = context.stdout ?? ((value: string) => console.log(value));
  const stderr = context.stderr ?? ((value: string) => console.error(value));

  try {
    const parsedArgs = parseArgs(argv);
    if (parsedArgs.help) {
      stdout(getHelpText());
      return EXIT_OK;
    }

    const result = runCheck(resolveOptions(parsedArgs, cwd));
    if (parsedArgs.json) {
      stdout(formatJsonReport(result));
    } else if (result.failures.length === 0) {
      stdout(formatReport(result));
    } else {
      stderr(formatReport(result));
    }

    return exitCodeFor(result);
  } catch (error) {
    stderr(errorMessage(error));
    return EXIT_ERROR;
  }
}

/**
 * Loads the config and merges it with the CLI flags. A schema flag only ever turns its check on, so
 * leaving it out keeps the config value.
 *
 * @param parsedArgs Parsed CLI arguments.
 * @param cwd Working directory for config lookup and targets.
 * @returns Normalized checker options.
 */
function resolveOptions(parsedArgs: ParsedArgs, cwd: string): NormalizedOptions {
  const { config, configRoot } = loadConfig(
    parsedArgs.configPath ? { cwd, configPath: parsedArgs.configPath } : { cwd },
  );
  const input: NormalizeOptionsInput = {
    cwd,
    workspaceRoot: configRoot,
    config,
    roots: parsedArgs.roots,
    targets: parsedArgs.targets,
    excludePaths: parsedArgs.excludePaths,
    excludeFiles: parsedArgs.excludeFiles,
    includeExtensions: parsedArgs.includeExtensions,
  };
  if (parsedArgs.requireDrizzleJsDoc) {
    input.requireDrizzleJsDoc = true;
  }

  if (parsedArgs.requireZodJsDoc) {
    input.requireZodJsDoc = true;
  }

  return normalizeOptions(input);
}

/**
 * Returns the exit code for a finished check.
 *
 * @param result Checker result.
 * @returns 0 without diagnostics, 1 with diagnostics.
 */
function exitCodeFor(result: CheckResult): number {
  return result.failures.length === 0 ? EXIT_OK : EXIT_DIAGNOSTICS;
}
