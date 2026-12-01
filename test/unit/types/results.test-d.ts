import { describe, expectTypeOf, it } from 'vitest';

import type { SubcommandValues, Values } from '../../../src/types/results';
import { build, copy, run, test as testCommand, verify } from '../test-commands';

describe('results', () => {
  describe('Values', () => {
    it('types options by their kinds, a flag as a boolean', () => {
      type Actual = Values<typeof verify>['options'];
      expectTypeOf<Actual>().toEqualTypeOf<{
        readonly kind: 'markdown' | 'tooling' | 'code' | undefined;
        readonly skipGpu: boolean;
        readonly full: boolean;
      }>();
    });

    it('types lists and numbers as arrays', () => {
      type Actual = Values<typeof testCommand>['options'];
      expectTypeOf<Actual['only']>().toEqualTypeOf<
        readonly ('unit' | 'quick' | 'gpu')[] | undefined
      >();
      expectTypeOf<Actual['scales']>().toEqualTypeOf<readonly number[] | undefined>();
    });

    it('types a required option without undefined', () => {
      type Actual = Values<typeof copy>['options'];
      expectTypeOf<Actual>().toEqualTypeOf<{
        readonly file: string | undefined;
        readonly contact: string;
      }>();
    });

    it('types positional arguments by their names', () => {
      type Actual = Values<typeof build>['positionals'];
      expectTypeOf<Actual>().toEqualTypeOf<{
        readonly target: 'trading-desktop' | 'trading-cli' | 'support-io' | undefined;
      }>();
    });

    it('has rest only for a command that passes words on', () => {
      expectTypeOf<Values<typeof testCommand>['rest']>().toEqualTypeOf<readonly string[]>();
      expectTypeOf<Values<typeof build>>().not.toHaveProperty('rest');
    });

    it('types the subcommand given by its name', () => {
      type Actual = Values<typeof run>['subcommand'];
      expectTypeOf<Actual['name']>().toEqualTypeOf<'app' | 'gallery' | 'cli'>();
      expectTypeOf<Extract<Actual, { readonly name: 'gallery' }>['options']>().toEqualTypeOf<{
        readonly scale: number | undefined;
      }>();
    });
  });

  describe('SubcommandValues', () => {
    it('is the union of the commands, each with its name and values', () => {
      type Actual = SubcommandValues<typeof build | typeof verify>;
      expectTypeOf<Actual>().toEqualTypeOf<
        | ({ readonly name: 'build' } & Values<typeof build>)
        | ({ readonly name: 'verify' } & Values<typeof verify>)
      >();
    });
  });
});
