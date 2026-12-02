import { describe, expect, it } from 'vitest';

import type { Command, Option, Positional } from '../../../src/declaration';
import {
  findOption,
  HELP_LONG,
  HELP_SHORT,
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
import type { ScanState } from '../../../src/scan/state';

const flag: Option = { long: 'full', description: 'Show all.' };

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

// A last positional argument that repeats.
const repeating: Command = {
  name: 'repeating',
  summary: 'Repeating.',
  description: 'A command whose last positional argument repeats.',
  options: {},
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'unit',
        description: 'A unit.',
        value: { kind: 'text' },
        required: false,
        repeating: true,
      },
    ],
  },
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
    commands: [
      flags,
      {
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
      },
    ],
  },
};

// The scan of a whole program starts with no parents, as parse() does, and
// the entered subcommands take their parents' names from there.
const NO_PARENTS: readonly string[] = [];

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
      it('sets a flag to true', () => {
        const actual = scanned(flags, ['--full']);
        expect(actual.current.options).toEqual(new Map([['full', true]]));
      });

      it('reads a value from the next word', () => {
        const actual = scanned(flags, ['--kind', 'a']);
        expect(actual.current.options).toEqual(new Map([['kind', 'a']]));
      });

      it('reads a value from --name=value', () => {
        const actual = scanned(flags, ['--kind=b']);
        expect(actual.current.options).toEqual(new Map([['kind', 'b']]));
      });

      it('reads a short name and its value from the next word', () => {
        const actual = scanned(flags, ['-k', 'a']);
        expect(actual.current.options).toEqual(new Map([['kind', 'a']]));
      });

      it('holds an option whose value is the next word', () => {
        const actual = scanned(flags, ['--kind']);
        expect(actual.pending).toEqual({ key: 'kind', option: kindOption });
        expect(actual.current.options).toEqual(new Map());
      });

      it('reads a negative number after an option as its value', () => {
        const actual = scanned(flags, ['--count', '-3']);
        expect(actual.current.options).toEqual(new Map([['count', -3]]));
        expect(actual.problem).toBeUndefined();
      });

      it('reads options before, between and after the positional arguments', () => {
        const actual = scanned(positioned, ['--full', '2', 'main']);
        expect(actual.current.options).toEqual(new Map([['full', true]]));
        expect(actual.current.positionals).toEqual([2, 'main']);
      });

      it('reads options between the positional arguments', () => {
        const actual = scanned(positioned, ['2', '--full', 'main']);
        expect(actual.current.options).toEqual(new Map([['full', true]]));
        expect(actual.current.positionals).toEqual([2, 'main']);
      });

      it('reads each plain word as a positional argument, in order', () => {
        const actual = scanned(positioned, ['2', 'main']);
        expect(actual.current.positionals).toEqual([2, 'main']);
        expect(actual.problem).toBeUndefined();
      });

      it('reads a lone dash as a plain word', () => {
        const actual = scanned(repeating, ['-', 'a']);
        expect(actual.current.positionals).toEqual(['-', 'a']);
        expect(actual.misplaced).toBe(false);
      });

      it('ends the options at -- wherever it is, and reads the words after it as arguments', () => {
        const actual = scanned(repeating, ['a', '--', '-x']);
        expect(actual.current.positionals).toEqual(['a', '-x']);
        expect(actual.current.dashed).toBe(true);
        expect(actual.problem).toBeUndefined();
      });

      it('reads a later -- as a plain word', () => {
        const actual = scanned(repeating, ['--', '--']);
        expect(actual.current.positionals).toEqual(['--']);
      });

      it('takes every word of a repeating argument, with its repeats', () => {
        const actual = scanned(repeating, ['core', 'cli', 'core']);
        expect(actual.current.positionals).toEqual(['core', 'cli', 'core']);
        expect(actual.problem).toBeUndefined();
      });

      it('enters a subcommand and reads its options', () => {
        const actual = scanned(program, ['flags', '--full', '-k', 'b']);
        expect(levelsOf(actual).map((level) => level.command.name)).toEqual(['bin/dev', 'flags']);
        expect(actual.current.options).toEqual(
          new Map<string, unknown>([
            ['full', true],
            ['kind', 'b'],
          ]),
        );
      });

      it('gives a nested subcommand the names of its parents', () => {
        const actual = scanned(program, ['group', 'run', '--full']);
        expect(levelsOf(actual).map((level) => level.command.name)).toEqual([
          'bin/dev',
          'group',
          'run',
        ]);
        expect(actual.current.prefix).toEqual(['bin/dev', 'group']);
        expect(actual.current.options).toEqual(new Map([['full', true]]));
      });

      it('keeps the first level asked for help', () => {
        const actual = scanned(program, ['-h', 'flags', '--help']);
        expect(actual.help?.command.name).toBe('bin/dev');
        expect(actual.problem).toBeUndefined();
      });

      it('records help for the command it is given to', () => {
        const actual = scanned(flags, ['--full', '-h']);
        expect(actual.help).toEqual(actual.current);
        expect(actual.problem).toBeUndefined();
      });

      it('passes on the words after the positional arguments, options included', () => {
        const actual = scanned(passingWithArgument, ['x', '--full', 'y']);
        expect(actual.current.positionals).toEqual(['x']);
        expect(actual.current.options).toEqual(new Map());
        expect(actual.current.rest).toEqual(['--full', 'y']);
        expect(actual.problem).toBeUndefined();
      });

      it('starts the passed-on words at -- after the positional arguments', () => {
        const actual = scanned(passingWithArgument, ['x', '--', '--full']);
        expect(actual.current.positionals).toEqual(['x']);
        expect(actual.current.rest).toEqual(['--full']);
        expect(actual.current.options).toEqual(new Map());
      });

      it('passes on the first plain word of a command with no positional arguments', () => {
        const actual = scanned(passingOnly, ['--full', 'x', '--full']);
        expect(actual.current.options).toEqual(new Map([['full', true]]));
        expect(actual.current.rest).toEqual(['x', '--full']);
      });

      it('reads no more options once the passed-on words have started', () => {
        const actual = scanned(passingOnly, ['x', '--full']);
        expect(actual.current.options).toEqual(new Map());
        expect(actual.current.rest).toEqual(['x', '--full']);
      });

      it('passes on the words after -- with no positional arguments', () => {
        const actual = scanned(passingOnly, ['--', '--full']);
        expect(actual.current.options).toEqual(new Map());
        expect(actual.current.rest).toEqual(['--full']);
      });
    });

    describe('problems', () => {
      it('reports an unknown option and reads on, so that a later help still counts', () => {
        const actual = scanned(flags, ['--nope', '--full', '-h']);
        expect(actual.problem?.message).toEqual({
          kind: 'plain',
          text: 'Unknown option: --nope',
        });
        expect(actual.current.options).toEqual(new Map([['full', true]]));
        expect(actual.help).toEqual(actual.current);
        expect(actual.misplaced).toBe(true);
      });

      it('reports an option given twice', () => {
        const actual = scanned(flags, ['--full', '--full']);
        expect(actual.problem?.message).toEqual({
          kind: 'plain',
          text: '--full is given twice.',
        });
        expect(actual.misplaced).toBe(true);
      });

      it('reports a flag given a value', () => {
        const actual = scanned(flags, ['--full=1']);
        expect(actual.problem?.message).toEqual({
          kind: 'plain',
          text: '--full takes no value.',
        });
        expect(actual.misplaced).toBe(true);
      });

      it('reports help given a value', () => {
        const actual = scanned(flags, ['--help=x']);
        expect(actual.problem?.message).toEqual({
          kind: 'plain',
          text: '--help takes no value.',
        });
        expect(actual.help).toBeUndefined();
        expect(actual.misplaced).toBe(true);
      });

      it('keeps the first problem found', () => {
        const actual = scanned(flags, ['--nope', '--full=1']);
        expect(actual.problem?.message).toEqual({
          kind: 'plain',
          text: 'Unknown option: --nope',
        });
      });

      it('reports a value outside the choices, and the option still counts as given', () => {
        const actual = scanned(flags, ['--kind=z']);
        expect(actual.problem?.message).toEqual({
          kind: 'choices',
          subject: '--kind',
          values: ['z'],
          choices: ['a', 'b'],
        });
        expect(actual.current.options.has('kind')).toBe(true);
        expect(actual.current.options.get('kind')).toBeUndefined();
        expect(actual.misplaced).toBe(false);
      });

      it('reports a number that cannot be read, and the option still counts as given', () => {
        const actual = scanned(flags, ['--count=x']);
        expect(actual.problem?.message).toEqual({
          kind: 'plain',
          text: 'Invalid --count: x; it takes a number.',
        });
        expect(actual.current.options.has('count')).toBe(true);
        expect(actual.misplaced).toBe(false);
      });

      it('leaves a positional argument unset when its value cannot be read, and gives the next word its place', () => {
        const actual = scanned(positioned, ['x', 'main']);
        expect(actual.current.positionals).toEqual([undefined, 'main']);
        expect(actual.problem?.message).toEqual({
          kind: 'plain',
          text: 'Invalid count: x; it takes a number.',
        });
        expect(actual.misplaced).toBe(false);
      });

      it('reports a word that has no place, and says the places are uncertain', () => {
        const actual = scanned(positioned, ['1', 'main', 'extra']);
        expect(actual.problem?.message).toEqual({
          kind: 'plain',
          text: 'Unexpected argument: extra',
        });
        expect(actual.misplaced).toBe(true);
      });

      it('reports a word after -- that has no place in a command without arguments', () => {
        const actual = scanned(flags, ['--', '--full']);
        expect(actual.problem?.message).toEqual({
          kind: 'plain',
          text: 'Unexpected argument: --full',
        });
        expect(actual.misplaced).toBe(true);
      });

      it('stops at an unknown subcommand and reads no more words', () => {
        const actual = scanned(program, ['nope', '--full']);
        expect(actual.problem?.message).toEqual({
          kind: 'plain',
          text: 'Unknown command: nope',
        });
        expect(actual.stopped).toBe(true);
        expect(actual.current.command.name).toBe('bin/dev');
        expect(actual.current.options).toEqual(new Map());
      });
    });
  });

  describe('levelsOf()', () => {
    it('gives the command alone before any subcommand is entered', () => {
      const actual = levelsOf(startScan(program, NO_PARENTS));
      expect(actual.map((level) => level.command.name)).toEqual(['bin/dev']);
    });
  });

  describe('findOption()', () => {
    it('finds the help option by its long and short names', () => {
      expect(findOption(flags, `--${HELP_LONG}`)).toEqual({ kind: 'help' });
      expect(findOption(flags, `-${HELP_SHORT}`)).toEqual({ kind: 'help' });
    });

    it('finds an option by its long name', () => {
      expect(findOption(flags, '--kind')).toEqual({
        kind: 'option',
        key: 'kind',
        option: kindOption,
      });
    });

    it('finds an option by its short name', () => {
      expect(findOption(flags, '-k')).toEqual({
        kind: 'option',
        key: 'kind',
        option: kindOption,
      });
    });

    it('does not find a long name with one dash, nor a short name with two', () => {
      expect(findOption(flags, '-kind')).toEqual({ kind: 'unknown' });
      expect(findOption(flags, '--k')).toEqual({ kind: 'unknown' });
    });

    it('does not bundle short names, so -ab is unknown', () => {
      expect(findOption(flags, '-fk')).toEqual({ kind: 'unknown' });
    });
  });

  describe('splitInline()', () => {
    it('splits an option word at its first =', () => {
      expect(splitInline('--kind=code')).toEqual({ name: '--kind', inline: 'code' });
    });

    it('keeps the = signs after the first in the value', () => {
      expect(splitInline('--kind=a=b')).toEqual({ name: '--kind', inline: 'a=b' });
    });

    it('gives an empty value after a trailing =', () => {
      expect(splitInline('--kind=')).toEqual({ name: '--kind', inline: '' });
    });

    it('gives no value for a word without =', () => {
      expect(splitInline('--kind').inline).toBeUndefined();
    });

    it('does not split a short name, nor a word that is no option', () => {
      expect(splitInline('-k=a')).toEqual({ name: '-k=a' });
      expect(splitInline('kind=a')).toEqual({ name: 'kind=a' });
    });
  });

  describe('optionName()', () => {
    it('gives the long name with its two dashes', () => {
      expect(optionName(kindOption)).toBe('--kind');
    });
  });

  describe('readsOptions()', () => {
    it('reads options at the start of a command', () => {
      expect(readsOptions(startScan(flags, NO_PARENTS).current)).toBe(true);
    });

    it('stops reading options after --', () => {
      expect(readsOptions(scanned(flags, ['--']).current)).toBe(false);
    });

    it('stops reading options once a passed-on word has been read', () => {
      expect(readsOptions(scanned(passingOnly, ['x']).current)).toBe(false);
    });

    it('stops reading options once the passed-on words are due after the positional arguments', () => {
      expect(readsOptions(scanned(passingWithArgument, ['x']).current)).toBe(false);
    });
  });

  describe('passesOnNext()', () => {
    it('is false for a command that passes on no words', () => {
      expect(passesOnNext(startScan(flags, NO_PARENTS).current)).toBe(false);
    });

    it('is true for a command with no positional arguments that passes on words', () => {
      expect(passesOnNext(startScan(passingOnly, NO_PARENTS).current)).toBe(true);
    });

    it('is false while a positional argument is still due', () => {
      expect(passesOnNext(startScan(passingWithArgument, NO_PARENTS).current)).toBe(false);
    });

    it('is true once the positional arguments are all given', () => {
      expect(passesOnNext(scanned(passingWithArgument, ['x']).current)).toBe(true);
    });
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
    const repeat: Positional = {
      name: 'rest',
      description: 'The rest.',
      value: { kind: 'text' },
      required: false,
      repeating: true,
    };

    it('gives the positional argument at the number given', () => {
      expect(nextPositional([required, optional], 0)).toBe(required);
      expect(nextPositional([required, optional], 1)).toBe(optional);
    });

    it('gives undefined once all the positional arguments are given', () => {
      expect(nextPositional([required, optional], 2)).toBeUndefined();
    });

    it('gives the last positional argument again when it repeats', () => {
      expect(nextPositional([required, repeat], 5)).toBe(repeat);
    });

    it('gives undefined for no positional arguments', () => {
      expect(nextPositional([], 0)).toBeUndefined();
    });
  });

  describe('repeatsLast()', () => {
    it('is false with no positional arguments', () => {
      expect(repeatsLast([])).toBe(false);
    });

    it('is true when the last positional argument repeats', () => {
      const repeat: Positional = {
        name: 'unit',
        description: 'A unit.',
        value: { kind: 'text' },
        required: false,
        repeating: true,
      };
      expect(repeatsLast([repeat])).toBe(true);
    });

    it('is false when the last positional argument does not repeat', () => {
      const once: Positional = {
        name: 'unit',
        description: 'A unit.',
        value: { kind: 'text' },
        required: false,
      };
      expect(repeatsLast([once])).toBe(false);
    });
  });
});
