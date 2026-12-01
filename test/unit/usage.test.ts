// Each test that checks whether a call throws wraps it in a local `call`, even when it captures nothing.
// oxlint-disable unicorn/consistent-function-scoping

import { describe, expect, it } from 'vitest';

import type { Command } from '../../src/types/declaration';
import { help, usage } from '../../src/usage';
import {
  build,
  checkStart,
  copy,
  devCommand,
  run,
  test as testCommand,
  verify,
} from './test-commands';

describe('usage', () => {
  describe('usage()', () => {
    it('puts flags and optional options in brackets, and a required option without', () => {
      expect(usage(verify, ['bin/dev'])).toBe(
        'Usage: bin/dev verify [--kind <kind>] [--skip-gpu] [--full]',
      );
      expect(usage(copy, ['bin/dev'])).toBe(
        'Usage: bin/dev copy [--file <path>] --contact <contact> [folder]',
      );
    });

    it('shows a list and the passed-on words, wrapped at 80 columns under the first option', () => {
      expect(usage(testCommand, ['bin/dev'])).toBe(
        [
          'Usage: bin/dev test [--program <name>] [--only <part>[,<part>...]]',
          '                    [--scales <scale>[,<scale>...]] [--visible] [--sanitize]',
          '                    [--full] [test arguments]',
        ].join('\n'),
      );
    });

    it('wraps at the width given', () => {
      expect(usage(testCommand, ['bin/dev'], 60)).toBe(
        [
          'Usage: bin/dev test [--program <name>]',
          '                    [--only <part>[,<part>...]]',
          '                    [--scales <scale>[,<scale>...]]',
          '                    [--visible] [--sanitize] [--full]',
          '                    [test arguments]',
        ].join('\n'),
      );
    });

    it('shows subcommands, and a subcommand under its parent', () => {
      expect(usage(run, ['bin/dev'])).toBe('Usage: bin/dev run <program> [arguments]');
      expect(usage(run.arguments.commands[1], ['bin/dev', 'run'])).toBe(
        'Usage: bin/dev run gallery [--scale <scale>] [arguments]',
      );
    });

    it('puts a required positional argument in angle brackets, an optional one in square ones', () => {
      expect(usage(build, ['bin/dev'])).toBe('Usage: bin/dev build [--all] [--sanitize] [target]');
    });

    it('throws for a prefix that is not an array of strings', () => {
      const prefix: unknown = ['bin/dev', 2];
      const call = (): void => {
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        usage(verify, prefix as readonly string[]);
      };
      expect(call).toThrow(new Error(`'prefix' must be an array of strings, got ["bin/dev",2]`));
    });
  });

  describe('help()', () => {
    it('gives the usage, the prose, the arguments and the options with the help option', () => {
      expect(help(build, ['bin/dev'])).toBe(
        [
          'Usage: bin/dev build [--all] [--sanitize] [target]',
          'Build the app or another target.',
          '',
          'Arguments:',
          '  [target]  The target to build.',
          '',
          'Options:',
          '  --all       Build every target.',
          '  --sanitize  Build with the sanitizers.',
          '  -h, --help  Show this help.',
        ].join('\n'),
      );
    });

    it('lists the subcommands under their heading, by their summaries', () => {
      expect(help(checkStart, ['bin/dev'])).toBe(
        [
          'Usage: bin/dev check-start <program> [arguments]',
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
      expect(help(checkStart.arguments.commands[0], ['bin/dev', 'check-start'])).toBe(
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
      expect(help(testCommand, ['bin/dev'])).toContain(
        [
          'Arguments:',
          '  [test arguments]  Go to the test programs. They start at the first plain word,',
          '                    or after -- when the first is an option, and go on as they',
          "                    are, -- and the command's options included.",
          '',
          'Options:',
          '  --program <name>  Run one test program.',
          '  --only <part>[,<part>...]',
          '                    Run the named parts.',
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
      expect(help(command, ['bin/dev']).split('\n').slice(-expected.length)).toEqual(expected);
    });

    it('puts the epilogue after the lists, and leaves out a hidden command', () => {
      const text = help(devCommand, []);
      const expected = [
        'Options:',
        '  -h, --help  Show this help.',
        '',
        'bin/dev <command> --help describes a command.',
      ];
      expect(text.split('\n').slice(-expected.length)).toEqual(expected);
      expect(text).not.toContain('secret');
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
      expect(help(command, ['bin/dev']).split('\n').slice(-expected.length)).toEqual(expected);
    });

    it("wraps the command's prose at 80 columns, keeping each line's indent", () => {
      const words = 'a list of names that is long enough to wrap at eighty columns';
      const command = {
        ...verify,
        description: `Run the checks:\n    ${words} ${words}`,
        epilogue: `The end of the help, ${words} ${words}.`,
      };
      const text = help(command, ['bin/dev']);
      expect(text).toContain(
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
      expect(text.split('\n').slice(-expected.length)).toEqual(expected);
    });

    it('wraps the prose and the lists at the width given', () => {
      const command = {
        ...verify,
        description: 'Run the checks for the kind of change, as the project requires.',
        options: {
          full: { long: 'full', description: 'Also show the whole output of each check.' },
        },
      };
      expect(help(command, ['bin/dev'], 50)).toBe(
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
      expect(help(command, ['bin/dev'], 20).split('\n').slice(-expected.length)).toEqual(expected);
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
      expect(help(command, ['bin/dev']).split('\n').slice(-expected.length)).toEqual(expected);
    });

    it("lists the program's commands in its help", () => {
      const expected = [
        'Usage: bin/dev <command> [arguments]',
        '',
        'Commands:',
        '  verify       Run the checks for the changed files.',
      ];
      expect(help(devCommand, []).split('\n').slice(0, expected.length)).toEqual(expected);
    });

    it('throws for a command that is not a declaration', () => {
      const command: unknown = { ...verify, arguments: { kind: 'words' } };
      const call = (): void => {
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        help(command as Command, []);
      };
      expect(call).toThrow(
        new Error(`'command.arguments.kind' must be one of subcommands, positionals, got "words"`),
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
