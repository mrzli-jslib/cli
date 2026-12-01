# Library

A `@mrzli-jslib/*` library. Its name is in `package.json`. `README.md` says
what it does and documents its API.

## Setup

In a fresh clone or Git worktree, run `bun run setup` instead of
`bun install`. It links `.links/mrzli-jslib` to the folder that holds the
libraries, and then runs `bun install`, which cannot resolve the links to
other libraries without it. It passes its options on to `bun install`, as in
`bun run setup --frozen-lockfile`.

## Rules

- Read `docs/conventions/shared/` and `docs/conventions/library.md` before
  changing code, tests or docs.
- This file, `scripts/setup.ts` and `docs/conventions/shared/` are copied
  from the meta repository and are not edited here. This library's own rules
  go in `docs/conventions/library.md`. A library rule may override a shared
  one, with the reason stated.
- `src/index.ts` is the public API. A change to its exports updates the
  README in the same change.
- The library is self-contained. Nothing in it depends on the meta repository.
  It uses another `@mrzli-jslib/*` library only as a dependency, linked as
  `"@mrzli-jslib/<name>": "link:.links/mrzli-jslib/<name>"`.
- Bun is the package manager and runner, unless
  `docs/conventions/library.md` names an exception.
- Ask before changing `bunfig.toml`. It sets how dependencies are installed:
  exact versions and a minimum release age.
- Work in progress goes in `.scratch/`. Transient files go in
  `.scratch/temp/`, which Git ignores. Potential work goes in
  `.scratch/backlog.md`.

## Checks

- `bun run verify` for every change.
- `git diff --check` for every change.
- `bun run coverage` prints a per-file coverage table on demand. It has no
  thresholds and is not part of `verify`.
- `bun run test:bench` runs the benchmarks, in a library that has them.
