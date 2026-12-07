import { describe, expect, it } from 'vitest';

import type { Command } from '../../../src/declaration';
import { USAGE_EXIT_CODE } from '../../../src/parse';
import type { ReadResult } from '../../../src/read';
import { read } from '../../../src/read/read';
import { help } from '../../../src/usage';
import { devCommand } from '../test-commands';

describe('read', () => {
  describe('read()', () => {
    describe('valid', () => {
      interface Example {
        readonly description: string;
        readonly input: readonly string[];
        readonly expected: ReadResult<typeof devCommand>;
      }

      const EXAMPLES: readonly Example[] = [
        {
          description: 'gives the values to run with',
          input: ['build', '--all'],
          expected: {
            outcome: 'parsed',
            values: {
              options: {},
              subcommand: {
                name: 'build',
                options: { all: true, sanitize: false },
                positionals: { target: undefined },
              },
            },
          },
        },
        {
          description: 'gives a usage error with its exit code',
          input: ['build', '--bogus'],
          expected: {
            outcome: 'error',
            message:
              'Unknown option: --bogus\nUsage: bin/dev build [--all] [--sanitize] [<target>]',
            exitCode: 2,
          },
        },
        {
          description: "completes Archon's request in its format",
          input: ['__complete', 'verify', '--kind='],
          expected: {
            outcome: 'completion',
            text: 'words\n--kind=markdown\n--kind=tooling\n--kind=code\n',
          },
        },
        {
          description: 'completes a request for file names',
          input: ['__complete', 'copy', '--file', ''],
          expected: { outcome: 'completion', text: 'files\n' },
        },
        {
          description: 'completes the commands for a request without words',
          input: ['__complete'],
          expected: {
            outcome: 'completion',
            text: 'words\nverify\ntest\nrun\ncheck-start\nbuild\nintegrate\ncopy\n',
          },
        },
        {
          description: 'completes with the asynchronous suggestions',
          input: ['__complete', 'integrate', 'f'],
          expected: { outcome: 'completion', text: 'words\nfeature-a\nfeature-b\n' },
        },
        {
          description: 'reads __complete after the first word as a word',
          input: ['integrate', '__complete'],
          expected: {
            outcome: 'parsed',
            values: {
              options: {},
              subcommand: {
                name: 'integrate',
                options: { noBuild: false },
                positionals: { branch: '__complete' },
              },
            },
          },
        },
      ];
      for (const { description, input, expected } of EXAMPLES) {
        it(description, async () => {
          const actual = await read(devCommand, input);
          expect(actual).toEqual(expected);
        });
      }

      it('gives the help of a program called without a command as an error whose problem is a missing subcommand', async () => {
        const actual = await read(devCommand, []);
        expect(actual).toStrictEqual({
          outcome: 'error',
          message: help(devCommand, [], 80),
          exitCode: USAGE_EXIT_CODE,
          problem: { kind: 'missing-subcommand' },
        });
      });

      it('gives a missing positional argument as an error that names it', async () => {
        const actual = await read(devCommand, ['integrate']);
        expect(actual).toStrictEqual({
          outcome: 'error',
          message: 'No branch given.\nUsage: bin/dev integrate [--no-build] <branch>',
          exitCode: USAGE_EXIT_CODE,
          problem: { kind: 'missing-positional', name: 'branch' },
        });
      });

      it('gives the help, wrapped at the width given', async () => {
        const actual = await read(devCommand, ['test', '--help'], 60);
        expect(actual.outcome === 'help' && actual.text.split('\n').slice(0, 2)).toEqual([
          'Usage: bin/dev test [--program <name>]',
          '                    [--only <part>[,<part>...]]',
        ]);
      });
    });

    describe('throws', () => {
      it('throws at once for a program that is not a declaration', () => {
        const program: unknown = 'bin/dev';
        const call = (): void => {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          void read(program as Command, []);
        };
        expect(call).toThrow(new Error(`'program' must be a command declaration, got "bin/dev"`));
      });

      it('throws at once for words that are not strings', () => {
        const words: unknown = [undefined];
        const call = (): void => {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          void read(devCommand, words as readonly string[]);
        };
        expect(call).toThrow(new Error("'words' must be an array of strings, got [null]"));
      });

      it('throws at once for a width that is not a positive integer', () => {
        const call = (): void => {
          void read(devCommand, [], -1);
        };
        expect(call).toThrow(new Error("'width' must be a positive integer, got -1"));
      });

      it('rejects when a suggestion source rejects', async () => {
        const failing = {
          ...devCommand,
          arguments: {
            kind: 'positionals',
            positionals: [
              {
                name: 'branch',
                description: 'A branch.',
                value: {
                  kind: 'text',
                  suggestions: (): readonly string[] => {
                    throw new Error('no Git');
                  },
                },
                required: true,
              },
            ],
          },
        } as const satisfies Command;
        await expect(read(failing, ['__complete', ''])).rejects.toThrow(new Error('no Git'));
      });
    });
  });
});
