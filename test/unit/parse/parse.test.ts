import { describe, expect, it } from 'vitest';

import type { Command } from '../../../src/declaration';
import type { ParseResult, ParseResultError, Values } from '../../../src/parse';
import { parse, parseWords, USAGE_EXIT_CODE, usageError } from '../../../src/parse/parse';
import { help } from '../../../src/usage';
import {
  build,
  checkStart,
  copy,
  devCommand,
  each,
  exec,
  integrate,
  push,
  pytest,
  run,
  test as testCommand,
  unitTest,
  verify,
} from '../test-commands';

// A program with one command, the command under test.
function programOf<const TCommand extends Command>(command: TCommand) {
  return {
    name: 'bin/dev',
    summary: 'The commands.',
    description: '',
    options: {},
    arguments: {
      kind: 'subcommands',
      placeholder: 'command',
      heading: 'Commands',
      commands: [command],
    },
  } as const;
}

// Reads the command's words after bin/dev and the command's name.
function parseIn<const TCommand extends Command>(command: TCommand, words: readonly string[]) {
  return parse(programOf(command), [command.name, ...words]);
}

function valuesOf<TCommand extends Command>(result: ParseResult<TCommand>): Values<TCommand> {
  if (result.outcome !== 'parsed') {
    throw new Error(`Expected values, got ${JSON.stringify(result)}`);
  }
  return result.values;
}

function subcommandOf<TCommand extends Command>(
  result: ParseResult<ReturnType<typeof programOf<TCommand>>>,
): Values<ReturnType<typeof programOf<TCommand>>>['subcommand'] {
  return valuesOf(result).subcommand;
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

// A command whose option and positional argument take numbers with
// constraints.
const serve = {
  name: 'serve',
  summary: 'Serve the app.',
  description: '',
  options: {
    port: {
      long: 'port',
      description: 'The port to listen on.',
      value: { kind: 'number', integer: true, min: 1, max: 65535 },
      placeholder: 'port',
      required: true,
    },
  },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'runs',
        description: 'How many runs.',
        value: { kind: 'number', integer: true, min: 1 },
        required: false,
      },
    ],
  },
} as const satisfies Command;

