import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

/**
 * How long `npm install` of the tarball may take: it downloads every dependency on a cold cache.
 */
const INSTALL_TIMEOUT_MS = 300_000;

/**
 * How long one type-check or script run in the consumer may take.
 */
const COMMAND_TIMEOUT_MS = 120_000;

/**
 * TypeScript sources other than declarations, which must not ship: consumers load the built modules
 * from `node_modules`, where Node does not strip types.
 */
const TYPESCRIPT_SOURCE_PATTERN = /(?<!\.d)\.(ts|tsx)$/;

/**
 * The first line of the built CLI, without which the installed bin does not run under Node.
 */
const SHEBANG = '#!/usr/bin/env node';

/**
 * The repository the tarball was packed from.
 */
const root = resolve(import.meta.dirname, '..');

/**
 * The tarball supplied by CI or a local `pnpm pack` command.
 */
const tarball = process.argv[2];
assert.ok(tarball, 'Usage: pnpm test:package /absolute/path/to/jsdoc-lint.tgz');

/**
 * The manifest of the checkout, which the packed tarball must match.
 */
const sourceManifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

/**
 * Reads the version of a dependency installed in this checkout, so the consumer runs the same
 * versions CI tested against.
 */
const installedVersion = (name) =>
  JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8')).version;

/**
 * An isolated consumer project outside the checkout and its development dependencies, removed when
 * the script exits.
 */
const consumer = mkdtempSync(join(tmpdir(), 'jsdoc-lint-package-'));
process.on('exit', () => rmSync(consumer, { recursive: true, force: true }));

writeFileSync(
  join(consumer, 'package.json'),
  JSON.stringify({ name: 'consumer', private: true, type: 'module' }, null, 2),
);

// Dependencies resolve outside the lockfile here, so install scripts stay off.
execFileSync(
  'npm',
  [
    'install',
    '--no-audit',
    '--no-fund',
    '--ignore-scripts',
    resolve(tarball),
    `typescript@${installedVersion('typescript')}`,
    `@types/node@${installedVersion('@types/node')}`,
  ],
  { cwd: consumer, stdio: 'inherit', timeout: INSTALL_TIMEOUT_MS },
);

/**
 * Where npm installed the package under test inside the consumer.
 */
const installed = join(consumer, 'node_modules', sourceManifest.name);

/**
 * The manifest npm installed from the tarball.
 */
const manifest = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'));
assert.equal(manifest.version, sourceManifest.version);

for (const section of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
  for (const version of Object.values(manifest[section] ?? {})) {
    assert.ok(
      !version.startsWith('catalog:') && !version.startsWith('workspace:'),
      'pnpm must resolve catalog and workspace versions before publishing',
    );
  }
}

/**
 * Every path inside the installed package.
 */
const shipped = readdirSync(installed, { recursive: true }).map(String);

/**
 * Shipped TypeScript sources, which must be empty.
 */
const sources = shipped.filter((name) => TYPESCRIPT_SOURCE_PATTERN.test(name));
assert.deepEqual(sources, [], 'The package must not ship TypeScript sources');
assert.ok(!shipped.some((name) => name.includes('.test.')), 'The package must not ship tests');

/**
 * The built module the `jsdoc-lint` bin points at.
 */
const binPath = join(installed, manifest.bin['jsdoc-lint']);
assert.ok(
  readFileSync(binPath, 'utf8').startsWith(`${SHEBANG}\n`),
  `${manifest.bin['jsdoc-lint']} must start with "${SHEBANG}"`,
);

/**
 * A workspace to lint: one package with a documented and an undocumented function.
 */
const workspace = join(consumer, 'workspace');

/**
 * The package inside the workspace.
 */
const demoPackage = join(workspace, 'packages/demo');
mkdirSync(join(demoPackage, 'src'), { recursive: true });
writeFileSync(join(demoPackage, 'package.json'), JSON.stringify({ name: 'demo' }));
writeFileSync(
  join(demoPackage, 'src/index.ts'),
  [
    '/**',
    ' * Adds two numbers.',
    ' */',
    'export function documented(left: number, right: number): number {',
    '  return left + right;',
    '}',
    '',
    'export function undocumented(): void {}',
    '',
  ].join('\n'),
);

// Both entry points must resolve, type-check and run from the built output.
writeFileSync(
  join(consumer, 'smoke.ts'),
  `import { formatReport, loadConfig, normalizeOptions, runCheck } from '${sourceManifest.name}';
import type { CheckResult } from '${sourceManifest.name}';
import { runCli } from '${sourceManifest.name}/cli';
import type { CliContext } from '${sourceManifest.name}/cli';

const cwd = ${JSON.stringify(workspace)};
const { config, configRoot } = loadConfig({ cwd });
const result: CheckResult = runCheck(normalizeOptions({ cwd, workspaceRoot: configRoot, config }));
const names = result.failures.map((failure) => failure.name);
if (names.join() !== 'undocumented') {
  throw new Error(\`Expected only undocumented to be reported, got: \${formatReport(result)}\`);
}

const errors: Array<string> = [];
const context: CliContext = { cwd, stdout: () => undefined, stderr: (value) => errors.push(value) };
const exitCode = await runCli([], context);
if (exitCode !== 1 || !errors.join('\\n').includes('undocumented')) {
  throw new Error(\`runCli exited with \${exitCode}: \${errors.join('\\n')}\`);
}
`,
);

/**
 * Process options shared by the consumer's type-check and run.
 */
const options = {
  /**
   * Run inside the consumer project, so the installed tarball resolves.
   */
  cwd: consumer,

  /**
   * Show compiler and runtime output in the CI log.
   */
  stdio: 'inherit',

  /**
   * Fail instead of hanging on a stuck process.
   */
  timeout: COMMAND_TIMEOUT_MS,
};

execFileSync(
  join(consumer, 'node_modules/.bin/tsc'),
  [
    '--ignoreConfig',
    '--noEmit',
    '--strict',
    '--exactOptionalPropertyTypes',
    '--skipLibCheck',
    '--target',
    'ES2025',
    '--module',
    'nodenext',
    '--moduleResolution',
    'nodenext',
    '--types',
    'node',
    'smoke.ts',
  ],
  options,
);

// Node strips the types of a file outside `node_modules`, so the fixture runs as written.
execFileSync(process.execPath, ['smoke.ts'], options);

/**
 * A run of the installed bin, which must start through its shebang, report the missing JSDoc and
 * exit with 1. Node goes first on the PATH so the shebang finds the Node that runs this script.
 */
const bin = spawnSync(join(consumer, 'node_modules/.bin/jsdoc-lint'), ['--json'], {
  cwd: workspace,
  encoding: 'utf8',
  env: { ...process.env, PATH: `${dirname(process.execPath)}:${process.env.PATH}` },
  timeout: COMMAND_TIMEOUT_MS,
});
assert.equal(bin.error, undefined, `The jsdoc-lint bin did not start: ${bin.error}`);
assert.equal(bin.status, 1, `The jsdoc-lint bin exited with ${bin.status}: ${bin.stderr}`);
assert.deepEqual(
  JSON.parse(bin.stdout).failures.map((failure) => [failure.name, failure.kind]),
  [['undocumented', 'FunctionDeclaration']],
);

console.log(`Package smoke test passed for ${manifest.name}@${manifest.version}.`);
