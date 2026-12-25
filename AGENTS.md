# Library

A `@mrzli-jslib/*` library. Its name is in `package.json`. `README.md` says
what it does and documents its API, or links to the pages under `docs/` that
do.

## Setup

In a fresh clone or Git worktree, set the library up with
`.meta/bin/dev libs setup <its folder>` instead of `bun install`, as in
`.meta/bin/dev libs setup <name>/.claude/worktrees/agent` from the folder that
holds the libraries. It makes `.links/mrzli-jslib` in the library a folder
with a link to each library that the library depends on, and then runs
`bun install`, which cannot resolve the links to other libraries without
them. `--frozen-lockfile` passes the same option on to
`bun install`.

## Rules

- Read `docs/conventions/` before changing code, tests or docs:
  - `shared/base/`: the general rules of every project.
  - `shared/typescript/`: the rules of all TypeScript code, which add to the
    general ones.
  - `shared/library/`: the rules of every `@mrzli-jslib/*` library, which add
    to both.
  - A folder named after the library's type, such as `react/`, when there is
    one: the rules of its type.
  - `library.md`: this library's own rules.
- The meta repository's template owns some files and `package.json` fields
  and copies them here, so they are changed there, not here. The `sync.json`
  of each of its layers lists them. The meta repository takes
  `shared/base/` and `shared/typescript/` from project-template, which owns
  them, so those are changed there. The owned files include this file,
  `docs/conventions/shared/`, the type's folder, the configuration files, such
  as `tsconfig.json`, `.oxlintrc.json`, `bunfig.toml` and, in a `react`
  library, the files in `.storybook/` and `test/component/setup.ts`, and the
  fields of `package.json` that every library of the type shares, such as its
  `scripts`, `devDependencies` and `exports`. This library's own rules go in
  `docs/conventions/library.md`. A type's rule or a library rule may override
  a shared one, with the reason stated.
- `template.json` records the library's type for the meta repository's tools
  and is not edited by hand.
- `src/index.ts` is the public API. A change to its exports updates the doc
  that documents each changed export, the README or a page under `docs/`
  that the README links to, in the same change.
- The library is self-contained. Nothing in it depends on the meta repository,
  except its setup, which is the one thing it relies on the meta repository
  for: the links to the libraries it depends on belong to the owner
  folder's layout, not to the library. It uses another `@mrzli-jslib/*`
  library only as a dependency, linked as
  `"@mrzli-jslib/<name>": "link:.links/mrzli-jslib/<name>"`.
- Bun is the package manager and runner, unless
  `docs/conventions/library.md` names an exception.
- `bunfig.toml` sets how dependencies are installed: exact versions and a
  minimum release age. Ask before changing it in the template.
- `.oxlintrc.json` holds no `options`, because an editor opened at a folder
  above the library refuses them in a nested configuration. So the `lint` and
  `lint:fix` scripts pass those settings as flags, and `.vscode/settings.json`
  sets them for an editor opened at a library. A run of Oxlint without those
  flags skips the type-aware rules and unused disable comments.
- Work in progress goes in `.scratch/`. Transient files go in
  `.scratch/temp/`, which Git ignores. Potential work goes in
  `.scratch/backlog.md`.

## Checks

- `bun run verify` for every change.
- `git diff --check` for every change.
- `bun run coverage` prints a per-file coverage table on demand. It has no
  thresholds and is not part of `verify`.
- `bun run test:bench` runs the benchmarks, in a library that has them.
