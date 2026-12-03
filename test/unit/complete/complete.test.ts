import { describe, expect, it } from 'vitest';

import type { Completion } from '../../../src/complete';
import { complete, completionOutput } from '../../../src/complete/complete';
import type {
  Command,
  SuggestionContext,
  SuggestionContextParent,
  SuggestionSource,
} from '../../../src/declaration';
import { devCommand, exec, push, pytest, runGallery, unitTest, verify } from '../test-commands';

// The completion's words, or 'files' when it asks the shell for file names.
async function completed(words: readonly string[]): Promise<readonly string[] | 'files'> {
  const completion = await complete(devCommand, words);
  return completion.kind === 'files' ? 'files' : completion.words;
}

// The contexts that the suggestions of deployProgram receive when the words
// after tool are completed.
async function receivedContexts(words: readonly string[]): Promise<readonly SuggestionContext[]> {
  const received: SuggestionContext[] = [];
  const record: SuggestionSource = (context) => {
    received.push(context);
    return [];
  };
  await complete(deployProgram(record), words);
  return received;
}

// A program with options and a subcommand, deploy, whose text values all take
// their suggestions from the source.
function deployProgram(source: SuggestionSource) {
  const named = { kind: 'text', suggestions: source } as const;
  const deploy = {
    name: 'deploy',
    summary: 'Deploy an app.',
    description: '',
    options: {
      region: {
        long: 'region',
        description: 'The region.',
        value: { kind: 'choice', choices: ['eu', 'us'] },
        placeholder: 'region',
        required: false,
      },
      replicas: {
        long: 'replicas',
        description: 'How many copies run.',
        value: { kind: 'number' },
        placeholder: 'count',
        required: false,
      },
      tag: {
        long: 'tag',
        description: 'The tag to deploy.',
        value: named,
        placeholder: 'tag',
        required: false,
      },
      dryRun: { long: 'dry-run', description: 'Change nothing.' },
    },
    arguments: {
      kind: 'positionals',
      positionals: [
        {
          name: 'app',
          description: 'The app.',
          value: { kind: 'choice', choices: ['alpha', 'beta'] },
          required: true,
        },
        { name: 'target', description: 'Where to.', value: named, required: true },
        {
          name: 'file',
          description: 'A file to add.',
          value: named,
          required: false,
          repeating: true,
        },
      ],
    },
  } as const satisfies Command;
  return {
    name: 'tool',
    summary: 'The tools.',
    description: '',
    options: {
      verbose: { long: 'verbose', description: 'Say more.' },
      profile: {
        long: 'profile',
        description: 'The profile.',
        value: { kind: 'text' },
        placeholder: 'profile',
        required: false,
      },
    },
    arguments: {
      kind: 'subcommands',
      placeholder: 'command',
      heading: 'Commands',
      commands: [deploy],
    },
  } as const satisfies Command;
}

interface Example {
  readonly description: string;
  // The words after bin/dev, the last one being typed.
  readonly input: readonly string[];
  readonly expected: readonly string[] | 'files';
}

function runExamples(examples: readonly Example[]): void {
  for (const { description, input, expected } of examples) {
    it(description, async () => {
      const actual = await completed(input);
      expect(actual).toEqual(expected);
    });
  }
}

