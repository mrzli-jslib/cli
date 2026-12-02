import { describe, expect, it } from 'vitest';

import type { Command, Option, Positional } from '../../../src/declaration';
import type { ProblemText, ScanState } from '../../../src/scan';
import {
  findOption,
  levelsOf,
  nextPositional,
  optionName,
  passesOnNext,
  readsOptions,
  repeatsLast,
  scanWords,
  splitInline,
  startScan,
} from '../../../src/scan/scan';

const flag: Option = { long: 'full', short: 'f', description: 'Show all.' };

const kindOption: Option = {
  long: 'kind',
  short: 'k',
  description: 'The kind.',
  value: { kind: 'choice', choices: ['a', 'b'] },
  placeholder: 'kind',
  required: false,
};

const countOption: Option = {
  long: 'count',
  description: 'A count.',
  value: { kind: 'number' },
  placeholder: 'n',
  required: false,
};

// A last positional argument that repeats.
const unit: Positional = {
  name: 'unit',
  description: 'A unit.',
  value: { kind: 'text' },
  required: false,
  repeating: true,
};

// Options only, and no arguments.
const flags: Command = {
  name: 'flags',
  summary: 'Flags.',
  description: 'A command with flags and valued options.',
  options: { full: flag, kind: kindOption, count: countOption },
  arguments: { kind: 'positionals', positionals: [] },
};

// A flag, and a number then a text as positional arguments.
const positioned: Command = {
  name: 'positioned',
  summary: 'Positional.',
  description: 'A command with positional arguments.',
  options: { full: flag },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'count',
        description: 'A count.',
        value: { kind: 'number' },
        required: false,
      },
      {
        name: 'branch',
        description: 'A branch.',
        value: { kind: 'text' },
        required: false,
      },
    ],
  },
};

// A last positional argument that repeats, and no options.
const repeating: Command = {
  name: 'repeating',
  summary: 'Repeating.',
  description: 'A command whose last positional argument repeats.',
  options: {},
  arguments: { kind: 'positionals', positionals: [unit] },
};

// A flag, and a positional argument that passes words on after it.
const passingWithArgument: Command = {
  name: 'passing',
  summary: 'Passes on.',
  description: 'A command that passes words on after its argument.',
  options: { full: flag },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'target',
        description: 'A target.',
        value: { kind: 'text' },
        required: false,
      },
    ],
    rest: { placeholder: 'arguments', description: 'Go to the program.' },
  },
};

// A flag, and words that it passes on with no positional arguments.
const passingOnly: Command = {
  name: 'run',
  summary: 'Passes on only.',
  description: 'A command that passes all its words on.',
  options: { full: flag },
  arguments: {
    kind: 'positionals',
    positionals: [],
    rest: { placeholder: 'arguments', description: 'Go to the program.' },
  },
};

// A number as positional argument, and the words that it passes on after it.
const passingWithCount: Command = {
  name: 'repeat',
  summary: 'Passes on after a number.',
  description: 'A command that passes words on after a number.',
  options: {},
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'count',
        description: 'A count.',
        value: { kind: 'number' },
        required: false,
      },
    ],
    rest: { placeholder: 'command', description: 'Go to the command.' },
  },
};

// A flag, and a repeating last positional argument before the words it
// passes on.
const repeatingPassing: Command = {
  name: 'unit-test',
  summary: 'Repeats and passes on.',
  description: 'A command whose last positional argument repeats, and that passes words on.',
  options: { full: flag },
  arguments: {
    kind: 'positionals',
    positionals: [unit],
    rest: { placeholder: 'pytest options', description: 'Go to pytest.' },
  },
};

// A command whose subcommand has no subcommands of its own.
const group: Command = {
  name: 'group',
  summary: 'A group.',
  description: 'A command with subcommands.',
  options: {},
  arguments: {
    kind: 'subcommands',
    placeholder: 'sub',
    heading: 'Subcommands',
    commands: [passingOnly],
  },
};

