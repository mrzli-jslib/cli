import { describe, expectTypeOf, it } from 'vitest';

import type { Command } from '../../../src/declaration';
import type { SubcommandValues, Values } from '../../../src/parse/values';
import {
  build,
  copy,
  devCommand,
  each,
  push,
  run,
  test as testCommand,
  unitTest,
  verify,
} from '../test-commands';

describe('values', () => {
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

    it('types numbers with constraints as numbers', () => {
      const command = {
        name: 'serve',
        summary: '',
        description: '',
        options: {
          port: {
            long: 'port',
            description: '',
            value: { kind: 'number', integer: true, min: 1, max: 65535 },
            placeholder: 'port',
            required: true,
          },
          scales: {
            long: 'scales',
            description: '',
            value: { kind: 'numbers', min: 0.5 },
            placeholder: 'scale',
            required: false,
          },
        },
        arguments: { kind: 'positionals', positionals: [] },
      } as const satisfies Command;
      type Actual = Values<typeof command>['options'];
      expectTypeOf<Actual>().toEqualTypeOf<{
        readonly port: number;
        readonly scales: readonly number[] | undefined;
      }>();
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

    it('types an optional repeating positional argument as an array of its values', () => {
      type Actual = Values<typeof unitTest>['positionals'];
      expectTypeOf<Actual>().toEqualTypeOf<{
        readonly unit: readonly ('core' | 'cli' | 'web')[];
      }>();
    });

    it('types a required repeating positional argument as an array of at least one value', () => {
      type Actual = Values<typeof push>['positionals'];
      expectTypeOf<Actual>().toEqualTypeOf<{
        readonly remote: 'origin' | 'upstream';
        readonly branch: readonly [string, ...string[]];
      }>();
    });

    it('types a positional argument whose repeating is false as one value', () => {
      interface NotRepeating extends Command {
        readonly arguments: {
          readonly kind: 'positionals';
          readonly positionals: readonly [
            {
              readonly name: 'count';
              readonly description: '';
              readonly value: { readonly kind: 'number' };
              readonly required: true;
              readonly repeating: false;
            },
          ];
        };
      }
      type Actual = Values<NotRepeating>['positionals'];
      expectTypeOf<Actual>().toEqualTypeOf<{ readonly count: number }>();
    });

    it('types a positional argument that may repeat as either form', () => {
      interface MaybeRepeating extends Command {
        readonly arguments: {
          readonly kind: 'positionals';
          readonly positionals: readonly [
            {
              readonly name: 'count';
              readonly description: '';
              readonly value: { readonly kind: 'number' };
              readonly required: false;
              readonly repeating: boolean;
            },
          ];
        };
      }
      type Actual = Values<MaybeRepeating>['positionals'];
      expectTypeOf<Actual>().toEqualTypeOf<{
        readonly count: readonly number[] | number | undefined;
      }>();
    });

    it('has rest only for a command that passes words on', () => {
      expectTypeOf<Values<typeof testCommand>['rest']>().toEqualTypeOf<readonly string[]>();
      expectTypeOf<Values<typeof build>>().not.toHaveProperty('rest');
    });

    it('types required passed-on words as holding at least one', () => {
      type Actual = Values<typeof each>['rest'];
      expectTypeOf<Actual>().toEqualTypeOf<readonly [string, ...string[]]>();
    });

    it('types passed-on words by whether they are required', () => {
      interface RestOf<TRequired extends boolean> extends Command {
        readonly arguments: {
          readonly kind: 'positionals';
          readonly positionals: readonly [];
          readonly rest: {
            readonly placeholder: 'command';
            readonly description: '';
            readonly required: TRequired;
          };
        };
      }
      expectTypeOf<Values<RestOf<false>>['rest']>().toEqualTypeOf<readonly string[]>();
      expectTypeOf<Values<RestOf<boolean>>['rest']>().toEqualTypeOf<
        readonly string[] | readonly [string, ...string[]]
      >();
    });

    it('types the subcommand given by its name', () => {
      type Actual = Values<typeof run>['subcommand'];
      expectTypeOf<Actual['name']>().toEqualTypeOf<'app' | 'gallery' | 'cli'>();
      expectTypeOf<Extract<Actual, { readonly name: 'gallery' }>['options']>().toEqualTypeOf<{
        readonly scale: number | undefined;
      }>();
    });

    it('types the subcommands nested in the program by their names', () => {
      type Actual = Values<typeof devCommand>['subcommand'];
      type Run = Extract<Actual, { readonly name: 'run' }>['subcommand'];
      type Gallery = Extract<Run, { readonly name: 'gallery' }>;
      type CheckStartApp = Extract<
        Extract<Actual, { readonly name: 'check-start' }>['subcommand'],
        { readonly name: 'app' }
      >;
      expectTypeOf<Run['name']>().toEqualTypeOf<'app' | 'gallery' | 'cli'>();
      expectTypeOf<Gallery['options']>().toEqualTypeOf<{ readonly scale: number | undefined }>();
      expectTypeOf<Gallery['rest']>().toEqualTypeOf<readonly string[]>();
      expectTypeOf<CheckStartApp['options']>().toEqualTypeOf<{ readonly software: boolean }>();
    });

    it('narrows the subcommand by a check of its name', () => {
      type Given = Values<typeof devCommand>['subcommand'];
      const targetOf = (given: Given) =>
        given.name === 'build' ? given.positionals.target : undefined;
      expectTypeOf(targetOf).returns.toEqualTypeOf<
        'trading-desktop' | 'trading-cli' | 'support-io' | undefined
      >();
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
