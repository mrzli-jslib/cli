Copied from the mrzli-jslib meta repository by `.meta/bin/dev libs sync`. Edit it there, not in this library.

# Library code style

These rules apply to the TypeScript code of every `@mrzli-jslib/*` library.
They add to the general code style in `docs/conventions/shared/base/` and the
TypeScript code style in `docs/conventions/shared/typescript/`, and do not
repeat them. A library's own conventions are in
`docs/conventions/library.md`.

## Design

- An exported function checks each argument at runtime, also what its type
  already says, such as a constraint that the type expresses, because
  callers may pass untyped data. It skips a check only when the check is
  unreasonably costly or complex, and its documentation then says what is not
  checked and why.

## Types

The compiler requires the explicit types on what a module of the source
exports: `tsconfig.src.json` sets `isolatedDeclarations`.

## Where the code runs

Each part of a library has its own TypeScript configuration, with the types
of the place where it runs:

- `tsconfig.src.json`, the source. A `universal` library's source runs in
  browsers and on servers, so it has only ES2025's built-ins, and uses neither
  Node's API, such as `process` or `node:vm`, nor the DOM's. A `react`
  library's source runs in the browser and has the DOM's types.
- `tsconfig.node.json`, what runs in Node, with Node's types from
  `@types/node`: a `universal` library's tests, a `react` library's unit
  tests and Storybook's `main.ts`, and the `*.config.ts` files beside
  `package.json`. A test that runs in Node may use Node's API.
- `tsconfig.component.json`, in a `react` library, the component tests, which
  run in the browser, with the DOM's types and not Node's.
- `tsconfig.stories.json`, in a `react` library, the stories and Storybook's
  `preview.ts`, which run in the browser, with the DOM's types. Storybook's
  own declarations bring in Node's types too, so this configuration has
  them, and the stories still use no Node API.

How the configurations are built:

- `tsconfig.base.json` holds the compiler options that every configuration
  shares, and every configuration that names files extends it. It sets
  `"types": []`, so that TypeScript adds no installed `@types` package on its
  own, and `lib` to ES2025 without the DOM. A package's declarations can
  still bring one in, as Storybook's bring Node's. A configuration whose code
  runs in Node sets `"types": ["node"]`, which replaces the inherited empty
  list. A browser configuration keeps the empty list and gets the DOM's types
  through `lib`, with `"dom"`.
- In a `react` library, `tsconfig.react.base.json` sets React's JSX for every
  configuration, and `tsconfig.browser.base.json` adds the DOM's types for
  the source, the component tests and the stories. A configuration named
  `*.base.json` is only extended, never checked on its own.
- Each TypeScript file in the folders that the configurations include is in
  exactly one of them. The other configurations reference the source's and
  read the source through its declarations, so TypeScript checks each file
  once, with the types of the place where it runs. A file outside those
  folders is not checked, so a new place for code is added to the template's
  configurations first.
- The configurations differ by their role. Only `tsconfig.src.json`, the
  published source, is `composite` and sets `isolatedDeclarations` and
  declaration output. Every other part is only checked: it is not `composite`
  and sets `noEmit`. So the inferred types of a part's exports, such as a
  story's in CSF 4, need no annotation and no declaration check.
- `tsconfig.json` references the configurations that are not `composite`,
  though TypeScript's project references handbook says a referenced project
  must be composite. `tsc --build` accepts them anyway, and nothing builds on
  them, so the handbook's reason does not apply. A TypeScript that rejects it
  fails `typecheck`, and the fallback is checking those parts with a separate
  `tsc -p`.
- `tsconfig.json` names no files and references the configuration of each
  part. The `typecheck` script runs `tsc --build --force`, which checks every
  referenced configuration, writes the source's declarations and the build
  information to `.scratch/temp/tsc/`. Without `--force`, the build mode
  skips a configuration whose files are older than its build information,
  which can miss a changed dependency, because Bun installs a package's files
  with the time they entered its cache. An editor finds a file's
  configuration through these references, as TypeScript documents for a
  solution-style `tsconfig.json`. Vitest checks the type tests with
  `tsc --build` on `tsconfig.node.json`, and the build compiles the source
  with `tsconfig.src.json`.

## Public interface

- The exports of `src/index.ts` are the library's public interface, its
  external interface in the general code style's sense, and `src/index.ts`
  names exactly them.
- A new export needs no approval first when it adds correctness, strictness
  or clarity over the platform, or removes code that callers would otherwise
  repeat. The owner reviews it afterward. Changing or removing an export
  stays the owner's decision.

That `src/index.ts` names exactly the public interface is a review check.

## Folders and imports

- Every folder below `src/` is a unit with an `index.ts`. A library has no
  groups, because the lint rule that checks its import paths also rejects a
  unit inside a group.
- A story imports the library's code only through `src/index.ts`, such
  as with `'../src'`, so that it shows what users of the library get.
- A configuration file, such as `vitest.config.ts` or Storybook's
  `preview.ts`, also imports a folder only through its `index.ts`, because the
  lint rule covers it too.

Oxlint enforces the import paths everywhere except in `test/` with
`no-restricted-imports`, and the absence of `export *` in every `index.ts` in
`src/` with `oxc/no-barrel-file`.
