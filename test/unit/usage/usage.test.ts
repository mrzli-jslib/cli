import { describe, expect, it } from 'vitest';

import type { Command } from '../../../src/declaration';
import { help, helpText, usage, usageText } from '../../../src/usage/usage';
import {
  build,
  checkStart,
  copy,
  devCommand,
  each,
  exec,
  push,
  run,
  test as testCommand,
  unitTest,
  verify,
} from '../test-commands';

// A command with no options and no arguments.
const bare: Command = {
  name: 'bare',
  summary: 'Bare.',
  description: 'Bare.',
  options: {},
  arguments: { kind: 'positionals', positionals: [] },
};

describe('usage', () => {
  describe('usage()', () => {
    describe('valid', () => {
      it('puts flags and optional options in brackets', () => {
        const actual = usage(verify, ['bin/dev']);
        expect(actual).toBe('Usage: bin/dev verify [--kind <kind>] [--skip-gpu] [--full]');
      });

      it('puts a required option without brackets', () => {
        const actual = usage(copy, ['bin/dev']);
        expect(actual).toBe('Usage: bin/dev copy [--file <path>] --contact <contact> [<folder>]');
      });

      it('shows a list and the passed-on words, wrapped at 80 columns under the first option', () => {
        const actual = usage(testCommand, ['bin/dev']);
        expect(actual).toBe(
          [
            'Usage: bin/dev test [--program <name>] [--only <part>[,<part>...]]',
            '                    [--scales <scale>[,<scale>...]] [--visible] [--sanitize]',
            '                    [--full] [<test arguments>...]',
          ].join('\n'),
        );
      });

      it('wraps at the width given', () => {
        const actual = usage(testCommand, ['bin/dev'], 60);
        expect(actual).toBe(
          [
            'Usage: bin/dev test [--program <name>]',
            '                    [--only <part>[,<part>...]]',
            '                    [--scales <scale>[,<scale>...]]',
            '                    [--visible] [--sanitize] [--full]',
            '                    [<test arguments>...]',
          ].join('\n'),
        );
      });

      it('shows the subcommands', () => {
        const actual = usage(run, ['bin/dev']);
        expect(actual).toBe('Usage: bin/dev run <program> [<arguments>...]');
      });

      it('shows a subcommand under its parent', () => {
        const actual = usage(run.arguments.commands[1], ['bin/dev', 'run']);
        expect(actual).toBe('Usage: bin/dev run gallery [--scale <scale>] [<arguments>...]');
      });

      it('puts a required positional argument in angle brackets, an optional one in square ones', () => {
        const actual = usage(build, ['bin/dev']);
        expect(actual).toBe('Usage: bin/dev build [--all] [--sanitize] [<target>]');
      });

      it('marks a required repeating positional argument with ...', () => {
        const actual = usage(push, ['bin/dev']);
        expect(actual).toBe('Usage: bin/dev push [--force] <remote> <branch>...');
      });

      it('marks required passed-on words with angle brackets and ...', () => {
        const actual = usage(each, ['bin/dev']);
        expect(actual).toBe('Usage: bin/dev each [--only <names>] <command>...');
      });

      it('puts an optional repeating positional argument in square brackets', () => {
        const actual = usage(unitTest, ['bin/dev']);
        expect(actual).toBe(
          'Usage: bin/dev unit-test [--full] [<unit>...] [-- <pytest options>...]',
        );
      });

      it('puts required passed-on words after -- when the last positional argument repeats', () => {
        const command = {
          ...unitTest,
          arguments: {
            ...unitTest.arguments,
            rest: {
              placeholder: 'pytest options',
              description: 'The options of pytest.',
              required: true,
            },
          },
        } as const;
        const actual = usage(command, ['bin/dev']);
        expect(actual).toBe('Usage: bin/dev unit-test [--full] [<unit>...] -- <pytest options>...');
      });
    });

    describe('throws', () => {
      it('throws for a prefix that is not an array of strings', () => {
        const prefix: unknown = ['bin/dev', 2];
        const call = (): void => {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          usage(verify, prefix as readonly string[]);
        };
        expect(call).toThrow(new Error(`'prefix' must be an array of strings, got ["bin/dev",2]`));
      });
    });
  });

  describe('help()', () => {
    describe('valid', () => {
      it('gives the usage, the prose, the arguments and the options with the help option', () => {
        const actual = help(build, ['bin/dev']);
        expect(actual).toBe(
          [
            'Usage: bin/dev build [--all] [--sanitize] [<target>]',
            'Build the app or another target.',
            '',
            'Arguments:',
            '  [<target>]  The target to build.',
            '',
            'Options:',
            '  --all       Build every target.',
            '  --sanitize  Build with the sanitizers.',
            '  -h, --help  Show this help.',
          ].join('\n'),
        );
      });

      it('lists the subcommands under their heading, by their summaries', () => {
        const actual = help(checkStart, ['bin/dev']);
        expect(actual).toBe(
          [
            'Usage: bin/dev check-start <program> [<arguments>...]',
            'Build the program and start it invisibly.',
            '',
            'Programs:',
            '  app      The application.',
            '  gallery  The gallery.',
            '',
            'Options:',
            '  -h, --help  Show this help.',
          ].join('\n'),
        );
      });

      it('leaves out an empty prose and an empty list of arguments', () => {
        const actual = help(checkStart.arguments.commands[0], ['bin/dev', 'check-start']);
        expect(actual).toBe(
          [
            'Usage: bin/dev check-start app [--software]',
            '',
            'Options:',
            "  --software  Use Mesa's software renderer.",
            '  -h, --help  Show this help.',
          ].join('\n'),
        );
      });

      it('lists the passed-on words with the rule for where they start, and a wide name on a line of its own', () => {
        const actual = help(testCommand, ['bin/dev']);
        expect(actual).toContain(
          [
            'Arguments:',
            '  [<test arguments>...]  Go to the test programs. They start at the first plain',
            '                         word, or after --, and go on as they are, -- and the',
            "                         command's options included.",
            '',
            'Options:',
            '  --program <name>  Run one test program.',
            '  --only <part>[,<part>...]',
            '                    Run the named parts.',
          ].join('\n'),
        );
      });

      it('says that the passed-on words start after the positional arguments', () => {
        const actual = help(exec, ['bin/dev']);
        expect(actual).toContain(
          [
            '  <environment>   The environment.',
            '  [<program>...]  The program and its arguments. They start at the first word',
            '                  after the positional arguments, also one that starts with -,',
            '                  except a -- there, which only marks their start. A -- given',
            '                  earlier starts them right after it, and leaves the positional',
            '                  arguments not yet given unset, or missing if required. They go',
            "                  on as they are, -- and the command's options included.",
          ].join('\n'),
        );
      });

      it('lists required passed-on words in their form', () => {
        const actual = help(each, ['bin/dev']);
        expect(actual).toContain(
          [
            'Arguments:',
            '  <command>...  The command to run. They start at the first plain word, or after',
            "                --, and go on as they are, -- and the command's options",
            '                included.',
          ].join('\n'),
        );
      });

      it('says that the passed-on words start after -- when the last positional argument repeats', () => {
        const actual = help(unitTest, ['bin/dev']);
        expect(actual).toContain(
          [
            'Arguments:',
            '  [<unit>...]               A unit to test.',
            '  [-- <pytest options>...]  The options of pytest. They start after --, as the',
            '                            last positional argument takes every plain word',
            '                            before it. The positional arguments not given before',
            '                            -- stay unset or empty, or missing if required. They',
            "                            go on as they are, -- and the command's options",
            '                            included.',
          ].join('\n'),
        );
      });

      it('keeps the lines of a description of several lines aligned', () => {
        const command = {
          ...verify,
          options: { full: { long: 'full', description: 'Also show\nthe whole output.' } },
        };
        const expected = [
          'Options:',
          '  --full      Also show',
          '              the whole output.',
          '  -h, --help  Show this help.',
        ];
        const actual = help(command, ['bin/dev']);
        expect(actual.split('\n').slice(-expected.length)).toEqual(expected);
      });

      it('puts the epilogue after the lists, and leaves out a hidden command', () => {
        const actual = help(devCommand, []);
        const expected = [
          'Options:',
          '  -h, --help  Show this help.',
          '',
          'bin/dev <command> --help describes a command.',
        ];
        expect(actual.split('\n').slice(-expected.length)).toEqual(expected);
        expect(actual).not.toContain('secret');
      });

      it('wraps a long line of a description under its column, keeping its indent', () => {
        const command = {
          ...verify,
          options: {
            full: {
              long: 'full',
              description: `Show the whole output, which is long enough to wrap at eighty columns.
  An indented line that is long enough to wrap as well, under its own indent.`,
            },
          },
        };
        const expected = [
          'Options:',
          '  --full      Show the whole output, which is long enough to wrap at eighty',
          '              columns.',
          '                An indented line that is long enough to wrap as well, under its',
          '                own indent.',
          '  -h, --help  Show this help.',
        ];
        const actual = help(command, ['bin/dev']);
        expect(actual.split('\n').slice(-expected.length)).toEqual(expected);
      });

      it("wraps the command's prose at 80 columns, keeping each line's indent", () => {
        const words = 'a list of names that is long enough to wrap at eighty columns';
        const command = {
          ...verify,
          description: `Run the checks:\n    ${words} ${words}`,
          epilogue: `The end of the help, ${words} ${words}.`,
        };
        const actual = help(command, ['bin/dev']);
        expect(actual).toContain(
          [
            'Run the checks:',
            '    a list of names that is long enough to wrap at eighty columns a list of',
            '    names that is long enough to wrap at eighty columns',
          ].join('\n'),
        );
        const expected = [
          'The end of the help, a list of names that is long enough to wrap at eighty',
          'columns a list of names that is long enough to wrap at eighty columns.',
        ];
        expect(actual.split('\n').slice(-expected.length)).toEqual(expected);
      });

      it('wraps the prose and the lists at the width given', () => {
        const command = {
          ...verify,
          description: 'Run the checks for the kind of change, as the project requires.',
          options: {
            full: { long: 'full', description: 'Also show the whole output of each check.' },
          },
        };
        const actual = help(command, ['bin/dev'], 50);
        expect(actual).toBe(
          [
            'Usage: bin/dev verify [--full]',
            'Run the checks for the kind of change, as the',
            'project requires.',
            '',
            'Options:',
            '  --full      Also show the whole output of each',
            '              check.',
            '  -h, --help  Show this help.',
          ].join('\n'),
        );
      });

      it('keeps at least 30 columns for a description at a narrow width', () => {
        const command = {
          ...verify,
          options: {
            full: { long: 'full', description: 'Also show the whole output of each check.' },
          },
        };
        const expected = [
          'Options:',
          '  --full      Also show the whole output of',
          '              each check.',
          '  -h, --help  Show this help.',
        ];
        const actual = help(command, ['bin/dev'], 20);
        expect(actual.split('\n').slice(-expected.length)).toEqual(expected);
      });

      it('lists the examples after the options, each whole after the command name', () => {
        const example =
          '-- -input a/folder/with/a/long/name/tst_keyboard.qml ChartKeyboard::test_shortcuts';
        const command = { ...verify, examples: ['--kind code', example] };
        const expected = [
          '  -h, --help     Show this help.',
          '',
          'Examples:',
          '  bin/dev verify --kind code',
          `  bin/dev verify ${example}`,
        ];
        const actual = help(command, ['bin/dev']);
        expect(actual.split('\n').slice(-expected.length)).toEqual(expected);
      });

      it('adds what a number value with constraints takes to its description', () => {
        const command = {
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
            scales: {
              long: 'scales',
              description: 'The display scales.',
              value: { kind: 'numbers', min: 0.5 },
              placeholder: 'scale',
              required: false,
            },
            quality: {
              long: 'quality',
              description: '',
              value: { kind: 'number', max: 100 },
              placeholder: 'percent',
              required: false,
            },
            delay: {
              long: 'delay',
              description: 'The delay, in seconds.',
              value: { kind: 'number', integer: false },
              placeholder: 'seconds',
              required: false,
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
        const actual = help(command, ['bin/dev']);
        expect(actual).toBe(
          [
            'Usage: bin/dev serve --port <port> [--scales <scale>[,<scale>...]]',
            '                     [--quality <percent>] [--delay <seconds>] [<runs>]',
            '',
            'Arguments:',
            '  [<runs>]  How many runs. It takes a whole number of at least 1.',
            '',
            'Options:',
            '  --port <port>        The port to listen on. It takes a whole number from 1 to',
            '                       65535.',
            '  --scales <scale>[,<scale>...]',
            '                       The display scales. It takes numbers of at least 0.5.',
            '  --quality <percent>  It takes a number of at most 100.',
            '  --delay <seconds>    The delay, in seconds.',
            '  -h, --help           Show this help.',
          ].join('\n'),
        );
      });

      it("lists the program's commands in its help", () => {
        const expected = [
          'Usage: bin/dev <command> [<arguments>...]',
          '',
          'Commands:',
          '  verify       Run the checks for the changed files.',
        ];
        const actual = help(devCommand, []);
        expect(actual.split('\n').slice(0, expected.length)).toEqual(expected);
      });
    });

    describe('throws', () => {
      it('throws for a command that is not a declaration', () => {
        const command: unknown = { ...verify, arguments: { kind: 'words' } };
        const call = (): void => {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          help(command as Command, []);
        };
        expect(call).toThrow(
          new Error(
            `'command.arguments.kind' must be one of subcommands, positionals, got "words"`,
          ),
        );
      });

      it('throws for a width that is not a positive integer', () => {
        const call = (): void => {
          help(verify, [], 0);
        };
        expect(call).toThrow(new Error("'width' must be a positive integer, got 0"));
      });
    });
  });

  describe('usageText()', () => {
    it('gives the name alone for a command with no options or arguments', () => {
      const actual = usageText(bare, ['bin/dev'], 80);
      expect(actual).toBe('Usage: bin/dev bare');
    });

    it('names the command alone when it has no parents', () => {
      const actual = usageText(verify, [], 80);
      expect(actual).toBe('Usage: verify [--kind <kind>] [--skip-gpu] [--full]');
    });
  });

  describe('helpText()', () => {
    it('gives only the usage, the description and the options for a command with nothing else', () => {
      const actual = helpText(bare, ['bin/dev'], 80);
      expect(actual).toBe(
        ['Usage: bin/dev bare', 'Bare.', '', 'Options:', '  -h, --help  Show this help.'].join(
          '\n',
        ),
      );
    });
  });
});
