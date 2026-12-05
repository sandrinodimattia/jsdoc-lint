# Security policy

## Supported versions

Security fixes go into the latest published version of `jsdoc-lint`. Upgrade to the newest release before reporting an issue that may already be fixed.

## Reporting a vulnerability

Do not open a public issue for a suspected vulnerability. Use [GitHub private vulnerability reporting](https://github.com/sandrinodm/jsdoc-lint/security/advisories/new) to share the details with the maintainer.

Include the affected version, your Node.js version, reproduction steps and the expected impact. Do not include private source code; reduce the problem to a small made-up file.

## Scope

`jsdoc-lint` reads the files of the workspace it runs in and parses them with the TypeScript API; it does not execute them. Most useful are reports where running it on untrusted code or an untrusted `jsdoc.json` executes code, reads or writes files outside the scanned roots, or hangs or takes super-linear time (for example through an `excludeFiles` pattern). A `jsdoc.json` you write yourself running a slow regular expression you wrote is not a vulnerability.
