import { describe, expectTypeOf, it } from 'vitest';

import type { SuggestionContext, SuggestionSource } from '../../../src/declaration/declaration';

describe('declaration', () => {
  describe('SuggestionSource', () => {
    it('gives the function the context', () => {
      type Actual = Parameters<SuggestionSource>;
      expectTypeOf<Actual>().toEqualTypeOf<[context: SuggestionContext]>();
    });

    it('takes a function that leaves out the context', () => {
      type Actual = () => readonly string[];
      expectTypeOf<Actual>().toExtend<SuggestionSource>();
    });

    it('takes an asynchronous function', () => {
      type Actual = (context: SuggestionContext) => Promise<readonly string[]>;
      expectTypeOf<Actual>().toExtend<SuggestionSource>();
    });

    it('rejects a function whose parameter is not the context', () => {
      type Actual = (folder: string) => readonly string[];
      expectTypeOf<Actual>().not.toExtend<SuggestionSource>();
    });
  });
});