// A program with subcommands, one of which has subcommands of its own.
const program: Command = {
  name: 'bin/dev',
  summary: 'The program.',
  description: 'The commands.',
  options: {},
  arguments: {
    kind: 'subcommands',
    placeholder: 'command',
    heading: 'Commands',
    commands: [flags, group],
  },
};

// The scan of a whole program starts with no parents, as parse() does, and
// the entered subcommands take their parents' names from there.
const NO_PARENTS: readonly string[] = [];

// Which level it is: its command, and the names of its parents in its usage.
interface LevelPlace {
  readonly command: Command;
  readonly prefix: readonly string[];
}

// The state after the words are read from the command.
function scanned(command: Command, words: readonly string[]): ScanState {
  return scanWords(startScan(command, NO_PARENTS), words);
}

describe('scan', () => {
  describe('startScan()', () => {
    it('starts with the command, the prefix it is given and nothing read', () => {
      const prefix: readonly string[] = ['bin/dev'];
      const actual = startScan(flags, prefix);
      expect(actual).toEqual({
        outer: [],
        current: {
          command: flags,
          prefix,
          options: new Map(),
          dashed: false,
          positionals: [],
          rest: [],
        },
        pending: undefined,
        problem: undefined,
        misplaced: false,
        stopped: false,
        help: undefined,
      });
    });
  });

  describe('scanWords()', () => {
    describe('valid', () => {
      // What a command's level holds once its words are read, its options by
      // their names in the values.
      interface LevelRead {
        readonly options: Readonly<Record<string, unknown>>;
        readonly dashed: boolean;
        readonly positionals: readonly unknown[];
        readonly rest: readonly string[];
      }

      // The words of a command without subcommands, read with no problem.
      interface Example {
        readonly description: string;
        readonly command: Command;
        readonly words: readonly string[];
        readonly expected: LevelRead;
      }

      function runExamples(examples: readonly Example[]): void {
        for (const { description, command, words, expected } of examples) {
          it(description, () => {
            const actual = scanned(command, words);
            expect(actual).toEqual({
              outer: [],
              current: {
                command,
                prefix: NO_PARENTS,
                ...expected,
                options: new Map(Object.entries(expected.options)),
              },
              pending: undefined,
              problem: undefined,
              misplaced: false,
              stopped: false,
              help: undefined,
            });
          });
        }
      }

      describe('options', () => {
        const EXAMPLES: readonly Example[] = [
          {
            description: 'sets a flag to true',
            command: flags,
            words: ['--full'],
            expected: { options: { full: true }, dashed: false, positionals: [], rest: [] },
          },
          {
            description: 'reads a value from the next word',
            command: flags,
            words: ['--kind', 'a'],
            expected: { options: { kind: 'a' }, dashed: false, positionals: [], rest: [] },
          },
          {
            description: 'reads a value from --name=value',
            command: flags,
            words: ['--kind=b'],
            expected: { options: { kind: 'b' }, dashed: false, positionals: [], rest: [] },
          },
          {
            description: 'reads a short name and its value from the next word',
            command: flags,
            words: ['-k', 'a'],
            expected: { options: { kind: 'a' }, dashed: false, positionals: [], rest: [] },
          },
          {
            description: 'reads a negative number after an option as its value',
            command: flags,
            words: ['--count', '-3'],
            expected: { options: { count: -3 }, dashed: false, positionals: [], rest: [] },
          },
          {
            description: 'reads options before the positional arguments',
            command: positioned,
            words: ['--full', '2', 'main'],
            expected: {
              options: { full: true },
              dashed: false,
              positionals: [2, 'main'],
              rest: [],
            },
          },
          {
            description: 'reads options between the positional arguments',
            command: positioned,
            words: ['2', '--full', 'main'],
            expected: {
              options: { full: true },
              dashed: false,
              positionals: [2, 'main'],
              rest: [],
            },
          },
          {
            description: 'reads options after the positional arguments',
            command: positioned,
            words: ['2', 'main', '--full'],
            expected: {
              options: { full: true },
              dashed: false,
              positionals: [2, 'main'],
              rest: [],
            },
          },
        ];
        runExamples(EXAMPLES);
      });

      describe('positional arguments', () => {
        const EXAMPLES: readonly Example[] = [
          {
            description: 'reads each plain word as a positional argument, in order',
            command: positioned,
            words: ['2', 'main'],
            expected: { options: {}, dashed: false, positionals: [2, 'main'], rest: [] },
          },
          {
            description: 'reads a lone dash as a plain word',
            command: repeating,
            words: ['-', 'a'],
            expected: { options: {}, dashed: false, positionals: ['-', 'a'], rest: [] },
          },
          {
            description: 'takes every word of a repeating argument, with its repeats',
            command: repeating,
            words: ['core', 'cli', 'core'],
            expected: {
              options: {},
              dashed: false,
              positionals: ['core', 'cli', 'core'],
              rest: [],
            },
          },
          {
            description: 'ends the options at --, and reads the words after it as arguments',
            command: repeating,
            words: ['a', '--', '-x'],
            expected: { options: {}, dashed: true, positionals: ['a', '-x'], rest: [] },
          },
          {
            description: 'reads a later -- as a plain word',
            command: repeating,
            words: ['--', '--'],
            expected: { options: {}, dashed: true, positionals: ['--'], rest: [] },
          },
        ];
        runExamples(EXAMPLES);
      });

      describe('passed-on words', () => {
        const EXAMPLES: readonly Example[] = [
          {
            description: 'passes on the words after the positional arguments, options included',
            command: passingWithArgument,
            words: ['x', '--full', 'y'],
            expected: { options: {}, dashed: false, positionals: ['x'], rest: ['--full', 'y'] },
          },
          {
            description:
              'starts the passed-on words after a -- that follows the positional arguments',
            command: passingWithArgument,
            words: ['x', '--', '--full'],
            expected: { options: {}, dashed: true, positionals: ['x'], rest: ['--full'] },
          },
          {
            description:
              'passes on the words after --, before the positional arguments are all given, which stay unset',
            command: passingWithArgument,
            words: ['--', 'y', '--full'],
            expected: { options: {}, dashed: true, positionals: [], rest: ['y', '--full'] },
          },
          {
            description: "passes on a -- after the one that ends the command's own words",
            command: passingWithArgument,
            words: ['--', '--', '-x'],
            expected: { options: {}, dashed: true, positionals: [], rest: ['--', '-x'] },
          },
          {
            description:
              'passes on from the first plain word of a command with no positional arguments',
            command: passingOnly,
            words: ['--full', 'x', '--full'],
            expected: {
              options: { full: true },
              dashed: false,
              positionals: [],
              rest: ['x', '--full'],
            },
          },
          {
            description: 'passes on the words after -- in a command with no positional arguments',
            command: passingOnly,
            words: ['--', '--full'],
            expected: { options: {}, dashed: true, positionals: [], rest: ['--full'] },
          },
          {
            description:
              'gives the plain words to a repeating last argument, between options, and passes nothing on before --',
            command: repeatingPassing,
            words: ['core', '--full', 'cli'],
            expected: {
              options: { full: true },
              dashed: false,
              positionals: ['core', 'cli'],
              rest: [],
            },
          },
          {
            description: 'passes on the words after -- when the last positional argument repeats',
            command: repeatingPassing,
            words: ['core', 'cli', '--', '-x', 'cli'],
            expected: {
              options: {},
              dashed: true,
              positionals: ['core', 'cli'],
              rest: ['-x', 'cli'],
            },
          },
        ];
        runExamples(EXAMPLES);
      });

      describe('subcommands', () => {
        it('enters a subcommand and reads its options', () => {
          const actual = scanned(program, ['flags', '--full', '-k', 'b']);
          expect(levelsOf(actual).map((level) => level.command)).toEqual([program, flags]);
          expect(actual.current.options).toEqual(
            new Map<string, unknown>([
              ['full', true],
              ['kind', 'b'],
            ]),
          );
        });

        it('gives a nested subcommand the names of its parents', () => {
          const actual = scanned(program, ['group', 'run', '--full']);
          expect(levelsOf(actual).map((level) => level.command)).toEqual([
            program,
            group,
            passingOnly,
          ]);
          expect(actual.current.prefix).toEqual(['bin/dev', 'group']);
          expect(actual.current.options).toEqual(new Map([['full', true]]));
        });
      });

      describe('help', () => {
        interface HelpExample {
          readonly description: string;
          readonly command: Command;
          readonly words: readonly string[];
          // The level whose help is asked for.
          readonly expected: LevelPlace;
        }
        const HELP_EXAMPLES: readonly HelpExample[] = [
          {
            description: 'asks for the help of the command it is given at',
            command: flags,
            words: ['--full', '-h'],
            expected: { command: flags, prefix: [] },
          },
          {
            description: 'asks for the help of the subcommand it is given at',
            command: program,
            words: ['flags', '--help'],
            expected: { command: flags, prefix: ['bin/dev'] },
          },
          {
            description: 'keeps the first level asked for help',
            command: program,
            words: ['-h', 'flags', '--help'],
            expected: { command: program, prefix: [] },
          },
        ];
        for (const { description, command, words, expected } of HELP_EXAMPLES) {
          it(description, () => {
            const actual = scanned(command, words);
            expect(actual.help).toEqual(expect.objectContaining(expected));
            expect(actual.problem).toBeUndefined();
          });
        }
      });

      it('holds an option whose value is the next word', () => {
        const actual = scanned(flags, ['--kind']);
        expect(actual.pending).toEqual({ key: 'kind', option: kindOption });
        expect(actual.current.options).toEqual(new Map());
      });
    });

    describe('problems', () => {
      interface ProblemFound {
        readonly message: ProblemText;
        // The level whose usage follows the problem.
        readonly level: LevelPlace;
        // Whether the places of the words after the problem are uncertain.
        readonly misplaced: boolean;
      }

      interface Example {
        readonly description: string;
        readonly command: Command;
        readonly words: readonly string[];
        readonly expected: ProblemFound;
      }
      const EXAMPLES: readonly Example[] = [
        {
          description: 'reports an unknown option',
          command: flags,
          words: ['--nope'],
          expected: {
            message: { kind: 'plain', text: 'Unknown option: --nope' },
            level: { command: flags, prefix: [] },
            misplaced: true,
          },
        },
        {
          description: 'reports an option given twice',
          command: flags,
          words: ['--full', '--full'],
          expected: {
            message: { kind: 'plain', text: '--full is given twice.' },
            level: { command: flags, prefix: [] },
            misplaced: true,
          },
        },
        {
          description: 'reports a flag given a value',
          command: flags,
          words: ['--full=1'],
          expected: {
            message: { kind: 'plain', text: '--full takes no value.' },
            level: { command: flags, prefix: [] },
            misplaced: true,
          },
        },
        {
          description: 'reports help given a value',
          command: flags,
          words: ['--help=x'],
          expected: {
            message: { kind: 'plain', text: '--help takes no value.' },
            level: { command: flags, prefix: [] },
            misplaced: true,
          },
        },
        {
          description: 'keeps the first problem found',
          command: flags,
          words: ['--nope', '--full=1'],
          expected: {
            message: { kind: 'plain', text: 'Unknown option: --nope' },
            level: { command: flags, prefix: [] },
            misplaced: true,
          },
        },
        {
          description: 'reports a value outside the choices',
          command: flags,
          words: ['--kind=z'],
          expected: {
            message: { kind: 'choices', subject: '--kind', values: ['z'], choices: ['a', 'b'] },
            level: { command: flags, prefix: [] },
            misplaced: false,
          },
        },
        {
          description: 'reports a number that cannot be read',
          command: flags,
          words: ['--count=x'],
          expected: {
            message: { kind: 'plain', text: 'Invalid --count: x; it takes a number.' },
            level: { command: flags, prefix: [] },
            misplaced: false,
          },
        },
        {
          description: 'reports a positional value that cannot be read',
          command: positioned,
          words: ['x', 'main'],
          expected: {
            message: { kind: 'plain', text: 'Invalid count: x; it takes a number.' },
            level: { command: positioned, prefix: [] },
            misplaced: false,
          },
        },
        {
          description: 'reports a word that has no place',
          command: positioned,
          words: ['1', 'main', 'extra'],
          expected: {
            message: { kind: 'plain', text: 'Unexpected argument: extra' },
            level: { command: positioned, prefix: [] },
            misplaced: true,
          },
        },
        {
          description: 'reports a word after -- that has no place in a command without arguments',
          command: flags,
          words: ['--', '--full'],
          expected: {
            message: { kind: 'plain', text: 'Unexpected argument: --full' },
            level: { command: flags, prefix: [] },
            misplaced: true,
          },
        },
        {
          description: 'reports an unknown subcommand',
          command: program,
          words: ['nope'],
          expected: {
            message: { kind: 'plain', text: 'Unknown command: nope' },
            level: { command: program, prefix: [] },
            misplaced: true,
          },
        },
        {
          description: 'reports a problem in a subcommand at the subcommand',
          command: program,
          words: ['flags', '--nope'],
          expected: {
            message: { kind: 'plain', text: 'Unknown option: --nope' },
            level: { command: flags, prefix: ['bin/dev'] },
            misplaced: true,
          },
        },
        {
          description: 'reports a problem in a nested subcommand at it, with its parents',
          command: program,
          words: ['group', 'run', '--nope'],
          expected: {
            message: { kind: 'plain', text: 'Unknown option: --nope' },
            level: { command: passingOnly, prefix: ['bin/dev', 'group'] },
            misplaced: true,
          },
        },
        {
          description: 'reports an unknown subcommand of a subcommand at that subcommand',
          command: program,
          words: ['group', 'nope'],
          expected: {
            message: { kind: 'plain', text: 'Unknown sub: nope' },
            level: { command: group, prefix: ['bin/dev'] },
            misplaced: true,
          },
        },
        {
          description: 'keeps the level of the first problem when a subcommand is entered after it',
          command: program,
          words: ['--nope', 'flags', '--full=1'],
          expected: {
            message: { kind: 'plain', text: 'Unknown option: --nope' },
            level: { command: program, prefix: [] },
            misplaced: true,
          },
        },
      ];
      for (const { description, command, words, expected } of EXAMPLES) {
        it(description, () => {
          const actual = scanned(command, words);
          expect(actual.problem).toEqual({
            message: expected.message,
            level: expect.objectContaining(expected.level),
          });
          expect(actual.misplaced).toBe(expected.misplaced);
        });
      }

      it('reads on after an unknown option, so that a later option and help still count', () => {
        const actual = scanned(flags, ['--nope', '--full', '-h']);
        expect(actual.current.options).toEqual(new Map([['full', true]]));
        expect(actual.help).toEqual(expect.objectContaining({ command: flags }));
      });

      it('keeps an option whose value cannot be read as given, without a value', () => {
        const actual = scanned(flags, ['--kind=z', '--count', 'x']);
        expect(actual.current.options).toEqual(
          new Map([
            ['kind', undefined],
            ['count', undefined],
          ]),
        );
      });

      it('leaves a positional argument unset when its value cannot be read, and gives the next word the next place', () => {
        const actual = scanned(positioned, ['x', 'main']);
        expect(actual.current.positionals).toEqual([undefined, 'main']);
      });

      it('begins the passed-on words after a positional value that cannot be read', () => {
        const actual = scanned(passingWithCount, ['x', 'y']);
        expect(actual.current.positionals).toEqual([undefined]);
        expect(actual.current.rest).toEqual(['y']);
        expect(actual.problem?.message).toEqual({
          kind: 'plain',
          text: 'Invalid count: x; it takes a number.',
        });
      });

      it('does not ask for help when the help option is given a value', () => {
        const actual = scanned(flags, ['--help=x']);
        expect(actual.help).toBeUndefined();
      });

      it('reads no more words after an unknown subcommand', () => {
        const actual = scanned(program, ['nope', 'flags', '-h']);
        expect(actual.stopped).toBe(true);
        expect(levelsOf(actual).map((level) => level.command)).toEqual([program]);
        expect(actual.help).toBeUndefined();
      });
    });
  });

  describe('levelsOf()', () => {
    interface Example {
      readonly description: string;
      readonly words: readonly string[];
      // The commands of the levels.
      readonly expected: readonly Command[];
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'gives the command alone before any subcommand is entered',
        words: [],
        expected: [program],
      },
      {
        description: 'gives the levels entered, the outermost first',
        words: ['group', 'run'],
        expected: [program, group, passingOnly],
      },
    ];
    for (const { description, words, expected } of EXAMPLES) {
      it(description, () => {
        const actual = levelsOf(scanned(program, words));
        expect(actual.map((level) => level.command)).toEqual(expected);
      });
    }
  });

  describe('findOption()', () => {
    interface Example {
      readonly description: string;
      readonly word: string;
      readonly expected: ReturnType<typeof findOption>;
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'finds the help option by its long name',
        word: '--help',
        expected: { kind: 'help' },
      },
      {
        description: 'finds the help option by its short name',
        word: '-h',
        expected: { kind: 'help' },
      },
      {
        description: 'finds an option by its long name',
        word: '--kind',
        expected: { kind: 'option', key: 'kind', option: kindOption },
      },
      {
        description: 'finds an option by its short name',
        word: '-k',
        expected: { kind: 'option', key: 'kind', option: kindOption },
      },
      {
        description: 'does not find a long name with one dash',
        word: '-kind',
        expected: { kind: 'unknown' },
      },
      {
        description: 'does not find a short name with two dashes',
        word: '--k',
        expected: { kind: 'unknown' },
      },
      {
        description: 'does not bundle short names, so -fk is unknown',
        word: '-fk',
        expected: { kind: 'unknown' },
      },
      {
        description: 'does not find an option that the command does not declare',
        word: '--nope',
        expected: { kind: 'unknown' },
      },
    ];
    for (const { description, word, expected } of EXAMPLES) {
      it(description, () => {
        const actual = findOption(flags, word);
        expect(actual).toEqual(expected);
      });
    }
  });

  describe('splitInline()', () => {
    interface Example {
      readonly description: string;
      readonly word: string;
      readonly expected: ReturnType<typeof splitInline>;
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'splits an option word at its first =',
        word: '--kind=code',
        expected: { name: '--kind', inline: 'code' },
      },
      {
        description: 'keeps the = signs after the first in the value',
        word: '--kind=a=b',
        expected: { name: '--kind', inline: 'a=b' },
      },
      {
        description: 'gives an empty value after a trailing =',
        word: '--kind=',
        expected: { name: '--kind', inline: '' },
      },
      {
        description: 'gives no value for a word without =',
        word: '--kind',
        expected: { name: '--kind' },
      },
      {
        description: 'does not split a short name',
        word: '-k=a',
        expected: { name: '-k=a' },
      },
      {
        description: 'does not split a word that is no option',
        word: 'kind=a',
        expected: { name: 'kind=a' },
      },
    ];
    for (const { description, word, expected } of EXAMPLES) {
      it(description, () => {
        const actual = splitInline(word);
        expect(actual).toStrictEqual(expected);
      });
    }
  });

  describe('optionName()', () => {
    it('gives the long name with its two dashes', () => {
      const actual = optionName(kindOption);
      expect(actual).toBe('--kind');
    });
  });

  describe('readsOptions()', () => {
    interface Example {
      readonly description: string;
      readonly command: Command;
      readonly words: readonly string[];
      readonly expected: boolean;
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'reads options at the start of a command',
        command: flags,
        words: [],
        expected: true,
      },
      {
        description: 'reads no options after --',
        command: flags,
        words: ['--'],
        expected: false,
      },
      {
        description: 'reads options while a positional argument is due before the passed-on words',
        command: passingWithArgument,
        words: [],
        expected: true,
      },
      {
        description:
          'reads no options once the passed-on words are due after the positional arguments',
        command: passingWithArgument,
        words: ['x'],
        expected: false,
      },
      {
        description: 'reads no options after --, before the positional arguments are all given',
        command: passingWithArgument,
        words: ['--'],
        expected: false,
      },
      {
        description: 'reads no options once a passed-on word has been read',
        command: passingOnly,
        words: ['x'],
        expected: false,
      },
      {
        description: 'reads options after the values of a repeating argument, before --',
        command: repeatingPassing,
        words: ['core'],
        expected: true,
      },
    ];
    for (const { description, command, words, expected } of EXAMPLES) {
      it(description, () => {
        const actual = readsOptions(scanned(command, words).current);
        expect(actual).toBe(expected);
      });
    }
  });

  describe('passesOnNext()', () => {
    interface Example {
      readonly description: string;
      readonly command: Command;
      readonly words: readonly string[];
      readonly expected: boolean;
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'is false for a command that passes on no words',
        command: flags,
        words: [],
        expected: false,
      },
      {
        description: 'is true for a command with no positional arguments that passes on words',
        command: passingOnly,
        words: [],
        expected: true,
      },
      {
        description: 'is false while a positional argument is still due',
        command: passingWithArgument,
        words: [],
        expected: false,
      },
      {
        description: 'is true once the positional arguments are all given',
        command: passingWithArgument,
        words: ['x'],
        expected: true,
      },
      {
        description: 'is true after --, before the positional arguments are all given',
        command: passingWithArgument,
        words: ['--'],
        expected: true,
      },
      {
        description: 'is false after the values of a repeating argument, before --',
        command: repeatingPassing,
        words: ['core'],
        expected: false,
      },
      {
        description: 'is true after -- when the last positional argument repeats',
        command: repeatingPassing,
        words: ['core', '--'],
        expected: true,
      },
    ];
    for (const { description, command, words, expected } of EXAMPLES) {
      it(description, () => {
        const actual = passesOnNext(scanned(command, words).current);
        expect(actual).toBe(expected);
      });
    }
  });

  describe('nextPositional()', () => {
    const required: Positional = {
      name: 'first',
      description: 'The first.',
      value: { kind: 'text' },
      required: true,
    };
    const optional: Positional = {
      name: 'second',
      description: 'The second.',
      value: { kind: 'text' },
      required: false,
    };

    interface Example {
      readonly description: string;
      readonly positionals: readonly Positional[];
      readonly given: number;
      readonly expected: Positional | undefined;
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'gives the first positional argument when none is given',
        positionals: [required, optional],
        given: 0,
        expected: required,
      },
      {
        description: 'gives the positional argument at the number given',
        positionals: [required, optional],
        given: 1,
        expected: optional,
      },
      {
        description: 'gives undefined once all the positional arguments are given',
        positionals: [required, optional],
        given: 2,
        expected: undefined,
      },
      {
        description: 'gives the last positional argument again when it repeats',
        positionals: [required, unit],
        given: 5,
        expected: unit,
      },
      {
        description: 'gives undefined for no positional arguments',
        positionals: [],
        given: 0,
        expected: undefined,
      },
    ];
    for (const { description, positionals, given, expected } of EXAMPLES) {
      it(description, () => {
        const actual = nextPositional(positionals, given);
        expect(actual).toBe(expected);
      });
    }
  });

  describe('repeatsLast()', () => {
    const once: Positional = {
      name: 'branch',
      description: 'A branch.',
      value: { kind: 'text' },
      required: false,
    };

    interface Example {
      readonly description: string;
      readonly positionals: readonly Positional[];
      readonly expected: boolean;
    }
    const EXAMPLES: readonly Example[] = [
      { description: 'is false with no positional arguments', positionals: [], expected: false },
      {
        description: 'is true when the last positional argument repeats',
        positionals: [once, unit],
        expected: true,
      },
      {
        description: 'is false when the last positional argument does not repeat',
        positionals: [once],
        expected: false,
      },
    ];
    for (const { description, positionals, expected } of EXAMPLES) {
      it(description, () => {
        const actual = repeatsLast(positionals);
        expect(actual).toBe(expected);
      });
    }
  });
});
