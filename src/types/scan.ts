import type { Command, Option, ValueOption } from './declaration';
import type { ProblemText } from './values';

// Where the scanner is in the words: the commands it has entered, each a
// level, and what it has read in each.

// Whether a level still reads its own options, or its arguments: the
// subcommand's name, the positional arguments and the rest.
export type Phase = 'options' | 'arguments';

export interface Level {
  readonly command: Command;
  // The words that name the command's parents in its usage, such as bin/dev
  // run for run's subcommand gallery.
  readonly prefix: readonly string[];
  // The values of the options given, by their names in the values. A flag's
  // is true.
  readonly options: ReadonlyMap<string, unknown>;
  readonly phase: Phase;
  // Whether -- has ended the options, so that a word that starts with - is an
  // argument.
  readonly dashed: boolean;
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

export interface FoundOptionBase {
  readonly kind: 'help' | 'option' | 'unknown';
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
  // Whether the words after a problem can no longer be read, as after an
  // unknown subcommand.
  readonly stopped: boolean;
  // The first level whose help was asked for.
  readonly help: Level | undefined;
}
