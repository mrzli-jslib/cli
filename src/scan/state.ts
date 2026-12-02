import type { Command, Option, ValueOption } from '../declaration';
import type { ProblemText } from './problem-text';

// Where the scanner is in the words: the commands it has entered, each a
// level, and what it has read in each.

export interface Level {
  readonly command: Command;
  // The words that name the command's parents in its usage, such as bin/dev
  // run for run's subcommand gallery.
  readonly prefix: readonly string[];
  // The values of the options given, by their names in the values. A flag's
  // is true. A value that cannot be read, such as x for a number, is
  // undefined, so that the option still counts as given.
  readonly options: ReadonlyMap<string, unknown>;
  // Whether -- has ended the options, so that a word that starts with - is an
  // argument, or, in a command that passes words on, a passed-on word.
  readonly dashed: boolean;
  // The values of the positional arguments given, one for each word, in
  // order. A repeating last one has all the values from its place on. A value
  // that cannot be read is undefined, so that its word still takes its place.
  readonly positionals: readonly unknown[];
  readonly rest: readonly string[];
}

// An option given without its value, which the next word is.
export interface Pending {
  readonly key: string;
  readonly option: ValueOption;
}

// The first problem found, and the level whose usage follows it.
export interface Problem {
  readonly message: ProblemText;
  readonly level: Level;
}

// The kinds of an option word's meaning.
export const FOUND_OPTION_KINDS = ['help', 'option', 'unknown'] as const;
export type FoundOptionKind = (typeof FOUND_OPTION_KINDS)[number];

export interface FoundOptionBase {
  readonly kind: FoundOptionKind;
}

// The help option.
export interface FoundOptionHelp extends FoundOptionBase {
  readonly kind: 'help';
}

// One of the command's options, with its name in the values.
export interface FoundOptionOption extends FoundOptionBase {
  readonly kind: 'option';
  readonly key: string;
  readonly option: Option;
}

export interface FoundOptionUnknown extends FoundOptionBase {
  readonly kind: 'unknown';
}

// An option word's meaning in a command.
export type FoundOption = FoundOptionHelp | FoundOptionOption | FoundOptionUnknown;

export interface ScanState {
  // The levels entered before the current one, the outermost first.
  readonly outer: readonly Level[];
  // The level the next word belongs to.
  readonly current: Level;
  readonly pending: Pending | undefined;
  readonly problem: Problem | undefined;
  // Whether a word has had no place in the command, or a place it may not
  // take, such as an unknown option or an option given twice, so that the
  // places of the words after it are uncertain. A value that cannot be read,
  // such as x for a number, is a problem too, but its word has its place.
  readonly misplaced: boolean;
  // Whether the words after a problem can no longer be read, as after an
  // unknown subcommand.
  readonly stopped: boolean;
  // The first level whose help was asked for.
  readonly help: Level | undefined;
}
