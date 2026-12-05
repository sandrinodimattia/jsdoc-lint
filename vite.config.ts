import oxlintConfig, { fmtConfig } from '@yieldkit/oxlint-config';
import { defineConfig } from 'vite-plus';

/**
 * Paths neither the formatter nor the linter touches: build output, packed tarballs and coverage.
 */
const ignoredPatterns = ['coverage/**', '*.tgz', 'pnpm-lock.yaml'];

/**
 * The built module behind the `jsdoc-lint` bin, relative to `dist/`.
 */
const CLI_CHUNK = 'cli/index.js';

/**
 * The first line the bin needs: npm links it as an executable, so without the shebang the shell
 * runs it as a shell script.
 */
const SHEBANG = '#!/usr/bin/env node';

export default defineConfig({
  pack: {
    entry: ['src/index.ts', 'src/cli/index.ts'],
    platform: 'node',
    format: ['esm'],
    dts: true,
    unbundle: true,
    fixedExtension: false,
    hooks: {
      'build:done': ({ chunks }) => {
        const cli = chunks.find((chunk) => chunk.fileName === CLI_CHUNK);
        if (cli?.type !== 'chunk' || !cli.code.startsWith(`${SHEBANG}\n`)) {
          throw new Error(`dist/${CLI_CHUNK} must start with "${SHEBANG}" to run as the bin`);
        }
      },
    },
  },
  staged: {
    '*': 'vp check --fix',
  },
  fmt: {
    ...fmtConfig,
    ignorePatterns: [...fmtConfig.ignorePatterns, ...ignoredPatterns],
  },
  lint: {
    ...oxlintConfig,
    ignorePatterns: [...oxlintConfig.ignorePatterns, ...ignoredPatterns],
    overrides: [
      ...oxlintConfig.overrides,
      {
        files: ['src/index.ts', 'src/check/index.ts', 'src/cli/index.ts'],
        rules: {
          'oxc/no-barrel-file': 'off',
        },
      },
      {
        // The CLI writes its report and help text to standard output; that is its job, not a
        // leftover debug log.
        files: ['src/cli/run.ts'],
        rules: {
          'no-console': 'off',
        },
      },
      {
        // This package does not use Effect, so it has no Schema to decode with. `readJsonFile` is
        // the one place it parses JSON (`jsdoc.json` and `package.json`), and it returns `unknown`
        // so callers check the shape before reading a value.
        files: ['src/check/json.ts'],
        rules: {
          'slop/no-raw-json-parse': 'off',
        },
      },
      {
        // `config` is the parsed contents of a user's `jsdoc.json`, which may hold any keys:
        // `normalizeOptions` reads the keys it knows and ignores values of the wrong type.
        files: ['src/check/config.ts', 'src/check/json.ts', 'src/check/types.ts'],
        rules: {
          'quality/no-unsafe-dictionary-type': 'off',
        },
      },
      {
        // Tests read back the JSON report the package prints to compare it with the result.
        files: ['src/**/*.test.ts'],
        rules: {
          'slop/no-raw-json-parse': 'off',
        },
      },
      {
        files: ['scripts/**/*.mjs'],
        rules: {
          'no-console': 'off',
          // Plain Node scripts: JSON comes from files this repository controls.
          'slop/no-raw-json-parse': 'off',
        },
      },
    ],
  },
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/types.ts'],
      reporter: ['text', 'lcov'],
      thresholds: {
        branches: 100,
        functions: 100,
        lines: 100,
        statements: 100,
      },
    },
  },
  run: {
    cache: { scripts: false, tasks: true },
  },
});
