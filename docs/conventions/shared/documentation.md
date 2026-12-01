Copied from the mrzli-jslib meta repository by `.meta/bin/dev libs sync`. Edit it there, not in this library.

# Documentation

## What docs say

- Docs describe the library as it is. Git keeps its history, so a doc does
  not say what changed, when, or who decided it. Use no dates, status lines,
  or words such as "now", "no longer", "new" and "replaces".
- A change that makes a doc wrong updates it in the same change, or removes
  it when nothing in it still applies.
- State rules as rules, and reasons as reasons, without the story of how they
  came about.
- Write in US English, in plain, short sentences in the present tense.
- Put the most important parts first. Introduce a term or a concept before
  using it, and define a term of the library's own at its first use.

## Where things go

- `README.md` is for the library's users: what the library does, how to
  install it, how to use it, its API with an example for each export, and its
  license. A change to the exports of `src/index.ts` updates the README in the
  same change.
- `AGENTS.md` is for agents and contributors: what the library is and how to
  build and check it. It points to `docs/conventions/shared/` for the rules
  that all `@mrzli-jslib/*` libraries share, and to
  `docs/conventions/library.md` for the library's own rules.
- `docs/conventions/shared/` holds those shared rules. They are copied from
  the meta repository and edited there.
- Code comments follow [the code style](code-style.md#comments). JSDoc
  comments on exports also follow the rules below.

## JSDoc on exports

Every public export, meaning everything that `src/index.ts` exports, has a
JSDoc comment, so that editors show it on hover. The README gives the
overview. The comment says:

- what the export does,
- its parameters, with `@param`,
- what it returns, with `@returns`,
- what it throws and when, with `@throws`,
- a short example, with `@example`.

Leave out a part that does not apply, such as `@throws` for a function that
never throws.
