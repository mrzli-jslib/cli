Copied from the mrzli-jslib meta repository by `.meta/bin/dev libs sync`. Edit it there, not in this library.

# Library testing

These rules apply to the tests of every `@mrzli-jslib/*` library. They add to
the general testing rules in `docs/conventions/shared/base/` and the
TypeScript testing rules in `docs/conventions/shared/typescript/`, and do not
repeat them.

## Where tests go

- Vitest runs the tests, through the library's `test` script. Tests import
  `describe`, `it`, `expect` and `expectTypeOf` from `vitest`.
- Tests that run in Node are type-checked with Node's types, so they may use
  Node's API, such as `node:vm`, which the source may not. The library code
  style's [where the code runs](code-style.md#where-the-code-runs) says which
  TypeScript configuration checks which files.
- Tests are in `test/`, in one folder per kind of test: unit tests in
  `test/unit/`, benchmarks in `test/bench/`, and later kinds such as
  `test/integration/`. So `src/parse-float.ts` is tested in
  `test/unit/parse-float.test.ts`, and `src/parsing/scan.ts` in
  `test/unit/parsing/scan.test.ts`. Benchmarks need no Vitest project,
  because Vitest's benchmark mode separates them by itself. A library gets a
  Vitest project for another kind only when that kind must run separately,
  not before.
- A source file's type behavior is tested with Vitest's `expectTypeOf` in
  exactly one `.test-d.ts` file beside its test file, such as
  `test/unit/object/set-property-types.test-d.ts`. Every library runs Vitest
  in its typecheck mode, enabled in `vitest.config.ts`, so `test` checks them
  along with the other tests. A `.test-d.ts` file that tests functions keeps
  `describe('functionName()')`.

## Scripts

- `test` runs the unit tests and is the only kind of test that `verify`
  runs.

## Benchmarks

- Benchmarks use Vitest's benchmark mode: the `bench` fixture from the test
  context, with `bench.compare()`, in files named `*.bench.ts`. They are in
  `test/bench/`, in the same folders as in `src/`: `src/parse-float.ts` is
  benchmarked in `test/bench/parse-float.bench.ts`.
- The `test:bench` script, `vitest bench`, runs them. Only a library with
  benchmarks has the script. The script passes `--reporter=default`, because
  Vitest's reporter for agents, which it picks in an agent's shell, prints no
  benchmark tables. With it, `test:bench` prints the result tables. Run one
  file with `bun run test:bench <name>`.
- Every exported function gets a benchmark with typical inputs, in one
  `describe('functionName()')` under a `describe` named after the source
  file, as in tests.
- Where a plain built-in does the same work without the checks, add it as a
  comparison in the same `bench.compare()`, so the table shows the cost of
  the checks, such as `Math.round(value * 100) / 100` against `round`.
- Read the inputs of both sides of a comparison from a non-constant source,
  such as a field of a local `input` object, so the engine cannot fold them
  into a constant.
- Assign each imported function to a local constant, such as
  `const clampLocal = clamp;`, and time that. Vitest's module runner turns
  imports into getters, and calling through them adds overhead to the timed
  loop and triggers a warning.
- Run each benchmark only as long as a stable measurement needs, which for
  small functions is a fraction of a second. Pass the `time` and
  `warmupTime` options, in milliseconds, as the last argument of
  `bench.compare()`, from one shared constant in `test/bench/`, and raise them
  only for a benchmark whose error margin (`rme`) stays high. Shorter times,
  such as 5 ms or 1 ms, give unreliable results.
- Read the results for large differences, such as a function many times
  slower than its built-in. A difference under about 10% is noise between
  runs.

## What a test covers

- Every exported function and type gets tests, through the library's
  exports or the module's exports.
