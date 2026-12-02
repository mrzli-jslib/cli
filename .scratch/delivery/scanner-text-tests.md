# Queue: unit tests for the scanner and the text helpers

From `.meta`'s backlog item 26 (the open point on this library's backlog
item 3), agreed by the owner on 2026-12-02. Base: `master` at `d736d1c`.

## 1. Test files for the modules tested only through others

Status: integrated (`5a5bac6` to `a61e138`).

Decision: this library's backlog item 3. Add a test file of its own, under
`test/unit/` at the source's path, for each module that is now tested only
through `parse`, `complete`, `read`, `usage` or `help`:

- `src/scan/`: `scan.ts`, `read-value.ts`, `level-values.ts`,
  `problem-text.ts` (and `state.ts` if it has behavior beyond types);
- `src/usage/wrap.ts`, `src/usage/format-problem.ts`, and `usageText` and
  `helpText` in `src/usage/usage.ts`;
- `parseWords` in `src/parse/parse.ts` and `formatCompletion` in
  `src/complete/complete.ts`.

A trivial helper its caller's tests already cover needs no file
(`testing.md`). Tests only: no change to `src/`, except a real bug a test
finds, which is reported first. Backlog item 3 goes in the same change.

Footprint: `test/unit/scan/`, `test/unit/usage/`, `test/unit/parse/`,
`test/unit/complete/`, `.scratch/backlog.md`.

Model: Haiku (tests only, decisions settled); review on Opus.

Times: started 2026-12-02 11:38; implementer 8.6 min (report 11:47); fixer
started 11:48, 14.3 min; integrated 12:04, 26 min in all.

Measurements: Haiku, no restarts; first `verify` passed (one type error fixed
before the commit); tests 320 to 447; Opus review: 0 blocking, 1 major (three
documented scanner rules untested), 4 minor, 2 nits; no fix round. Skipped
with reason: `state.ts` (types only), `formatCompletion` (its own test file's
table covers it). All findings went to an Opus fixer (`86c5231` base). Fixer: first `verify`
passed; tests 447 to 481; Opus review: 0 blocking, 0 major, 2 minor, 1 nit,
one fix round. Left open: the README doesn't say which number forms are
accepted, so `'1.'`, `'.5'` and `'+1'` are untested.
