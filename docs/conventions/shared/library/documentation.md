Copied from the mrzli-jslib meta repository by `.meta/bin/dev libs sync`. Edit it there, not in this library.

# Library documentation

These rules apply to the docs of every `@mrzli-jslib/*` library. They add to
the general documentation rules in `docs/conventions/shared/base/` and the
TypeScript documentation rules in `docs/conventions/shared/typescript/`, and
do not repeat them.

## Where things go

- The README says how to install the library, and documents its API with an
  example for each export. A large library may keep its API and the examples
  on pages under `docs/` that the README links to.
- A change to the exports of `src/index.ts` updates the doc that documents
  each changed export, the README or a page under `docs/`, in the same
  change.
- `docs/architecture.md` is optional. A library adds it when it has parts
  whose structure the README and the code do not make clear.
- `AGENTS.md` points to the rules in `docs/conventions/`: the shared rules in
  `shared/`, the folder of the library's type, such as `react/`, for the
  rules of its type, and `library.md` for the library's own rules.
- `docs/conventions/shared/` has one folder per source of rules: `base/` and
  `typescript/`, which come from project-template, and `library/`, the rules
  of every `@mrzli-jslib/*` library, which come from the meta repository.
  The meta repository copies all of them, and the type's folder, into each
  library, so each is edited where its first line says.

## JSDoc on exports

A library's public interface is what `src/index.ts` exports, so each of
those exports has a JSDoc comment.
