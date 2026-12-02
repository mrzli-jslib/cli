Copied from the mrzli-jslib meta repository by `.meta/bin/dev libs sync`. Edit it there, not in this library.

# Code style

These rules apply to the TypeScript code of every `@mrzli-jslib/*` library.
Oxlint and oxfmt enforce some of them. The rest are review checks.

A unit is any code with its own interface, such as a module, a class or a
function. The rules are defaults for code that is maintained. A library's
`docs/conventions/library.md` may set a different rule for a clear reason,
and states it there.

A change that touches a unit also brings that unit's existing code in line
with these rules, unless the code departs from them for a clear reason.

## Design

- Judge a design by the quality of the result, not by how little code it
  takes. More types or files are no reason to choose a weaker design.
- A unit does one job. An option or parameter does not add a second job to
  it. When a caller needs two steps, such as parsing and then checking a
  range, it composes two units.
- Pass a unit what it uses, through its parameters. A unit does not reach for
  a global, a singleton, process state such as environment variables, or an
  effect such as reading the clock or `Math.random`. A library has no entry
  point of its own, so such values come from its caller. Before passing
  something in, check whether the unit needs it at all. Removing a dependency
  is better than passing it in.
- Pass the narrowest input that covers what a unit uses. When it only reads
  values, pass those values, not the object they come from.
- Move code that more than one unit repeats into a shared unit where it
  belongs.
- Inherit only to implement an interface. Do not inherit only to share code.
  Add optional behavior as separate objects that a unit composes, not through
  more inheritance or a growing set of flags.
- A variant from a closed set is a property: a `boolean` for a single on/off
  choice, or a union for several choices that exclude each other.
- Make code testable through its design, such as by passing dependencies in.
  Code under test gains no code, parameter, optional input or export that
  exists only for tests.
- Rely only on what a library, a runtime or a tool documents. When no
  documented way exists and the code must rely on other behavior, a comment
  names that behavior and a test covers it.
- An exported function checks each argument at runtime, also what its type
  already says, because callers may pass untyped data. It skips a check only
  when the check is unreasonably costly or complex, and its documentation then
  says what is not checked and why. For invalid input, it throws an `Error` at
  once, with the message `'<parameter>' must be <requirement>, got <value>`.
- A function returns `undefined` for invalid input only when its name ends in
  `OrUndefined`. A throwing function carries `OrThrow` only when it has such
  an `OrUndefined` twin, as `parseIntegerOrThrow` does. Other functions throw
  without a suffix.
- Express a constraint in the type when TypeScript can. The runtime check
  above still covers it, for untyped callers. A function that checks a value
  returns it
  with a narrowed type, or narrows it with `asserts`, rather than returning a
  `boolean` the caller must act on.

## Data and state

- Prefer immutable values and pure functions. Change a value by building a
  new one. Mutate in place only for a clear reason, such as measured
  performance, and say why in a comment. A mutable local value that leaves its
  function only once it is finished is fine.
- Give data with a different role its own type, even when its fields match
  another type's. Values that may be left unset, such as options, are a
  different type from the complete input that a unit takes.
- Define defaults once. A public function that takes options fills the unset
  values from the library's defaults in one pure function, and passes the
  complete input on. Inner functions take complete input and do not fill in
  what their caller left out, not even with a default argument. A constant
  that is part of a unit's contract, such as a format's fixed value, is fine.
- A public function is the library's external interface, so it may give a
  trailing parameter a default argument, documented as part of its contract,
  as `round(value, precision = 0)` does.
- Use `undefined` for a missing value, not `null`. A function may accept
  `null` where its callers' values hold it, such as a function that checks
  for `null`.
- Name a magic number or text as a constant: a value whose meaning the
  literal does not show, or that must stay in step with another place. `0`
  and `1` often need no name.

## Types

- Give explicit types at a module's edges: the parameters and return types of
  exported functions, and exported constants whose type the value does not
  make clear.
- Use `readonly` fields, and readonly arrays and tuples (`readonly T[]`,
  `ReadonlyArray<T>`, `ReadonlyMap<K, V>`, `ReadonlySet<T>`, `Readonly<T>`),
  for data that the code only reads and at functions' edges. Use `as const`
  for fixed values. Use mutable types only where the code changes the data,
  such as a local builder.
- Prefer an interface where an interface or a type alias would do. Use a
  type with an intersection where an interface would need inheritance.