describe('complete', () => {
  describe('complete()', () => {
    describe('valid', () => {
      describe('commands and subcommands', () => {
        const EXAMPLES: readonly Example[] = [
          {
            description: 'offers the commands that start with the word',
            input: ['c'],
            expected: ['check-start', 'copy'],
          },
          { description: 'offers a whole command', input: ['verify'], expected: ['verify'] },
          { description: 'offers nothing for an unknown start', input: ['x'], expected: [] },
          {
            description: 'offers the commands, without the options, for an empty word',
            input: [''],
            expected: ['verify', 'test', 'run', 'check-start', 'build', 'integrate', 'copy'],
          },
          { description: 'leaves out a hidden command', input: ['s'], expected: [] },
          {
            description: 'reads a hidden command given by its name',
            input: ['secret', '-'],
            expected: ['--help'],
          },
          {
            description: "offers a command's subcommands for an empty word",
            input: ['run', ''],
            expected: ['app', 'gallery', 'cli'],
          },
          {
            description: 'offers the subcommands that start with the word',
            input: ['run', 'g'],
            expected: ['gallery'],
          },
          {
            description: 'offers nothing for an empty word after a subcommand without arguments',
            input: ['check-start', 'app', ''],
            expected: [],
          },
          {
            description: "offers a subcommand's options once the word starts with -",
            input: ['check-start', 'app', '-'],
            expected: ['--software', '--help'],
          },
        ];
        runExamples(EXAMPLES);
      });

      describe('options', () => {
        const EXAMPLES: readonly Example[] = [
          {
            description: 'offers flags whole and options with values ending in =',
            input: ['verify', '--'],
            expected: ['--kind=', '--skip-gpu', '--full', '--help'],
          },
          {
            description: 'offers the options that start with the word',
            input: ['verify', '--k'],
            expected: ['--kind='],
          },
          {
            description: 'offers the options for a lone -',
            input: ['verify', '-'],
            expected: ['--kind=', '--skip-gpu', '--full', '--help'],
          },
          {
            description: 'leaves out a flag already given',
            input: ['verify', '--full', '--'],
            expected: ['--kind=', '--skip-gpu', '--help'],
          },
          {
            description: 'leaves out an option with a value already given',
            input: ['verify', '--kind=code', '--'],
            expected: ['--skip-gpu', '--full', '--help'],
          },
          {
            description: 'offers no value for an option already given',
            input: ['verify', '--kind=code', '--kind='],
            expected: [],
          },
          {
            description: 'offers a path option without =',
            input: ['copy', '--f'],
            expected: ['--file'],
          },
          {
            description: "asks for file names for a path option's value as a word of its own",
            input: ['copy', '--file', ''],
            expected: 'files',
          },
          {
            description: "offers nothing for a path option's value after =",
            input: ['copy', '--file=sr'],
            expected: [],
          },
          {
            description: "offers a subcommand's options after it",
            input: ['run', 'gallery', '--'],
            expected: ['--scale=', '--help'],
          },
        ];
        runExamples(EXAMPLES);
      });

      describe('values', () => {
        const EXAMPLES: readonly Example[] = [
          {
            description: 'offers the choices of a value after =, whole',
            input: ['verify', '--kind=co'],
            expected: ['--kind=code'],
          },
          {
            description: 'offers all choices after an empty =',
            input: ['verify', '--kind='],
            expected: ['--kind=markdown', '--kind=tooling', '--kind=code'],
          },
          {
            description: 'offers the choices of a value as the next word',
            input: ['verify', '--kind', 't'],
            expected: ['tooling'],
          },
          {
            description: 'offers all choices for an empty next word',
            input: ['verify', '--kind', ''],
            expected: ['markdown', 'tooling', 'code'],
          },
          {
            description: "offers a list's next choice, without those it has",
            input: ['test', '--only', 'unit,'],
            expected: ['unit,quick', 'unit,gpu'],
          },
          {
            description: "offers a list's next choice after =",
            input: ['test', '--only=unit,g'],
            expected: ['--only=unit,gpu'],
          },
          {
            description: "offers a list's first choice",
            input: ['test', '--only', 'q'],
            expected: ['quick'],
          },
          {
            description: 'offers the suggestions of a free value that start with the word',
            input: ['integrate', 'feature-'],
            expected: ['feature-a', 'feature-b'],
          },
          {
            description: 'offers the asynchronous suggestions for an empty word',
            input: ['integrate', '--no-build', ''],
            expected: ['master', 'feature-a', 'feature-b'],
          },
          {
            description: 'offers nothing for a free value without suggestions',
            input: ['copy', '--contact', ''],
            expected: [],
          },
          {
            description: 'offers nothing for a number',
            input: ['run', 'gallery', '--scale', ''],
            expected: [],
          },
        ];
        runExamples(EXAMPLES);
      });

      describe('positional arguments', () => {
        const EXAMPLES: readonly Example[] = [
          {
            description: 'offers the choices of a positional argument that start with the word',
            input: ['build', 'trading-'],
            expected: ['trading-desktop', 'trading-cli'],
          },
          {
            description: 'offers the choices, without the options, for an empty word',
            input: ['build', ''],
            expected: ['trading-desktop', 'trading-cli', 'support-io'],
          },
          {
            description: 'offers the options before an argument once the word starts with -',
            input: ['build', '-'],
            expected: ['--all', '--sanitize', '--help'],
          },
          {
            description: 'asks for file names for an empty path argument',
            input: ['copy', '--contact', 'me', ''],
            expected: 'files',
          },
          {
            description: 'asks for file names for a started path argument',
            input: ['copy', '--contact', 'me', 'sr'],
            expected: 'files',
          },
          {
            description: 'offers nothing after the last argument',
            input: ['build', 'trading-cli', ''],
            expected: [],
          },
          {
            description: 'offers the options left after an argument once the word starts with -',
            input: ['build', '--all', 'trading-cli', '--'],
            expected: ['--sanitize', '--help'],
          },
          {
            description: 'offers nothing for a word that starts with - after --',
            input: ['build', '--', '-'],
            expected: [],
          },
          {
            description: 'offers the choices of an argument after --',
            input: ['build', '--', 'support'],
            expected: ['support-io'],
          },
        ];
        runExamples(EXAMPLES);
      });

      describe('passed-on words', () => {
        const EXAMPLES: readonly Example[] = [
          {
            description: 'leaves an empty word to the program',
            input: ['run', 'cli', ''],
            expected: [],
          },
          {
            description: 'offers the help option before the passed-on words',
            input: ['run', 'cli', '-'],
            expected: ['--help'],
          },
          {
            description: 'offers nothing after the first plain word',
            input: ['run', 'cli', 'data', ''],
            expected: [],
          },
          {
            description: 'offers no option after the first plain word',
            input: ['run', 'cli', 'data', '--'],
            expected: [],
          },
          {
            description: 'offers no option after the passed-on words begin after an option',
            input: ['test', '--program', 'support-io-tests', 'Class', '--'],
            expected: [],
          },
          {
            description: 'offers nothing after --',
            input: ['run', 'app', '--', ''],
            expected: [],
          },
          {
            description: 'offers no option after --',
            input: ['run', 'app', '--', '--'],
            expected: [],
          },
          {
            description: 'offers nothing for an empty word where the passed-on words may begin',
            input: ['test', '--full', ''],
            expected: [],
          },
          {
            description: 'offers the options left where the passed-on words may begin, after -',
            input: ['test', '--full', '-'],
            expected: ['--program=', '--only=', '--scales=', '--visible', '--sanitize', '--help'],
          },
        ];
        runExamples(EXAMPLES);
      });

      describe('options of a command with positional arguments and passed-on words', () => {
        interface ExecExample {
          readonly description: string;
          // The words after exec, the last one being typed.
          readonly input: readonly string[];
          readonly expected: readonly string[];
        }
        const EXEC_EXAMPLES: readonly ExecExample[] = [
          {
            description: 'offers the options left before the positional arguments',
            input: ['--verbose', '-'],
            expected: ['--user=', '--help'],
          },
          {
            description: 'offers no option right after the positional arguments',
            input: ['dev', '-'],
            expected: [],
          },
          {
            description: 'offers no option once the passed-on words begin',
            input: ['dev', 'node', '-'],
            expected: [],
          },
          {
            description: 'offers no option after --',
            input: ['--', 'dev', '-'],
            expected: [],
          },
          {
            description: 'offers none of the positional arguments after --',
            input: ['--', ''],
            expected: [],
          },
        ];
        for (const { description, input, expected } of EXEC_EXAMPLES) {
          it(description, async () => {
            const actual = await complete(exec, input);
            expect(actual).toEqual({ kind: 'words', words: expected });
          });
        }
      });

      describe('positional arguments of a command with passed-on words', () => {
        it('offers the next one before --', async () => {
          const actual = await complete(pytest, ['']);
          expect(actual).toEqual({ kind: 'words', words: ['core', 'cli'] });
        });

        it('offers none after --', async () => {
          const actual = await complete(pytest, ['--', '']);
          expect(actual).toEqual({ kind: 'words', words: [] });
        });
      });

      describe('repeating positional arguments', () => {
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
        interface RepeatingExample {
          readonly description: string;
          readonly command: Command;
          // The words after the command, the last one being typed.
          readonly input: readonly string[];
          readonly expected: readonly string[];
        }
        const REPEATING_EXAMPLES: readonly RepeatingExample[] = [
          {
            description: 'offers the choices for the first word',
            command: unitTest,
            input: [''],
            expected: ['core', 'cli', 'web'],
          },
          {
            description: 'offers the choices for each further word, without the given ones',
            command: unitTest,
            input: ['core', 'web', 'c'],
            expected: ['cli'],
          },
          {
            description: 'offers the suggestions for each word after the arguments before it',
            command: push,
            input: ['origin', 'feature-a', 'f'],
            expected: ['feature-b'],
          },
          {
            description: 'offers the values after -- in a command without passed-on words',
            command: push,
            input: ['origin', 'develop', '--', 'm'],
            expected: ['master'],
          },
          {
            description: 'leaves out a value given after -- too',
            command: push,
            input: ['origin', 'master', '--', 'm'],
            expected: [],
          },
          {
            description: 'leaves out a list given with the same choices',
            command: groups,
            input: ['c', 'a,b', 'a,'],
            expected: ['a,c'],
          },
          {
            description: 'leaves out a list of one choice given',
            command: groups,
            input: ['c', ''],
            expected: ['a', 'b'],
          },
          {
            description: 'offers a list given with its choices in another order',
            command: groups,
            input: ['b,a', 'a,'],
            expected: ['a,b', 'a,c'],
          },
          {
            description: 'offers the options left among its words',
            command: push,
            input: ['origin', 'master', '-'],
            expected: ['--force', '--help'],
          },
          {
            description: 'offers the options before -- in a command with passed-on words',
            command: unitTest,
            input: ['core', '-'],
            expected: ['--full', '--help'],
          },
          {
            description: 'offers nothing after -- in a command with passed-on words',
            command: unitTest,
            input: ['core', '--', ''],
            expected: [],
          },
        ];
        for (const { description, command, input, expected } of REPEATING_EXAMPLES) {
          it(description, async () => {
            const actual = await complete(command, input);
            expect(actual).toEqual({ kind: 'words', words: expected });
          });
        }

        it('asks for file names for each word of a repeating path', async () => {
          const remove = {
            name: 'remove',
            summary: 'Remove files.',
            description: '',
            options: {},
            arguments: {
              kind: 'positionals',
              positionals: [
                {
                  name: 'file',
                  description: 'A file.',
                  value: { kind: 'path' },
                  required: true,
                  repeating: true,
                },
              ],
            },
          } as const satisfies Command;
          const actual = await complete(remove, ['a.txt', 'b.txt', '']);
          expect(actual).toEqual({ kind: 'files' });
        });
      });

      describe('after a word out of place', () => {
        const EXAMPLES: readonly Example[] = [
          {
            description: 'offers nothing after an unknown option',
            input: ['verify', '--bogus', '--'],
            expected: [],
          },
          {
            description: 'offers nothing after an unknown subcommand',
            input: ['run', 'tui', ''],
            expected: [],
          },
          {
            description: 'offers nothing after an unknown command',
            input: ['nope', ''],
            expected: [],
          },
          {
            description: 'offers nothing after an option given twice',
            input: ['verify', '--full', '--full', ''],
            expected: [],
          },
          {
            description: 'offers nothing after an argument too many',
            input: ['build', 'trading-cli', 'support-io', ''],
            expected: [],
          },
          {
            description: 'offers nothing after a value given to a flag',
            input: ['verify', '--full=x', '-'],
            expected: [],
          },
          {
            description: 'offers nothing after a value given to the help option',
            input: ['verify', '--help=x', '-'],
            expected: [],
          },
          {
            description:
              'offers nothing after an unknown option that follows a value that cannot be read',
            input: ['verify', '--kind=docs', '--bogus', ''],
            expected: [],
          },
        ];
        runExamples(EXAMPLES);
      });

      describe('after a value that cannot be read', () => {
        interface UnreadableExample {
          readonly description: string;
          readonly command: Command;
          // The words after the command, the last one being typed.
          readonly input: readonly string[];
          readonly expected: readonly string[];
        }
        const UNREADABLE_EXAMPLES: readonly UnreadableExample[] = [
          {
            description: "offers the next positional argument's values",
            command: pytest,
            input: ['all', ''],
            expected: ['fast', 'slow'],
          },
          {
            description: 'offers the values for each further word of a repeating argument',
            command: unitTest,
            input: ['core', 'docs', 'c'],
            expected: ['cli'],
          },
          {
            description: 'leaves out an option given with a value after =',
            command: verify,
            input: ['--kind=docs', '--'],
            expected: ['--skip-gpu', '--full', '--help'],
          },
          {
            description: 'leaves out an option given with a value as the next word',
            command: runGallery,
            input: ['--scale', 'big', '-'],
            expected: ['--help'],
          },
        ];
        for (const { description, command, input, expected } of UNREADABLE_EXAMPLES) {
          it(description, async () => {
            const actual = await complete(command, input);
            expect(actual).toEqual({ kind: 'words', words: expected });
          });
        }
      });

      describe('numbers with constraints', () => {
        const serve = {
          name: 'serve',
          summary: 'Serve the app.',
          description: '',
          options: {
            port: {
              long: 'port',
              description: 'The port to listen on.',
              value: { kind: 'number', integer: true, min: 1, max: 3 },
              placeholder: 'port',
              required: true,
            },
            verbose: { long: 'verbose', description: 'Say more.' },
          },
          arguments: { kind: 'positionals', positionals: [] },
        } as const satisfies Command;

        it('offers nothing for the value, as for any number', async () => {
          const actual = await complete(serve, ['--port', '']);
          expect(actual).toEqual({ kind: 'words', words: [] });
        });

        it('goes on after a value outside them, leaving its option out', async () => {
          const actual = await complete(serve, ['--port=4', '-']);
          expect(actual).toEqual({ kind: 'words', words: ['--verbose', '--help'] });
        });
      });

      describe('the context of the suggestions', () => {
        interface ContextExample {
          readonly description: string;
          // The words after tool, the last one being typed.
          readonly input: readonly string[];
          readonly expected: SuggestionContext;
        }
        const DEPLOY_OPTIONS = { region: undefined, replicas: undefined, tag: undefined };
        const TOOL: SuggestionContextParent = {
          name: 'tool',
          options: { verbose: false, profile: undefined },
        };
        const CONTEXT_EXAMPLES: readonly ContextExample[] = [
          {
            description: 'holds the positional arguments before the one being completed',
            input: ['deploy', 'alpha', ''],
            expected: {
              name: 'deploy',
              options: { ...DEPLOY_OPTIONS, dryRun: false },
              positionals: { app: 'alpha', target: undefined, file: [] },
              parents: [TOOL],
            },
          },
          {
            description: "holds the command's options and its parents'",
            input: [
              '--verbose',
              '--profile',
              'ci',
              'deploy',
              '--region=eu',
              '--dry-run',
              'beta',
              '',
            ],
            expected: {
              name: 'deploy',
              options: { ...DEPLOY_OPTIONS, region: 'eu', dryRun: true },
              positionals: { app: 'beta', target: undefined, file: [] },
              parents: [{ name: 'tool', options: { verbose: true, profile: 'ci' } }],
            },
          },
          {
            description: "holds a repeating argument's words before the one being completed",
            input: ['deploy', 'alpha', 'web', 'a.txt', 'b.txt', ''],
            expected: {
              name: 'deploy',
              options: { ...DEPLOY_OPTIONS, dryRun: false },
              positionals: { app: 'alpha', target: 'web', file: ['a.txt', 'b.txt'] },
              parents: [TOOL],
            },
          },
          {
            description: "holds the values given before an option's value as the next word",
            input: ['deploy', 'alpha', '--tag', ''],
            expected: {
              name: 'deploy',
              options: { ...DEPLOY_OPTIONS, dryRun: false },
              positionals: { app: 'alpha', target: undefined, file: [] },
              parents: [TOOL],
            },
          },
          {
            description: "holds the values given before an option's value after =",
            input: ['deploy', '--dry-run', 'alpha', 'web', '--tag=v'],
            expected: {
              name: 'deploy',
              options: { ...DEPLOY_OPTIONS, dryRun: true },
              positionals: { app: 'alpha', target: 'web', file: [] },
              parents: [TOOL],
            },
          },
          {
            description: 'leaves out values that cannot be read',
            input: ['deploy', '--replicas', 'many', 'gamma', ''],
            expected: {
              name: 'deploy',
              options: { ...DEPLOY_OPTIONS, dryRun: false },
              positionals: { app: undefined, target: undefined, file: [] },
              parents: [TOOL],
            },
          },
          {
            description: "leaves out a repeating argument's word that cannot be read",
            input: ['deploy', 'alpha', 'web', 'a.txt', '', 'b.txt', ''],
            expected: {
              name: 'deploy',
              options: { ...DEPLOY_OPTIONS, dryRun: false },
              positionals: { app: 'alpha', target: 'web', file: ['a.txt', 'b.txt'] },
              parents: [TOOL],
            },
          },
        ];
        for (const { description, input, expected } of CONTEXT_EXAMPLES) {
          it(description, async () => {
            const actual = await receivedContexts(input);
            expect(actual).toStrictEqual([expected]);
          });
        }

        it('lets the suggestions follow the words before them', async () => {
          const scripts: Readonly<Record<string, readonly string[]>> = {
            alpha: ['fetch.py', 'train.py'],
            beta: ['report.py'],
          };
          const script = {
            name: 'script',
            summary: "Run an app's script.",
            description: '',
            options: {},
            arguments: {
              kind: 'positionals',
              positionals: [
                {
                  name: 'app',
                  description: 'The app.',
                  value: { kind: 'text', suggestions: () => Object.keys(scripts) },
                  required: true,
                },
                {
                  name: 'script',
                  description: 'The script to run.',
                  value: {
                    kind: 'text',
                    suggestions: ({ positionals: { app } }) =>
                      typeof app === 'string' ? (scripts[app] ?? []) : [],
                  },
                  required: true,
                },
              ],
            },
          } as const satisfies Command;
          const actual = await complete(script, ['alpha', '']);
          expect(actual).toEqual({ kind: 'words', words: ['fetch.py', 'train.py'] });
        });
      });

      describe('no words', () => {
        it('completes an empty word', async () => {
          const actual = await complete(devCommand, []);
          expect(actual).toEqual(await complete(devCommand, ['']));
        });
      });
    });

    describe('throws', () => {
      it('throws at once for a command that is not a declaration', () => {
        const command: unknown = { name: 'bin/dev' };
        const call = (): void => {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          void complete(command as Command, []);
        };
        expect(call).toThrow(new Error("'command.summary' must be a string, got undefined"));
      });

      it('throws at once for words that are not an array', () => {
        const words: unknown = 'verify';
        const call = (): void => {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          void complete(devCommand, words as readonly string[]);
        };
        expect(call).toThrow(new Error(`'words' must be an array of strings, got "verify"`));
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
                  suggestions: (): Promise<readonly string[]> =>
                    Promise.reject(new Error('no Git')),
                },
                required: true,
              },
            ],
          },
        } as const satisfies Command;
        await expect(complete(failing, [''])).rejects.toThrow(new Error('no Git'));
      });
    });
  });

  describe('completionOutput()', () => {
    describe('valid', () => {
      interface OutputExample {
        readonly description: string;
        readonly input: Completion;
        readonly expected: string;
      }
      const OUTPUT_EXAMPLES: readonly OutputExample[] = [
        { description: 'prints files', input: { kind: 'files' }, expected: 'files\n' },
        {
          description: 'prints words, one per line',
          input: { kind: 'words', words: ['--kind=code', 'code'] },
          expected: 'words\n--kind=code\ncode\n',
        },
        {
          description: 'prints no words as the kind alone',
          input: { kind: 'words', words: [] },
          expected: 'words\n',
        },
      ];
      for (const { description, input, expected } of OUTPUT_EXAMPLES) {
        it(description, () => {
          const actual = completionOutput(input);
          expect(actual).toBe(expected);
        });
      }
    });

    describe('throws', () => {
      it('rejects an unknown kind', () => {
        const completion: unknown = { kind: 'dirs' };
        const call = (): void => {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          completionOutput(completion as Completion);
        };
        expect(call).toThrow(new Error(`'completion.kind' must be 'files' or 'words', got "dirs"`));
      });

      it('rejects words that are not strings', () => {
        const completion: unknown = { kind: 'words', words: [1] };
        const call = (): void => {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          completionOutput(completion as Completion);
        };
        expect(call).toThrow(new Error("'completion.words' must be an array of strings, got [1]"));
      });
    });
  });
});
