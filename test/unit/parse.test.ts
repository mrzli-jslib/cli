// Each test that checks whether a call throws wraps it in a local `call`, even when it captures nothing.
// oxlint-disable unicorn/consistent-function-scoping

import { describe, expect, it } from 'vitest';

import { parse, USAGE_EXIT_CODE, usageError } from '../../src/parse';
import type { Command } from '../../src/types/declaration';
import type { ParseResult, ParseResultError, Values } from '../../src/types/results';
import {
  build,
  checkStart,
  copy,
  integrate,
  run,
  test as testCommand,
  verify,
} from './test-commands';

const PREFIX = ['bin/dev'];

function valuesOf<TCommand extends Command>(result: ParseResult<TCommand>): Values<TCommand> {
  if (result.outcome !== 'parsed') {
    throw new Error(`Expected values, got ${JSON.stringify(result)}`);
  }
  return result.values;
}

function errorOf<TCommand extends Command>(result: ParseResult<TCommand>): ParseResultError {
  if (result.outcome !== 'error') {
    throw new Error(`Expected an error, got ${JSON.stringify(result)}`);
  }
  return result;
}

function helpOf<TCommand extends Command>(result: ParseResult<TCommand>): string {
  if (result.outcome !== 'help') {
    throw new Error(`Expected help, got ${JSON.stringify(result)}`);
  }
  return result.text;
}

function firstLine(text: string): string {
  return text.split('\n')[0] ?? '';
}

