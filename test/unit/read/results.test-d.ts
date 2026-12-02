import { describe, expectTypeOf, it } from 'vitest';

import type { Values } from '../../../src/parse';
import type { ReadResult } from '../../../src/read/results';
import { build } from '../test-commands';

describe('results', () => {
  describe('ReadResult', () => {
    it('is a parse result or the completion text', () => {
      type Actual = ReadResult<typeof build>;
      expectTypeOf<Actual['outcome']>().toEqualTypeOf<'parsed' | 'help' | 'error' | 'completion'>();
      expectTypeOf<Extract<Actual, { readonly outcome: 'parsed' }>['values']>().toEqualTypeOf<
        Values<typeof build>
      >();
      expectTypeOf<
        Extract<Actual, { readonly outcome: 'completion' }>['text']
      >().toEqualTypeOf<string>();
    });

    it('marks an error that is the help of a command given no subcommand', () => {
      type Actual = Extract<ReadResult<typeof build>, { readonly outcome: 'error' }>;
      expectTypeOf<Actual['missingSubcommand']>().toEqualTypeOf<true | undefined>();
    });
  });
});