describe('parse', () => {
  describe('parse()', () => {
    describe('valid', () => {
      describe('options', () => {
        it('gives false for a flag not given, and undefined for another option', () => {
          const actual = subcommandOf(parseIn(verify, [])).options;
          expect(actual).toEqual({ kind: undefined, skipGpu: false, full: false });
        });

        it('reads a value as the next word or after =', () => {
          const nextWord = subcommandOf(parseIn(verify, ['--kind', 'code'])).options.kind;
          const inline = subcommandOf(parseIn(verify, ['--kind=code'])).options.kind;
          expect([nextWord, inline]).toEqual(['code', 'code']);
        });

        it('reads options in any order among themselves', () => {
          const words = ['--full', '--kind=tooling', '--skip-gpu'];
          const actual = subcommandOf(parseIn(verify, words)).options;
          expect(actual).toEqual({ kind: 'tooling', skipGpu: true, full: true });
        });

        it('splits a list at its commas, without empty or repeated choices', () => {
          const plain = subcommandOf(parseIn(testCommand, ['--only', 'unit,quick'])).options.only;
          const messy = subcommandOf(parseIn(testCommand, ['--only=gpu,,gpu,unit,'])).options.only;
          expect([plain, messy]).toEqual([
            ['unit', 'quick'],
            ['gpu', 'unit'],
          ]);
        });

        it('reads a number', () => {
          const actual = subcommandOf(parseIn(run, ['gallery', '--scale', '1.5'])).subcommand;
          expect(actual).toEqual({
            name: 'gallery',
            options: { scale: 1.5 },
            positionals: {},
            rest: [],
          });
        });

        it('reads numbers in order without repeats', () => {
          const many = subcommandOf(parseIn(testCommand, ['--scales', '1.25,2,1.25']));
          const one = subcommandOf(parseIn(testCommand, ['--scales=2']));
          expect([many.options.scales, one.options.scales]).toEqual([[1.25, 2], [2]]);
        });

        it('reads numbers that meet their constraints', () => {
          const actual = subcommandOf(parseIn(serve, ['--port', '65535', '3']));
          expect(actual).toEqual({
            name: 'serve',
            options: { port: 65535 },
            positionals: { runs: 3 },
          });
        });

        it('takes a free value and a path as they are, also when they start with -', () => {
          const actual = subcommandOf(parseIn(copy, ['--contact', '-me', '--file=a b'])).options;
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
              'Invalid --scale: big; it takes a number.\nUsage: bin/dev run gallery [--scale <scale>] [<arguments>...]',
          },
          {
            description: 'names a number outside its constraints, with what it takes',
            command: serve,
            words: ['--port', '70000'],
            expected:
              'Invalid --port: 70000; it takes a whole number from 1 to 65535.\nUsage: bin/dev serve --port <port> [<runs>]',
          },
          {
            description: 'names a positional number outside its constraints',
            command: serve,
            words: ['--port=80', '0'],
            expected:
              'Invalid runs: 0; it takes a whole number of at least 1.\nUsage: bin/dev serve --port <port> [<runs>]',
          },
          {
            description: 'names a required option that is missing',
            command: copy,
            words: [],
            expected:
              'Missing option: --contact\nUsage: bin/dev copy [--file <path>] --contact <contact> [<folder>]',
          },
          {
            description: 'names an unknown subcommand, with the parent usage, before a help option',
            command: run,
            words: ['tui', '--help'],
            expected: 'Unknown program: tui\nUsage: bin/dev run <program> [<arguments>...]',
          },
          {
            description: "follows a subcommand's problem with its own usage",
            command: checkStart,
            words: ['gallery', '--gpu'],
            expected: 'Unknown option: --gpu\nUsage: bin/dev check-start gallery [--software]',
          },
        ];
        for (const { description, command, words, expected } of ERROR_EXAMPLES) {
          it(description, () => {
            const actual = errorOf(parseIn(command, words));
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
            description: 'reports an unknown option after a positional argument',
            command: integrate,
            words: ['feature-a', '--no-bild'],
            expected: 'Unknown option: --no-bild',
          },
          {
            description: 'reports an option given twice, before and after an argument',
            command: build,
            words: ['--all', 'trading-cli', '--all'],
            expected: '--all is given twice.',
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
            const actual = errorOf(parseIn(command, words));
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
          const { message } = errorOf(parseIn(command, ['--program', 'x']));
          const [head = '', ...lines] = (message.split('\nUsage:')[0] ?? '').split('\n');
          expect(head).toBe('Invalid --program: x; the choices:');
          expect(lines.length).toBeGreaterThan(1);
          expect(lines.every((line) => line.startsWith('  ') && line.length <= 80)).toBe(true);
          expect(lines.join(' ').replaceAll(/\s+/g, ' ').trim()).toBe(`${many.join(', ')}.`);
        });
      });

      describe('width', () => {
        it('wraps the help at the width given', () => {
          const actual = helpOf(parse(devCommand, ['test', '--help'], 60));
          expect(actual.split('\n').slice(0, 2)).toEqual([
            'Usage: bin/dev test [--program <name>]',
            '                    [--only <part>[,<part>...]]',
          ]);
        });

        it("wraps an error's usage at the width given", () => {
          const actual = errorOf(parse(devCommand, ['test', '--bogus'], 60)).message;
          expect(actual.split('\n').slice(0, 3)).toEqual([
            'Unknown option: --bogus',
            'Usage: bin/dev test [--program <name>]',
            '                    [--only <part>[,<part>...]]',
          ]);
        });

        it('wraps a long list of choices at the width given', () => {
          const actual = errorOf(parse(devCommand, ['build', 'x'], 30)).message;
          expect(actual.split('\n').slice(0, 4)).toEqual([
            'Invalid target: x; the choices:',
            '  trading-desktop,',
            '  trading-cli, support-io.',
            'Usage: bin/dev build [--all]',
          ]);
        });
      });

      describe('subcommands', () => {
        it('gives the subcommand and its own values', () => {
          const actual = subcommandOf(parseIn(checkStart, ['app', '--software']));
          expect(actual).toEqual({
            name: 'check-start',
            options: {},
            subcommand: { name: 'app', options: { software: true }, positionals: {} },
          });
        });

        it('reads a program by its declaration, the subcommands nested', () => {
          const actual = parse(devCommand, ['run', 'gallery', '--scale=2', 'x']);
          expect(actual).toEqual({
            outcome: 'parsed',
            values: {
              options: {},
              subcommand: {
                name: 'run',
                options: {},
                subcommand: {
                  name: 'gallery',
                  options: { scale: 2 },
                  positionals: {},
                  rest: ['x'],
                },
              },
            },
          });
        });

        it('gives an option to the level it is given at', () => {
          const remote = {
            name: 'remote',
            summary: 'Remotes.',
            description: '',
            options: { verbose: { long: 'verbose', description: 'More output.' } },
            arguments: {
              kind: 'subcommands',
              placeholder: 'action',
              heading: 'Actions',
              commands: [
                {
                  name: 'add',
                  summary: 'Add a remote.',
                  description: '',
                  options: { fetch: { long: 'fetch', description: 'Fetch it.' } },
                  arguments: {
                    kind: 'positionals',
                    positionals: [
                      {
                        name: 'name',
                        description: 'Its name.',
                        value: { kind: 'text' },
                        required: true,
                      },
                    ],
                  },
                },
              ],
            },
          } as const satisfies Command;
          const given = subcommandOf(parseIn(remote, ['--verbose', 'add', 'origin', '--fetch']));
          const late = errorOf(parseIn(remote, ['add', 'origin', '--verbose'])).message;
          expect([given, firstLine(late)]).toEqual([
            {
              name: 'remote',
              options: { verbose: true },
              subcommand: {
                name: 'add',
                options: { fetch: true },
                positionals: { name: 'origin' },
              },
            },
            'Unknown option: --verbose',
          ]);
        });

        it("gives the program's help, named by the program", () => {
          const actual = helpOf(parse(devCommand, ['-h']));
          expect(firstLine(actual)).toBe('Usage: bin/dev <command> [<arguments>...]');
        });
      });

      describe('passed-on words', () => {
        it('start at the first plain word, after which nothing is read', () => {
          const words = ['cli', 'data', 'market-data', 'eodhd', 'fetch', '--stocks', 'KO'];
          const actual = subcommandOf(parseIn(run, words)).subcommand;
          expect(actual).toEqual({
            name: 'cli',
            options: {},
            positionals: {},
            rest: ['data', 'market-data', 'eodhd', 'fetch', '--stocks', 'KO'],
          });
        });

        it('start after an option and its value', () => {
          const words = ['--program', 'support-io-tests', 'Class::function'];
          const actual = subcommandOf(parseIn(testCommand, words));
          expect(actual).toEqual({
            name: 'test',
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
          const actual = subcommandOf(parseIn(run, words)).subcommand;
          expect(actual).toEqual({
            name: 'app',
            options: {},
            positionals: {},
            rest: ['--flag', '--', 'x'],
          });
        });

        it('take an option word for the program after --', () => {
          const actual = subcommandOf(parseIn(testCommand, ['--', '-input', 'x.qml'])).rest;
          expect(actual).toEqual(['-input', 'x.qml']);
        });

        it("include the command's own options after their start", () => {
          const actual = subcommandOf(parseIn(testCommand, ['Class::function', '--visible']));
          expect(actual).toMatchObject({
            options: { visible: false },
            rest: ['Class::function', '--visible'],
          });
        });

        it('read options before the positional arguments', () => {
          const words = ['--user', 'me', '--verbose', 'dev', 'node', 'app.js'];
          const actual = subcommandOf(parseIn(exec, words));
          expect(actual).toEqual({
            name: 'exec',
            options: { verbose: true, user: 'me' },
            positionals: { environment: 'dev' },
            rest: ['node', 'app.js'],
          });
        });

        it('start with an option word right after the positional arguments', () => {
          const words = ['dev', '--verbose', '-h', 'node'];
          const actual = subcommandOf(parseIn(exec, words));
          expect(actual).toMatchObject({
            options: { verbose: false },
            rest: ['--verbose', '-h', 'node'],
          });
        });

        it('start at the first word after the positional arguments, option words included', () => {
          const words = ['dev', 'node', '--verbose', '--', '-h'];
          const actual = subcommandOf(parseIn(exec, words));
          expect(actual).toMatchObject({
            options: { verbose: false },
            rest: ['node', '--verbose', '--', '-h'],
          });
        });

        it('start after -- once the positional arguments are given', () => {
          const actual = subcommandOf(parseIn(exec, ['dev', '--', '--verbose']));
          expect(actual).toMatchObject({ options: { verbose: false }, rest: ['--verbose'] });
        });

        it('pass on a second -- after the one that marks their start', () => {
          const actual = subcommandOf(parseIn(exec, ['dev', '--', '--'])).rest;
          expect(actual).toEqual(['--']);
        });

        it('leave an optional positional argument unset after --', () => {
          const actual = subcommandOf(parseIn(pytest, ['--', '-x']));
          expect(actual).toEqual({
            name: 'pytest',
            options: {},
            positionals: { target: undefined, speed: undefined },
            rest: ['-x'],
          });
        });

        it('keep a positional argument given before --, and leave the next unset', () => {
          const actual = subcommandOf(parseIn(pytest, ['core', '--', 'fast', '--', 'y']));
          expect(actual).toMatchObject({
            positionals: { target: 'core', speed: undefined },
            rest: ['fast', '--', 'y'],
          });
        });

        it('pass on a word after -- that the positional argument would refuse', () => {
          const actual = subcommandOf(parseIn(pytest, ['--', 'other']));
          expect(actual).toMatchObject({ positionals: { target: undefined }, rest: ['other'] });
        });

        it('leave a required positional argument missing after --', () => {
          const actual = errorOf(parseIn(exec, ['--', 'dev']));
          expect(actual.message).toMatch(/^No environment given\./);
        });

        it('may start with - alone, a plain word', () => {
          const actual = subcommandOf(parseIn(testCommand, ['-', '--full'])).rest;
          expect(actual).toEqual(['-', '--full']);
        });

        it('read required ones as the others', () => {
          const plain = subcommandOf(parseIn(each, ['--only', 'cli', 'git', 'status'])).rest;
          const dashed = subcommandOf(parseIn(each, ['--', '--version'])).rest;
          expect([plain, dashed]).toEqual([['git', 'status'], ['--version']]);
        });

        it('are missing when required and none is given', () => {
          const actual = errorOf(parseIn(each, ['--only', 'cli']));
          expect(actual).toEqual({
            outcome: 'error',
            message: 'No command given.\nUsage: bin/dev each [--only <names>] <command>...',
            exitCode: 2,
          });
        });

        it('are missing when required and none follows --', () => {
          const actual = errorOf(parseIn(each, ['--']));
          expect(firstLine(actual.message)).toBe('No command given.');
        });
      });

      describe('positional arguments', () => {
        it('reads a positional argument with choices', () => {
          const actual = subcommandOf(parseIn(build, ['--sanitize', 'trading-cli']));
          expect(actual).toEqual({
            name: 'build',
            options: { all: false, sanitize: true },
            positionals: { target: 'trading-cli' },
          });
        });

        it('gives undefined for an optional one not given', () => {
          const actual = subcommandOf(parseIn(build, [])).positionals.target;
          expect(actual).toBeUndefined();
        });

        it('reads options before, between and after the positional arguments', () => {
          const pair = {
            name: 'pair',
            summary: 'Two words.',
            description: '',
            options: {
              full: { long: 'full', description: 'All of it.' },
              tag: {
                long: 'tag',
                description: 'A tag.',
                value: { kind: 'text' },
                placeholder: 'tag',
                required: false,
              },
            },
            arguments: {
              kind: 'positionals',
              positionals: [
                { name: 'first', description: 'One.', value: { kind: 'text' }, required: true },
                { name: 'second', description: 'Two.', value: { kind: 'text' }, required: true },
              ],
            },
          } as const satisfies Command;
          const expected = {
            name: 'pair',
            options: { full: true, tag: 'x' },
            positionals: { first: 'a', second: 'b' },
          };
          const before = subcommandOf(parseIn(pair, ['--full', '--tag', 'x', 'a', 'b']));
          const between = subcommandOf(parseIn(pair, ['a', '--tag=x', '--full', 'b']));
          const after = subcommandOf(parseIn(pair, ['a', 'b', '--full', '--tag', 'x']));
          expect([before, between, after]).toEqual([expected, expected, expected]);
        });

        it('takes an option word after -- as a positional argument', () => {
          const actual = subcommandOf(parseIn(copy, ['--contact=me', '--', '--file'])).positionals;
          expect(actual).toEqual({ folder: '--file' });
        });

        it('ends the options with -- after an argument too', () => {
          const before = subcommandOf(parseIn(copy, ['--contact=me', '--', 'folder']));
          const after = subcommandOf(parseIn(build, ['trading-cli', '--']));
          expect([before.positionals.folder, after.positionals.target]).toEqual([
            'folder',
            'trading-cli',
          ]);
        });

        it('after --, takes a word that starts with - as an argument', () => {
          const actual = subcommandOf(parseIn(copy, ['--contact=me', '--', '-x']));
          expect(actual.positionals.folder).toBe('-x');
        });
      });

      describe('repeating positional arguments', () => {
        const scale = {
          name: 'scale',
          summary: 'Scale numbers.',
          description: '',
          options: {},
          arguments: {
            kind: 'positionals',
            positionals: [
              {
                name: 'factor',
                description: 'A factor.',
                value: { kind: 'number' },
                required: true,
                repeating: true,
              },
            ],
          },
        } as const satisfies Command;
        const requiredUnitTest = {
          ...unitTest,
          arguments: {
            ...unitTest.arguments,
            positionals: [{ ...unitTest.arguments.positionals[0], required: true }],
          },
        } as const satisfies Command;
        const groups = {
          name: 'groups',
          summary: 'Name groups of parts.',
          description: '',
          options: {},
          arguments: {
            kind: 'positionals',
            positionals: [
              {
                name: 'group',
                description: 'A group of parts.',
                value: { kind: 'list', choices: ['a', 'b', 'c'] },
                required: true,
                repeating: true,
              },
            ],
          },
        } as const satisfies Command;
        const sizes = {
          name: 'sizes',
          summary: 'Name sets of sizes.',
          description: '',
          options: {},
          arguments: {
            kind: 'positionals',
            positionals: [
              {
                name: 'size',
                description: 'A set of sizes.',
                value: { kind: 'numbers' },
                required: true,
                repeating: true,
              },
            ],
          },
        } as const satisfies Command;

        it('reads each word after the positional arguments before it as a value', () => {
          const words = ['origin', 'feature-a', 'feature-b'];
          const actual = subcommandOf(parseIn(push, words)).positionals;
          expect(actual).toEqual({ remote: 'origin', branch: ['feature-a', 'feature-b'] });
        });

        it('reads each word as a value of its kind', () => {
          const actual = subcommandOf(parseIn(scale, ['2', '1.5', '--', '-0.25'])).positionals;
          expect(actual).toEqual({ factor: [2, 1.5, -0.25] });
        });

        it('drops repeated values, keeping the order first seen', () => {
          const actual = subcommandOf(
            parseIn(unitTest, ['web', 'core', 'web', 'cli', 'core']),
          ).positionals;
          expect(actual).toEqual({ unit: ['web', 'core', 'cli'] });
        });

        it('drops a repeated list, comparing its choices in order', () => {
          const actual = subcommandOf(
            parseIn(groups, ['a,b', 'c', 'a,b', 'b,a', 'c,c']),
          ).positionals;
          expect(actual).toEqual({ group: [['a', 'b'], ['c'], ['b', 'a']] });
        });

        it('drops repeated numbers, comparing them in order', () => {
          const actual = subcommandOf(parseIn(sizes, ['1,2', '3', '1,2.0', '2,1'])).positionals;
          expect(actual).toEqual({ size: [[1, 2], [3], [2, 1]] });
        });

        it('gives an empty array for an optional one not given', () => {
          const actual = subcommandOf(parseIn(unitTest, []));
          expect(actual).toEqual({
            name: 'unit-test',
            options: { full: false },
            positionals: { unit: [] },
            rest: [],
          });
        });

        it('reads options before, among and after its words', () => {
          const expected = {
            name: 'push',
            options: { force: true },
            positionals: { remote: 'origin', branch: ['a', 'b'] },
          };
          const before = subcommandOf(parseIn(push, ['--force', 'origin', 'a', 'b']));
          const among = subcommandOf(parseIn(push, ['origin', 'a', '--force', 'b']));
          const after = subcommandOf(parseIn(push, ['origin', 'a', 'b', '--force']));
          expect([before, among, after]).toEqual([expected, expected, expected]);
        });

        it('takes words that start with - after -- in a command without passed-on words', () => {
          const actual = subcommandOf(parseIn(push, ['origin', '--', '-a', '--force'])).positionals;
          expect(actual).toEqual({ remote: 'origin', branch: ['-a', '--force'] });
        });

        it('takes every plain word up to --, after which the words are passed on', () => {
          const words = ['core', '--full', 'cli', '--', '-x', 'web', '--'];
          const actual = subcommandOf(parseIn(unitTest, words));
          expect(actual).toEqual({
            name: 'unit-test',
            options: { full: true },
            positionals: { unit: ['core', 'cli'] },
            rest: ['-x', 'web', '--'],
          });
        });

        it('passes on every word after -- given before its values', () => {
          const actual = subcommandOf(parseIn(unitTest, ['--', 'core', '-x']));
          expect(actual).toMatchObject({ positionals: { unit: [] }, rest: ['core', '-x'] });
        });

        it('passes on nothing without --', () => {
          const actual = subcommandOf(parseIn(unitTest, ['core', 'cli'])).rest;
          expect(actual).toEqual([]);
        });

        it("gives the command's help for -h among its values", () => {
          const actual = helpOf(parseIn(unitTest, ['core', '-h', 'cli']));
          expect(firstLine(actual)).toBe(
            'Usage: bin/dev unit-test [--full] [<unit>...] [-- <pytest options>...]',
          );
        });

        interface Example {
          readonly description: string;
          readonly command: Command;
          readonly words: readonly string[];
          readonly expected: string;
        }

        // The problem, the first line of the message.
        const EXAMPLES: readonly Example[] = [
          {
            description: 'checks each word against the choices',
            command: unitTest,
            words: ['core', 'gui'],
            expected: 'Invalid unit: gui; the choices: core, cli, web.',
          },
          {
            description: 'checks each word as a number',
            command: scale,
            words: ['2', 'big'],
            expected: 'Invalid factor: big; it takes a number.',
          },
          {
            description: 'needs a value for a required one',
            command: push,
            words: ['origin', '--force'],
            expected: 'No branch given.',
          },
          {
            description: 'needs a value for a required one before -- that starts passed-on words',
            command: requiredUnitTest,
            words: ['--', 'core'],
            expected: 'No unit given.',
          },
          {
            description: 'reads an option word before -- as an option of the command',
            command: unitTest,
            words: ['core', '-x'],
            expected: 'Unknown option: -x',
          },
        ];
        for (const { description, command, words, expected } of EXAMPLES) {
          it(description, () => {
            const actual = errorOf(parseIn(command, words));
            expect([firstLine(actual.message), actual.exitCode]).toEqual([expected, 2]);
          });
        }
      });

      describe('a command given without its subcommand', () => {
        const gated = {
          name: 'gated',
          summary: 'A group with a required option.',
          description: 'Run in an environment.',
          epilogue: 'Pick one.',
          options: {
            env: {
              long: 'env',
              placeholder: 'env',
              description: 'The environment.',
              value: { kind: 'text' },
              required: true,
            },
          },
          arguments: {
            kind: 'subcommands',
            placeholder: 'action',
            heading: 'Actions',
            commands: [verify],
          },
        } as const;

        it('gives its full help as an error whose problem is a missing subcommand, with the usage exit code', () => {
          const actual = parse(devCommand, []);
          expect(actual).toStrictEqual({
            outcome: 'error',
            message: help(devCommand, [], 80),
            exitCode: USAGE_EXIT_CODE,
            problem: { kind: 'missing-subcommand' },
          });
        });

        it('gives the help of the nested command that lacks its subcommand', () => {
          const actual = parseIn(run, []);
          expect(actual).toStrictEqual({
            outcome: 'error',
            message: help(run, ['bin/dev'], 80),
            exitCode: 2,
            problem: { kind: 'missing-subcommand' },
          });
        });

        it('gives the help wrapped at the width given', () => {
          const actual = parse(devCommand, [], 40);
          expect(actual).toStrictEqual({
            outcome: 'error',
            message: help(devCommand, [], 40),
            exitCode: 2,
            problem: { kind: 'missing-subcommand' },
          });
        });

        it('gives the help when the options before it are given', () => {
          const actual = errorOf(parseIn(gated, ['--env', 'dev']));
          expect(actual).toStrictEqual({
            outcome: 'error',
            message: help(gated, ['bin/dev'], 80),
            exitCode: 2,
            problem: { kind: 'missing-subcommand' },
          });
        });

        interface Example {
          readonly description: string;
          readonly command: Command;
          readonly words: readonly string[];
          readonly expected: string;
        }
        // Other problems are reported with the usage, without a problem.
        const EXAMPLES: readonly Example[] = [
          {
            description: 'still reports a missing required option of the command first',
            command: gated,
            words: [],
            expected: 'Missing option: --env',
          },
          {
            description: 'reports an unknown option as a problem',
            command: gated,
            words: ['--env', 'dev', '--bogus'],
            expected: 'Unknown option: --bogus',
          },
          {
            description: 'reports an unknown subcommand as a problem',
            command: run,
            words: ['tui'],
            expected: 'Unknown program: tui',
          },
          {
            description: 'reports an option that needs a value as a problem',
            command: gated,
            words: ['--env'],
            expected: '--env needs a value.',
          },
        ];
        for (const { description, command, words, expected } of EXAMPLES) {
          it(description, () => {
            const actual = errorOf(parseIn(command, words));
            expect([firstLine(actual.message), 'problem' in actual]).toEqual([expected, false]);
          });
        }

        it('keeps the help option its own outcome', () => {
          const actual = helpOf(parseIn(run, ['--help']));
          expect(actual).toBe(help(run, ['bin/dev'], 80));
        });
      });

      describe('a missing positional argument', () => {
        const pair = {
          name: 'pair',
          summary: 'Two words.',
          description: '',
          options: {
            full: { long: 'full', description: 'All of it.' },
            tag: {
              long: 'tag',
              description: 'A tag.',
              value: { kind: 'text' },
              placeholder: 'tag',
              required: true,
            },
          },
          arguments: {
            kind: 'positionals',
            positionals: [
              { name: 'first', description: 'One.', value: { kind: 'text' }, required: true },
              { name: 'second', description: 'Two.', value: { kind: 'text' }, required: true },
            ],
          },
        } as const satisfies Command;

        interface Example {
          readonly description: string;
          readonly command: Command;
          readonly words: readonly string[];
          readonly expected: string;
          readonly name: string;
        }
        const EXAMPLES: readonly Example[] = [
          {
            description: 'is named by the problem',
            command: integrate,
            words: [],
            expected: 'No branch given.',
            name: 'branch',
          },
          {
            description: 'is named by the problem when options are given',
            command: integrate,
            words: ['--no-build'],
            expected: 'No branch given.',
            name: 'branch',
          },
          {
            description: 'is named by the problem when words are passed on after --',
            command: exec,
            words: ['--', 'ls', '-l'],
            expected: 'No environment given.',
            name: 'environment',
          },
          {
            description: 'is the first of several that are missing',
            command: pair,
            words: ['--tag', 'x'],
            expected: 'No first given.',
            name: 'first',
          },
          {
            description: 'is the second when only the first is given',
            command: pair,
            words: ['--tag', 'x', 'a'],
            expected: 'No second given.',
            name: 'second',
          },
        ];
        for (const { description, command, words, expected, name } of EXAMPLES) {
          it(description, () => {
            const actual = errorOf(parseIn(command, words));
            expect([firstLine(actual.message), actual.exitCode, actual.problem]).toEqual([
              expected,
              2,
              { kind: 'missing-positional', name },
            ]);
          });
        }

        it('reports the problem and the usage, with exit code 2', () => {
          const actual = errorOf(parseIn(integrate, []));
          expect(actual).toStrictEqual({
            outcome: 'error',
            message: 'No branch given.\nUsage: bin/dev integrate [--no-build] <branch>',
            exitCode: 2,
            problem: { kind: 'missing-positional', name: 'branch' },
          });
        });

        it('is not named when the required passed-on words are missing too', () => {
          const needsBoth = {
            name: 'needs-both',
            summary: 'Both.',
            description: '',
            options: {},
            arguments: {
              kind: 'positionals',
              positionals: [
                { name: 'app', description: 'The app.', value: { kind: 'text' }, required: true },
              ],
              rest: { placeholder: 'arguments', description: 'Passed on.', required: true },
            },
          } as const satisfies Command;
          const actual = errorOf(parseIn(needsBoth, []));
          expect([firstLine(actual.message), 'problem' in actual]).toEqual([
            'No app given.',
            false,
          ]);
        });

        interface OtherExample {
          readonly description: string;
          readonly command: Command;
          readonly words: readonly string[];
          readonly expected: string;
        }
        const OTHER_EXAMPLES: readonly OtherExample[] = [
          {
            description: 'is not named with an unknown option',
            command: integrate,
            words: ['--bogus'],
            expected: 'Unknown option: --bogus',
          },
          {
            description: 'is not named with a missing required option, which comes first',
            command: pair,
            words: [],
            expected: 'Missing option: --tag',
          },
          {
            description: 'is not named with an option that needs a value',
            command: pair,
            words: ['--tag'],
            expected: '--tag needs a value.',
          },
          {
            description: 'is not named for the required words that a command passes on',
            command: each,
            words: [],
            expected: 'No command given.',
          },
        ];
        for (const { description, command, words, expected } of OTHER_EXAMPLES) {
          it(description, () => {
            const actual = errorOf(parseIn(command, words));
            expect([firstLine(actual.message), 'problem' in actual]).toEqual([expected, false]);
          });
        }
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
            expected: 'Usage: bin/dev copy [--file <path>] --contact <contact> [<folder>]',
          },
          {
            description: "gives a subcommand's help",
            command: run,
            words: ['cli', '--help'],
            expected: 'Usage: bin/dev run cli [<arguments>...]',
          },
          {
            description: "gives the parent's help before its subcommand",
            command: run,
            words: ['--help'],
            expected: 'Usage: bin/dev run <program> [<arguments>...]',
          },
          {
            description: "gives the command's help after an argument that does not go on",
            command: build,
            words: ['trading-cli', '--help'],
            expected: 'Usage: bin/dev build [--all] [--sanitize] [<target>]',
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
            const actual = helpOf(parseIn(command, words));
            expect(firstLine(actual)).toBe(expected);
          });
        }

        it('gives the help for -h before the positional arguments of a command that passes words on', () => {
          const actual = helpOf(parseIn(exec, ['-h', 'dev', 'node']));
          expect(firstLine(actual)).toBe(
            'Usage: bin/dev exec [--verbose] [--user <user>] <environment> [<program>...]',
          );
        });

        it('gives the same help wherever the help option is', () => {
          const first = helpOf(parseIn(verify, ['--help']));
          const last = helpOf(parseIn(verify, ['--full', '-h']));
          expect(last).toBe(first);
        });

        it('takes a help option after -- as an argument', () => {
          const actual = subcommandOf(parseIn(integrate, ['--', '-h'])).positionals.branch;
          expect(actual).toBe('-h');
        });

        it('leaves a help option to the program after a positional value that cannot be read', () => {
          const actual = errorOf(parseIn(exec, ['staging', '--help']));
          expect(firstLine(actual.message)).toBe(
            'Invalid environment: staging; the choices: dev, prod.',
          );
        });

        it('gives the help after an option given again without its value, also when its first value cannot be read', () => {
          const valid = helpOf(parseIn(verify, ['--kind=code', '--kind', '-h']));
          const unreadable = helpOf(parseIn(verify, ['--kind=docs', '--kind', '-h']));
          expect(unreadable).toBe(valid);
        });

        it('leaves a help option among the passed-on words to the program', () => {
          const plain = subcommandOf(parseIn(run, ['cli', 'data', '--help'])).subcommand;
          const dashed = subcommandOf(parseIn(run, ['app', '--', '-h'])).subcommand;
          expect([plain, dashed]).toEqual([
            { name: 'cli', options: {}, positionals: {}, rest: ['data', '--help'] },
            { name: 'app', options: {}, positionals: {}, rest: ['-h'] },
          ]);
        });
      });
    });

    describe('throws', () => {
      it('throws for a width that is not a positive integer', () => {
        const call = (): void => {
          parse(devCommand, [], 1.5);
        };
        expect(call).toThrow(new Error("'width' must be a positive integer, got 1.5"));
      });

      it('rejects a command that is not a declaration', () => {
        const call = (): void => {
          const command: unknown = undefined;
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          parse(command as Command, []);
        };
        expect(call).toThrow(new Error("'command' must be a command declaration, got undefined"));
      });

      it('names the part of a declaration that does not fit', () => {
        const broken: unknown = { ...verify, options: { kind: { long: 3, description: '' } } };
        const call = (): void => {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          parse(broken as Command, []);
        };
        expect(call).toThrow(
          new Error("'command.options.kind.long' must be a non-empty string, got 3"),
        );
      });

      it('rejects words that are not strings', () => {
        const call = (): void => {
          const words: unknown = [1];
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          parse(verify, words as readonly string[]);
        };
        expect(call).toThrow(new Error("'words' must be an array of strings, got [1]"));
      });
    });
  });

  describe('parseWords()', () => {
    describe('valid', () => {
      it('gives the values of words that read, as parse() does', () => {
        const actual = parseWords(programOf(verify), ['verify', '--full'], 80);
        expect(actual).toEqual({
          outcome: 'parsed',
          values: {
            options: {},
            subcommand: {
              name: 'verify',
              options: { kind: undefined, skipGpu: false, full: true },
              positionals: {},
            },
          },
        });
      });

      it('gives the help of the command asked for, wrapped at the width given', () => {
        const actual = parseWords(programOf(verify), ['verify', '--help'], 30);
        expect(helpOf(actual)).toBe(help(verify, ['bin/dev'], 30));
      });

      it('gives a problem as an error with the usage of its command and the usage exit code', () => {
        const actual = parseWords(programOf(verify), ['verify', '--nope'], 80);
        expect(actual).toEqual({
          outcome: 'error',
          message:
            'Unknown option: --nope\nUsage: bin/dev verify [--kind <kind>] [--skip-gpu] [--full]',
          exitCode: 2,
        });
      });
    });
  });

  describe('usageError()', () => {
    describe('valid', () => {
      it('wraps the usage at the width given', () => {
        const actual = usageError(build, ['bin/dev'], 'No target.', 30);
        expect(actual.message).toBe(
          [
            'No target.',
            'Usage: bin/dev build [--all]',
            '                     [--sanitize]',
            '                     [<target>]',
          ].join('\n'),
        );
      });

      it("gives a command's own error in the form of parse's", () => {
        const actual = usageError(
          build,
          ['bin/dev'],
          '--all builds every target: no target with it.',
        );
        expect(actual).toEqual({
          message:
            '--all builds every target: no target with it.\nUsage: bin/dev build [--all] [--sanitize] [<target>]',
          exitCode: 2,
        });
      });
    });

    describe('throws', () => {
      it('rejects a problem that is not a string', () => {
        const call = (): void => {
          const problem: unknown = undefined;
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          usageError(build, ['bin/dev'], problem as string);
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
