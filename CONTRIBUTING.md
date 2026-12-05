# Contributing

Thanks for helping improve `jsdoc-lint`.

## Setup

Use Node.js 24.11+ or 26+ and the pnpm version declared in `package.json` (`devEngines`).

```bash
pnpm install
pnpm check
pnpm test
```

`pnpm check` formats, lints and type-checks with `vp check`. The lint preset is [`@yieldkit/oxlint-config`](https://github.com/yieldkit/oxlint-config).

## Layout

- `src/index.ts`: the library entry point (`jsdoc-lint`). Anything not exported from `src/check/index.ts` is internal.
- `src/cli/`: the `jsdoc-lint` bin and the `jsdoc-lint/cli` entry point.
- `src/check/`: config loading, file discovery, parsing with the TypeScript API and the declaration checks.
- `src/<folder>/<module>.ts`: one concern per file, with `<module>.test.ts` next to it.

## Changing what gets reported

Every change to which declarations are reported, or how, needs a test that fails without it. Coverage stays at 100%: run `pnpm test:coverage`, which fails below that threshold. Update the checker list in `README.md` when a new kind of declaration is checked.

## Before opening a pull request

```bash
pnpm check
pnpm test:coverage
pnpm pack --out /tmp/jsdoc-lint.tgz
pnpm test:package /tmp/jsdoc-lint.tgz
```

`test:package` installs the packed tarball into a temporary project, type-checks a consumer against both entry points, and runs the installed `jsdoc-lint` bin on a small workspace to check it reports a missing JSDoc comment and exits with 1.

## Commits and releases

Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`).

To release, bump `version` in `package.json` on `main`, wait for CI to pass, then publish a GitHub release tagged `v<version>`. The publish workflow checks the tag matches `package.json` and CI passed for that commit, then publishes to npm with trusted publishing and provenance.
