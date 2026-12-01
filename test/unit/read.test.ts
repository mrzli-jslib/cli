import { describe, expect, it } from 'vitest';

import { read } from '../../src/read';
import type { Command } from '../../src/types/declaration';
import type { ReadResult } from '../../src/types/results';
import { devCommand } from './test-commands';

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
            message: 'Unknown option: --bogus\nUsage: bin/dev build [--all] [--sanitize] [target]',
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

      it('gives the help, wrapped at the width given', async () => {
        const actual = await read(devCommand, ['test', '--help'], 60);
        expect(actual.outcome === 'help' && actual.text.split('\n').slice(0, 2)).toEqual([
          'Usage: bin/dev test [--program <name>]',
          '                    [--only <part>[,<part>...]]',
        ]);
      });
    });

    describe('throws', () => {
      it('rejects a program that is not a declaration', async () => {
        const program: unknown = 'bin/dev';
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        const call = read(program as Command, []);
        await expect(call).rejects.toThrow(
          new Error(`'program' must be a command declaration, got "bin/dev"`),
        );
      });

      it('rejects words that are not strings', async () => {
        const words: unknown = [undefined];
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        const call = read(devCommand, words as readonly string[]);
        await expect(call).rejects.toThrow(
          new Error("'words' must be an array of strings, got [null]"),
        );
      });

      it('rejects a width that is not a positive integer', async () => {
        await expect(read(devCommand, [], -1)).rejects.toThrow(
          new Error("'width' must be a positive integer, got -1"),
        );
      });
    });
  });
});