describe('parse', () => {
  describe('parse()', () => {
    describe('options', () => {
      it('gives false for a flag not given, and undefined for another option', () => {
        const actual = valuesOf(parse(verify, [], PREFIX)).options;
        expect(actual).toEqual({ kind: undefined, skipGpu: false, full: false });
      });

      it('reads a value as the next word or after =', () => {
        const nextWord = valuesOf(parse(verify, ['--kind', 'code'], PREFIX)).options.kind;
        const inline = valuesOf(parse(verify, ['--kind=code'], PREFIX)).options.kind;
        expect([nextWord, inline]).toEqual(['code', 'code']);
      });

      it('reads options in any order among themselves', () => {
        const words = ['--full', '--kind=tooling', '--skip-gpu'];
        const actual = valuesOf(parse(verify, words, PREFIX)).options;
        expect(actual).toEqual({ kind: 'tooling', skipGpu: true, full: true });
      });

      it('splits a list at its commas, without empty or repeated choices', () => {
        const plain = valuesOf(parse(testCommand, ['--only', 'unit,quick'], PREFIX)).options.only;
        const messy = valuesOf(parse(testCommand, ['--only=gpu,,gpu,unit,'], PREFIX)).options.only;
        expect([plain, messy]).toEqual([
          ['unit', 'quick'],
          ['gpu', 'unit'],
        ]);
      });

      it('reads a number', () => {
        const actual = valuesOf(parse(run, ['gallery', '--scale', '1.5'], PREFIX)).subcommand;
        expect(actual).toEqual({
          name: 'gallery',
          options: { scale: 1.5 },
          positionals: {},
          rest: [],
        });
      });

      it('reads numbers in order without repeats', () => {
        const many = valuesOf(parse(testCommand, ['--scales', '1.25,2,1.25'], PREFIX));
        const one = valuesOf(parse(testCommand, ['--scales=2'], PREFIX));
        expect([many.options.scales, one.options.scales]).toEqual([[1.25, 2], [2]]);
      });

      it('takes a free value and a path as they are, also when they start with -', () => {
        const actual = valuesOf(parse(copy, ['--contact', '-me', '--file=a b'], PREFIX)).options;
        expect(actual).toEqual({ contact: '-me', file: 'a b' });
      });
    });

    describe('errors', () => {
      interface ErrorExample {
        readonly description: string;
        readonly command: Command;
        readonly words: readonly string[];
        readonly expected: string;
      }

      // The whole message: the problem and the usage of the command it is in.
      const ERROR_EXAMPLES: readonly ErrorExample[] = [
        {
          description: 'names an unknown option, followed by the usage',
          command: verify,
          words: ['--kindd', 'code'],
          expected:
            'Unknown option: --kindd\nUsage: bin/dev verify [--kind <kind>] [--skip-gpu] [--full]',
        },
        {
          description: 'names a value that is not a number',
          command: run,
          words: ['gallery', '--scale', 'big'],
          expected:
            'Invalid --scale: big; it takes a number.\nUsage: bin/dev run gallery [--scale <scale>] [arguments]',
        },
        {
          description: 'names a required option that is missing',
          command: copy,
          words: [],
          expected:
            'Missing option: --contact\nUsage: bin/dev copy [--file <path>] --contact <contact> [folder]',
        },
        {
          description: 'names a missing subcommand, with the parent usage',
          command: run,
          words: [],
          expected: 'No program given.\nUsage: bin/dev run <program> [arguments]',
        },
        {
          description: 'names an unknown subcommand, with the parent usage, before a help option',
          command: run,
          words: ['tui', '--help'],
          expected: 'Unknown program: tui\nUsage: bin/dev run <program> [arguments]',
        },
        {
          description: "follows a subcommand's problem with its own usage",
          command: checkStart,
          words: ['gallery', '--gpu'],
          expected: 'Unknown option: --gpu\nUsage: bin/dev check-start gallery [--software]',
        },
        {
          description: 'names a required positional argument that is missing',
          command: integrate,
          words: ['--no-build'],
          expected: 'No branch given.\nUsage: bin/dev integrate [--no-build] <branch>',
        },
      ];
      for (const { description, command, words, expected } of ERROR_EXAMPLES) {
        it(description, () => {
          const actual = errorOf(parse(command, words, PREFIX));
          expect(actual).toEqual({ outcome: 'error', message: expected, exitCode: 2 });
        });
      }

      // The problem, the first line of the message.
      const PROBLEM_EXAMPLES: readonly ErrorExample[] = [
        {
          description: 'names only the option of an unknown option with =value',
          command: verify,
          words: ['--bogus=1'],
          expected: 'Unknown option: --bogus',
        },
        {
          description: 'reports a flag given twice',
          command: verify,
          words: ['--full', '--full'],
          expected: '--full is given twice.',
        },
        {
          description: 'reports an option with a value given twice',
          command: verify,
          words: ['--kind', 'code', '--kind=tooling'],
          expected: '--kind is given twice.',
        },
        {
          description: 'reports a missing value at the end',
          command: verify,
          words: ['--kind'],
          expected: '--kind needs a value.',
        },
        {
          description: 'reports an empty value',
          command: verify,
          words: ['--kind='],
          expected: '--kind needs a value.',
        },
        {
          description: 'reports a list without choices',
          command: testCommand,
          words: ['--only', ','],
          expected: '--only needs a value.',
        },
        {
          description: 'names the option, the value and the choices of a value outside them',
          command: verify,
          words: ['--kind', 'docs'],
          expected: 'Invalid --kind: docs; the choices: markdown, tooling, code.',
        },
        {
          description: 'names the values of a list outside its choices',
          command: testCommand,
          words: ['--only=unit,ui,gui'],
          expected: 'Invalid --only: ui, gui; the choices: unit, quick, gpu.',
        },
        {
          description: 'names the values of numbers that are not numbers',
          command: testCommand,
          words: ['--scales', '1.5,big'],
          expected: 'Invalid --scales: big; it takes numbers.',
        },
        {
          description: 'reports numbers without a number',
          command: testCommand,
          words: ['--scales', ','],
          expected: '--scales needs a value.',
        },
        {
          description: 'reports a value given to a flag',
          command: verify,
          words: ['--full=yes'],
          expected: '--full takes no value.',
        },
        {
          description: 'does not bundle short options',
          command: verify,
          words: ['-hf'],
          expected: 'Unknown option: -hf',
        },
        {
          description: 'reports the first problem',
          command: verify,
          words: ['--bogus', '--kind', 'docs'],
          expected: 'Unknown option: --bogus',
        },
        {
          description: "treats a subcommand's option before the subcommand as unknown",
          command: checkStart,
          words: ['--software', 'app'],
          expected: 'Unknown option: --software',
        },
        {
          description: 'reports a value given to the help option',
          command: verify,
          words: ['--help=1'],
          expected: '--help takes no value.',
        },
        {
          description: 'names a positional argument outside its choices',
          command: build,
          words: ['tui'],
          expected: 'Invalid target: tui; the choices: trading-desktop, trading-cli, support-io.',
        },
        {
          description: 'reports an option after a positional argument as out of place',
          command: integrate,
          words: ['feature-a', '--no-build'],
          expected: 'Options come before the arguments: --no-build',
        },
        {
          description: 'reports an option with its value after the arguments as out of place',
          command: copy,
          words: ['--contact=me', 'folder', '--file=x'],
          expected: 'Options come before the arguments: --file=x',
        },
        {
          description: 'reports an argument beyond the declared ones',
          command: build,
          words: ['trading-cli', 'support-io'],
          expected: 'Unexpected argument: support-io',
        },
        {
          description: 'reports an unknown option where no argument is due',
          command: build,
          words: ['trading-cli', '--al'],
          expected: 'Unknown option: --al',
        },
        {
          description: 'reports an argument beyond the declared ones after --',
          command: build,
          words: ['trading-cli', '--', 'support-io'],
          expected: 'Unexpected argument: support-io',
        },
        {
          description: 'needs -- before an option word for the program',
          command: testCommand,
          words: ['-input', 'x.qml'],
          expected: 'Unknown option: -input',
        },
        {
          description: "reports a typo of the command's own option before the passed-on words",
          command: testCommand,
          words: ['--visble'],
          expected: 'Unknown option: --visble',
        },
      ];
      for (const { description, command, words, expected } of PROBLEM_EXAMPLES) {
        it(description, () => {
          const actual = errorOf(parse(command, words, PREFIX));
          expect([firstLine(actual.message), actual.exitCode]).toEqual([expected, 2]);
        });
      }

      it('wraps a list of choices too long for a line under the first line', () => {
        const many = Array.from({ length: 30 }, (_item, index) => `program-${index}`);
        const command = {
          ...verify,
          options: {
            program: {
              long: 'program',
              description: 'One program.',
              value: { kind: 'choice', choices: many },
              placeholder: 'name',
              required: false,
            },
          },
        } as const satisfies Command;
        const { message } = errorOf(parse(command, ['--program', 'x'], PREFIX));
        const [head = '', ...lines] = (message.split('\nUsage:')[0] ?? '').split('\n');
        expect(head).toBe('Invalid --program: x; the choices:');
        expect(lines.length).toBeGreaterThan(1);
        expect(lines.every((line) => line.startsWith('  ') && line.length <= 80)).toBe(true);
        expect(lines.join(' ').replaceAll(/\s+/g, ' ').trim()).toBe(`${many.join(', ')}.`);
      });
    });

    describe('subcommands', () => {
      it('gives the subcommand and its own values', () => {
        const actual = valuesOf(parse(checkStart, ['app', '--software'], PREFIX));
        expect(actual).toEqual({
          options: {},
          subcommand: { name: 'app', options: { software: true }, positionals: {} },
        });
      });
    });

    describe('passed-on words', () => {
      it('start at the first plain word, after which nothing is read', () => {
        const words = ['cli', 'data', 'market-data', 'eodhd', 'fetch', '--stocks', 'KO'];
        const actual = valuesOf(parse(run, words, PREFIX)).subcommand;
        expect(actual).toEqual({
          name: 'cli',
          options: {},
          positionals: {},
          rest: ['data', 'market-data', 'eodhd', 'fetch', '--stocks', 'KO'],
        });
      });

      it('start after an option and its value', () => {
        const words = ['--program', 'support-io-tests', 'Class::function'];
        const actual = valuesOf(parse(testCommand, words, PREFIX));
        expect(actual).toEqual({
          options: {
            program: 'support-io-tests',
            only: undefined,
            scales: undefined,
            visible: false,
            sanitize: false,
            full: false,
          },
          positionals: {},
          rest: ['Class::function'],
        });
      });

      it('start after --, so that options can go to the program, and a second -- goes on', () => {
        const words = ['app', '--', '--flag', '--', 'x'];
        const actual = valuesOf(parse(run, words, PREFIX)).subcommand;
        expect(actual).toEqual({
          name: 'app',
          options: {},
          positionals: {},
          rest: ['--flag', '--', 'x'],
        });
      });

      it('take an option word for the program after --', () => {
        const actual = valuesOf(parse(testCommand, ['--', '-input', 'x.qml'], PREFIX)).rest;
        expect(actual).toEqual(['-input', 'x.qml']);
      });

      it("include the command's own options after their start", () => {
        const actual = valuesOf(parse(testCommand, ['Class::function', '--visible'], PREFIX));
        expect(actual).toMatchObject({
          options: { visible: false },
          rest: ['Class::function', '--visible'],
        });
      });

      it('may start with - alone, a plain word', () => {
        const actual = valuesOf(parse(testCommand, ['-', '--full'], PREFIX)).rest;
        expect(actual).toEqual(['-', '--full']);
      });
    });

    describe('positional arguments', () => {
      it('reads a positional argument with choices', () => {
        const actual = valuesOf(parse(build, ['--sanitize', 'trading-cli'], PREFIX));
        expect(actual).toEqual({
          options: { all: false, sanitize: true },
          positionals: { target: 'trading-cli' },
        });
      });

      it('gives undefined for an optional one not given', () => {
        const actual = valuesOf(parse(build, [], PREFIX)).positionals.target;
        expect(actual).toBeUndefined();
      });

      it('before --, never takes an option word where an argument is due', () => {
        const pair = {
          name: 'pair',
          summary: 'Two words.',
          description: '',
          options: { full: { long: 'full', description: 'All of it.' } },
          arguments: {
            kind: 'positionals',
            positionals: [
              { name: 'first', description: 'One.', value: { kind: 'text' }, required: true },
              { name: 'second', description: 'Two.', value: { kind: 'text' }, required: true },
            ],
          },
        } as const satisfies Command;
        const known = errorOf(parse(pair, ['a', '--full'], PREFIX)).message;
        const unknown = errorOf(parse(pair, ['a', '--fll'], PREFIX)).message;
        const dashed = valuesOf(parse(pair, ['a', '--', '--full'], PREFIX)).positionals;
        expect([firstLine(known), firstLine(unknown), dashed]).toEqual([
          'Options come before the arguments: --full',
          'Unknown option: --fll',
          { first: 'a', second: '--full' },
        ]);
      });

      it('ends the options with -- after an argument too', () => {
        const before = valuesOf(parse(copy, ['--contact=me', '--', 'folder'], PREFIX));
        const after = valuesOf(parse(build, ['trading-cli', '--'], PREFIX));
        expect([before.positionals.folder, after.positionals.target]).toEqual([
          'folder',
          'trading-cli',
        ]);
      });

      it('after --, takes a word that starts with - as an argument', () => {
        const actual = valuesOf(parse(copy, ['--contact=me', '--', '-x'], PREFIX));
        expect(actual.positionals.folder).toBe('-x');
      });
    });

    describe('help', () => {
      interface HelpExample {
        readonly description: string;
        readonly command: Command;
        readonly words: readonly string[];
        readonly expected: string;
      }

      // The help's first line, which is the usage of the command it is for.
      const HELP_EXAMPLES: readonly HelpExample[] = [
        {
          description: 'gives the help for --help',
          command: verify,
          words: ['--help'],
          expected: 'Usage: bin/dev verify [--kind <kind>] [--skip-gpu] [--full]',
        },
        {
          description: 'gives the help for -h after an option',
          command: verify,
          words: ['--kind', 'code', '-h'],
          expected: 'Usage: bin/dev verify [--kind <kind>] [--skip-gpu] [--full]',
        },
        {
          description: 'gives the help for a help option among the options',
          command: verify,
          words: ['--full', '--help', '--skip-gpu'],
          expected: 'Usage: bin/dev verify [--kind <kind>] [--skip-gpu] [--full]',
        },
        {
          description: 'gives the help before the problems among the options',
          command: verify,
          words: ['--bogus', '--kind', 'docs', '--help'],
          expected: 'Usage: bin/dev verify [--kind <kind>] [--skip-gpu] [--full]',
        },
        {
          description: 'gives the help without a required option',
          command: copy,
          words: ['--help'],
          expected: 'Usage: bin/dev copy [--file <path>] --contact <contact> [folder]',
        },
        {
          description: "gives a subcommand's help",
          command: run,
          words: ['cli', '--help'],
          expected: 'Usage: bin/dev run cli [arguments]',
        },
        {
          description: "gives the parent's help before its subcommand",
          command: run,
          words: ['--help'],
          expected: 'Usage: bin/dev run <program> [arguments]',
        },
        {
          description: "gives the command's help after an argument that does not go on",
          command: build,
          words: ['trading-cli', '--help'],
          expected: 'Usage: bin/dev build [--all] [--sanitize] [target]',
        },
        {
          description: "gives the command's help for -h after a positional argument",
          command: integrate,
          words: ['feature-a', '-h'],
          expected: 'Usage: bin/dev integrate [--no-build] <branch>',
        },
      ];
      for (const { description, command, words, expected } of HELP_EXAMPLES) {
        it(description, () => {
          const actual = helpOf(parse(command, words, PREFIX));
          expect(firstLine(actual)).toBe(expected);
        });
      }

      it('gives the same help wherever the help option is', () => {
        const first = helpOf(parse(verify, ['--help'], PREFIX));
        const last = helpOf(parse(verify, ['--full', '-h'], PREFIX));
        expect(last).toBe(first);
      });

      it('takes a help option after -- as an argument', () => {
        const actual = valuesOf(parse(integrate, ['--', '-h'], PREFIX)).positionals.branch;
        expect(actual).toBe('-h');
      });

      it('leaves a help option among the passed-on words to the program', () => {
        const plain = valuesOf(parse(run, ['cli', 'data', '--help'], PREFIX)).subcommand;
        const dashed = valuesOf(parse(run, ['app', '--', '-h'], PREFIX)).subcommand;
        expect([plain, dashed]).toEqual([
          { name: 'cli', options: {}, positionals: {}, rest: ['data', '--help'] },
          { name: 'app', options: {}, positionals: {}, rest: ['-h'] },
        ]);
      });
    });

    describe('throws', () => {
      it('rejects a command that is not a declaration', () => {
        const call = (): void => {
          const command: unknown = undefined;
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          parse(command as Command, [], PREFIX);
        };
        expect(call).toThrow(new Error("'command' must be a command declaration, got undefined"));
      });

      it('names the part of a declaration that does not fit', () => {
        const broken: unknown = { ...verify, options: { kind: { long: 3, description: '' } } };
        const call = (): void => {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          parse(broken as Command, [], PREFIX);
        };
        expect(call).toThrow(
          new Error("'command.options.kind.long' must be a non-empty string, got 3"),
        );
      });

      it('rejects words that are not strings', () => {
        const call = (): void => {
          const words: unknown = [1];
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          parse(verify, words as readonly string[], PREFIX);
        };
        expect(call).toThrow(new Error("'words' must be an array of strings, got [1]"));
      });

      it('rejects a prefix that is not an array', () => {
        const call = (): void => {
          const prefix: unknown = 'bin/dev';
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          parse(verify, [], prefix as readonly string[]);
        };
        expect(call).toThrow(new Error(`'prefix' must be an array of strings, got "bin/dev"`));
      });
    });
  });

  describe('usageError()', () => {
    describe('valid', () => {
      it("gives a command's own error in the form of parse's", () => {
        const actual = usageError(build, PREFIX, '--all builds every target: no target with it.');
        expect(actual).toEqual({
          message:
            '--all builds every target: no target with it.\nUsage: bin/dev build [--all] [--sanitize] [target]',
          exitCode: 2,
        });
      });
    });

    describe('throws', () => {
      it('rejects a problem that is not a string', () => {
        const call = (): void => {
          const problem: unknown = undefined;
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          usageError(build, PREFIX, problem as string);
        };
        expect(call).toThrow(new Error("'problem' must be a string, got undefined"));
      });
    });
  });

  describe('USAGE_EXIT_CODE', () => {
    it('is 2', () => {
      expect(USAGE_EXIT_CODE).toBe(2);
    });
  });
});