- Use no enums. A closed set is a constant list of its values, named in plural
  `SCREAMING_SNAKE_CASE`, with its union type derived right below it:

  ```ts
  export const ROUNDING_MODES = ['floor', 'ceil', 'nearest'] as const;
  export type RoundingMode = (typeof ROUNDING_MODES)[number];
  ```

- A discriminated union has a base interface named `<UnionName>Base`, with a
  discriminating field, usually `kind` or `type`. Each member interface is
  named `<UnionName><PascalCaseValue>`. The union's alias comes after the base
  and its members.
- Import what is used only as a type with `import type`, or with `type` on
  the imported name.

## Names, files and order

- The value a function works on comes first, then what configures it. A
  range is `min, max`, and both bounds are inclusive. A name that echoes a
  platform function, such as `round`, keeps its meaning and only adds to it.
- Use no one-letter names, also for loop indexes, lambda parameters and type
  parameters. Name a type parameter `T` followed by what it holds, such as
  `TItem`. Type parameters that are only positions, such as the steps of a
  `compose`, are numbered: `T1`, `T2` and so on.
- A rename renames everything named after the old name in the same change:
  locals, parameters, tests, docs and comments. Inside a library, a rename
  updates every use and leaves no alias behind. The exports of `src/index.ts`
  are the library's public interface. Changing or removing one breaks its
  users, so it is the owner's decision, never a side effect of a tidy-up. A
  new export needs no approval first when it adds correctness, strictness or
  clarity over the platform, or removes code that callers would otherwise
  repeat. The owner reviews it afterward.
- Name files in kebab-case, such as `parse-float.ts`. Use named exports.
- Separate functions with an empty line. Order functions top-down by use: the
  exported entry point first, then the functions it calls.
- Match the style of the file you change. oxfmt formats the code and orders
  the imports.

## Folders and imports

- Each folder under `src/` is a unit, and its `index.ts` is the unit's
  interface. The `index.ts` exports what code outside the folder may use.
- Code outside a folder imports the folder, which resolves to its
  `index.ts`, such as `'../scan'`. It never imports a file inside the folder,
  such as `'../scan/scan'`.
- Code inside a folder, also in its subfolders, imports its siblings and the
  files of the folders above it directly, such as `'./values'` or
  `'../check'`. It never imports the `index.ts` of its own folder or of a
  folder above it, such as `'.'`, `'./index'` or `'..'`.
- `src/index.ts` names exactly the library's public API, with
  `export { … } from` for values and `export type { … } from` for types. It
  has no `export *`, so that an export that only other files of the library
  use stays internal.
- Imports form no cycle. A cycle through an `index.ts` can break loading,
  when a module reads a constant of a module that has not run yet.
- A test may import the file it tests directly.
- Use relative imports without file extensions, in `src/` and in `test/`.

Oxlint enforces these rules with `no-restricted-imports` for the import
paths, `import/no-cycle` for cycles, and `oxc/no-barrel-file` for
`export *` in `src/index.ts`. That rule's message speaks of loading speed,
while the reason here is to keep internal exports internal. The compiler
requires a type to be exported as a type. These parts are review checks:

- That `src/index.ts` names exactly the public API, and that a folder's
  `index.ts` exports only what code outside the folder uses.
- That `src/index.ts` exports types with `export type { … } from`, not with
  an inline `type`.
- The imports in `test/`, where Oxlint checks no folder rule.
- A path that leaves a folder and comes back into it, such as `'../scan'`
  inside `scan/`. Oxlint reports it only when the path forms a cycle.
- A cycle through imports of types only, which Oxlint's cycle check skips
  because the compiler removes such imports.

## Control flow and functions

- Use braces for every branch and loop, and a block for every `switch` case.
- Give a lambda that returns `void` or `Promise<void>` a block body. Do the
  same where a return value is ignored on purpose.

## Comments

A comment says what the code cannot: a contract, a reason, a constraint, a
unit of measure or an edge case. Leave out comments that restate the code,
and history. A JSDoc comment on an export follows
[the documentation rules](documentation.md#jsdoc-on-exports).

## Dependencies

Keep runtime dependencies minimal. Prefer the platform's own APIs when they
are enough. Add a dependency only with a stated reason, and prefer one that
is small and actively maintained. Tools that only the build, the checks or
the tests use are `devDependencies`.
