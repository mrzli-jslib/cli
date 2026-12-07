import { describe, expectTypeOf, it } from 'vitest';

import type { ParseProblem, ParseProblemKind, ParseResultError } from '../../../src/parse';

describe('results', () => {
  describe('ParseProblem', () => {
    it('is a missing subcommand or a missing positional argument with its name', () => {
      expectTypeOf<ParseProblem['kind']>().toEqualTypeOf<ParseProblemKind>();
      expectTypeOf<ParseProblemKind>().toEqualTypeOf<'missing-subcommand' | 'missing-positional'>();
      expectTypeOf<Extract<ParseProblem, { readonly kind: 'missing-positional' }>>().toEqualTypeOf<{
        readonly kind: 'missing-positional';
        readonly name: string;
      }>();
    });
  });

  describe('ParseResultError', () => {
    it('has the problem as an optional field', () => {
      expectTypeOf<ParseResultError['problem']>().toEqualTypeOf<ParseProblem | undefined>();
    });
  });
});
