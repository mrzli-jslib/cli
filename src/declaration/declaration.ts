import type { ArgumentsKindName, ValueKindName } from './kinds';

// What a command declares about its words, as data: its options, and either
// its subcommands or its positional arguments and whether it passes the rest
// of the line on. One declaration drives the reading of the words, the usage
// texts and the completion.

/**
 * Looks up the suggestions for a text value during completion, such as the
 * names of Git branches. It may be asynchronous, as when it runs a program.
 * Completion is the only time it is called.
 *
 * @param context What the words before the one being completed give, so that
 * the suggestions can follow them. A function that does not need it may leave
 * it out.
 * @returns The suggestions. Completion offers those that start with the word
 * being typed.
 *
 * @example
 * const branches: SuggestionSource = () => ['main', 'feature-a'];
 * const scripts: SuggestionSource = ({ positionals: { app } }) =>
 *   typeof app === 'string' ? listScripts(app) : [];
 */
export type SuggestionSource = (
  context: SuggestionContext,
) => readonly string[] | Promise<readonly string[]>;

/**
 * What the words before the one being completed give a text value's
 * suggestions: the values read so far of the command being completed, as
 * `Values` describes them, and of the commands it is a subcommand of. A value
 * that cannot be read, such as `x` for a number or a number outside its
 * constraints, is left out, as if it were not given. The values are
 * `unknown`, because a suggestion function is written inside the
 * declaration, before the declaration's types are known, so the function
 * checks a value's type before it uses it.
 *
 * @example
 * // For bin/dev deploy --dry-run alpha <Tab>:
 * const context: SuggestionContext = {
 *   name: 'deploy',
 *   options: { dryRun: true, region: undefined },
 *   positionals: { app: 'alpha', target: undefined },
 *   parents: [{ name: 'bin/dev', options: {} }],
 * };
 */
export interface SuggestionContext {
  /** The command's name, such as `deploy`, or the program's, such as `bin/dev`. */
  readonly name: string;
  /**
   * The values of its options given so far, by their names in the values. A
   * flag's is whether it was given. Another's is `undefined` when it was not
   * given.
   */
  readonly options: Readonly<Record<string, unknown>>;
  /**
   * The values of its positional arguments given so far, by their names,
   * none for a command with subcommands. A repeating one's is an array of the
   * values of its words before the one being completed. Another's is
   * `undefined` when it was not given.
   */
  readonly positionals: Readonly<Record<string, unknown>>;
  /** The commands that it is a subcommand of, the program first. */
  readonly parents: readonly SuggestionContextParent[];
}

/**
 * A command that the command being completed is a subcommand of, with the
 * values of its options, as a `SuggestionContext` gives them.
 *
 * @example
 * const parent: SuggestionContextParent = { name: 'bin/dev', options: { verbose: true } };
 */
export interface SuggestionContextParent {
  /** The command's name, such as `run`, or the program's, such as `bin/dev`. */
  readonly name: string;
  /** The values of its options, as in `SuggestionContext`. */
  readonly options: Readonly<Record<string, unknown>>;
}

/** The field that every kind of value has. */
export interface ValueKindBase {
  /** Which kind of value it is. */
  readonly kind: ValueKindName;
}

/**
 * One of a fixed list of choices, such as `code`.
 *
 * @template TChoice The choices, as a union of their texts.
 *
 * @example
 * const kind = { kind: 'choice', choices: ['markdown', 'code'] } as const;
 */
export interface ValueKindChoice<TChoice extends string = string> extends ValueKindBase {
  readonly kind: 'choice';
  readonly choices: readonly TChoice[];
}

/**
 * Choices of a fixed list, separated by commas, such as `unit,quick`. Empty
 * and repeated choices are left out.
 *
 * @template TChoice The choices, as a union of their texts.
 *
 * @example
 * const parts = { kind: 'list', choices: ['unit', 'quick', 'gpu'] } as const;
 */
export interface ValueKindList<TChoice extends string = string> extends ValueKindBase {
  readonly kind: 'list';
  readonly choices: readonly TChoice[];
}

/**
 * What a `number` or `numbers` value may require of each number: a whole
 * number, and the least and the greatest number, both included. A number that
 * does not meet them is a problem with the words, as one that cannot be read
 * is, and the help adds them to the description of the value's option or
 * positional argument.
 *
 * @example
 * const port = { kind: 'number', integer: true, min: 1, max: 65535 } as const;
 */
export interface NumberConstraints {
  /**
   * Whether each number must be whole, such as `3` or `3.0`, and a safe
   * integer, from -(2^53 - 1) to 2^53 - 1, so that it reads exactly. Left out,
   * a number may have a fraction. When it is `true`, `min` and `max` are safe
   * integers too.
   */
  readonly integer?: boolean;
  /** The least number, a finite one. Left out, there is none. */
  readonly min?: number;
  /** The greatest number, a finite one, at least `min`. Left out, there is none. */
  readonly max?: number;
}

/**
 * A decimal number: an optional `-`, then digits with at most one `.` before,
 * between or after them, such as `2`, `-1`, `1.25`, `1.` or `.5`. A `+` or an
 * exponent, as in `+1` or `1e3`, makes the value invalid, and so does a number
 * that does not meet its constraints.
 *
 * @example
 * const scale = { kind: 'number' } as const;
 * const runs = { kind: 'number', integer: true, min: 1 } as const;
 */
export interface ValueKindNumber extends ValueKindBase, NumberConstraints {
  readonly kind: 'number';
}

/**
 * Decimal numbers separated by commas, such as `1.25,2`, each written as a
 * `number` value is and each meeting the constraints. Repeated numbers are left
 * out.
 *
 * @example
 * const scales = { kind: 'numbers', min: 0.5, max: 4 } as const;
 */
export interface ValueKindNumbers extends ValueKindBase, NumberConstraints {
  readonly kind: 'numbers';
}

/**
 * Any text. Completion offers the suggestions when there are any.
 *
 * @example
 * const branch = { kind: 'text', suggestions: () => ['main'] } as const;
 */
export interface ValueKindText extends ValueKindBase {
  readonly kind: 'text';
  readonly suggestions?: SuggestionSource;
}

/**
 * The path of a file or folder. Completion asks the shell for file names.
 *
 * @example
 * const file = { kind: 'path' } as const;
 */
export interface ValueKindPath extends ValueKindBase {
  readonly kind: 'path';
}

/** The kind of value that an option or a positional argument takes. */
export type ValueKind =
  | ValueKindChoice
  | ValueKindList
  | ValueKindNumber
  | ValueKindNumbers
  | ValueKindText
  | ValueKindPath;

/**
 * The fields that every option has. Whether it has a value tells a flag from
 * an option with a value.
 */
export interface OptionBase {
  /** The name after `--`, such as `full` or `kind`. */
  readonly long: string;
  /** The name after `-`, such as `f` or `k`. */
  readonly short?: string;
  readonly description: string;
  /** The kind of value it takes; none for a flag. */
  readonly value?: ValueKind;
}

/**
 * An option without a value, such as `--full`. The help option, `-h` or
 * `--help`, belongs to every command, so no command declares it.
 *
 * @example
 * const full = { long: 'full', description: 'Show the whole output.' } as const;
 */
export interface FlagOption extends OptionBase {
  readonly value?: undefined;
}

/**
 * An option with a value, given as `--kind code` or `--kind=code`.
 *
 * @example
 * const kind = {
 *   long: 'kind',
 *   description: 'The kind of change.',
 *   value: { kind: 'choice', choices: ['markdown', 'code'] },
 *   placeholder: 'kind',
 *   required: false,
 * } as const;
 */
export interface ValueOption extends OptionBase {
  readonly value: ValueKind;
  /** The value's name in the usage, such as `kind` in `--kind <kind>`. */
  readonly placeholder: string;
  readonly required: boolean;
}

/** An option of a command: a flag, or an option with a value. */
export type Option = FlagOption | ValueOption;

/**
 * An argument after the options. A command declares its positional arguments
 * in order, the optional ones last. The last one may repeat.
 *
 * @example
 * const target = {
 *   name: 'target',
 *   description: 'The target to build.',
 *   value: { kind: 'choice', choices: ['app', 'cli'] },
 *   required: false,
 * } as const;
 * const units = {
 *   name: 'unit',
 *   description: 'A unit to test.',
 *   value: { kind: 'choice', choices: ['core', 'cli'] },
 *   required: false,
 *   repeating: true,
 * } as const;
 */
export interface Positional {
  /** The argument's name in the usage and in the values, such as `branch`. */
  readonly name: string;
  readonly description: string;
  readonly value: ValueKind;
  /** Whether it must be given, or, when it repeats, given at least once. */
  readonly required: boolean;
  /**
   * Whether it takes its values as separate words, such as `core cli`: one or
   * more, or any number when it is not required. Its value is then an array
   * of its kind's values, each word read as one, without repeats, in the
   * order first given. A `list` or `numbers` value repeats when it has the
   * same items in the same order. Only the last positional argument may
   * repeat. It takes every plain word left, so in a command that passes words
   * on, those begin only after `--`.
   */
  readonly repeating?: boolean;
}

/**
 * The words that a command passes on to a program, from the end of its own
 * options and positional arguments to the end of the line. The help adds the
 * rule for where they start to the description.
 *
 * @example
 * const rest = { placeholder: 'arguments', description: 'Go to the program.' } as const;
 * const command = {
 *   placeholder: 'command',
 *   description: 'The command to run.',
 *   required: true,
 * } as const;
 */
export interface Rest {
  /** Their name in the usage, such as `test arguments`. */
  readonly placeholder: string;
  readonly description: string;
  /** Whether at least one word must be passed on. Left out, none must. */
  readonly required?: boolean;
}

/** The field that every kind of arguments has. */
export interface ArgumentsBase {
  /** Which kind of arguments it is. */
  readonly kind: ArgumentsKindName;
}

/**
 * Subcommands: the command's first argument names one of them, and the words
 * after it are that subcommand's, such as `run app`. A whole program is one
 * command with subcommands, nested as deep as needed.
 *
 * @example
 * const programs = {
 *   kind: 'subcommands',
 *   placeholder: 'program',
 *   heading: 'Programs',
 *   commands: [app, gallery],
 * } as const;
 */
export interface ArgumentsSubcommands extends ArgumentsBase {
  readonly kind: 'subcommands';
  /** The subcommand's name in the usage, such as `program`. */
  readonly placeholder: string;
  /** The heading of their list in the help, such as `Programs`. */
  readonly heading: string;
  readonly commands: readonly Command[];
}

/**
 * The command's positional arguments and, when it passes them on, the rest of
 * the words.
 *
 * @example
 * const none = { kind: 'positionals', positionals: [] } as const;
 */
export interface ArgumentsPositionals extends ArgumentsBase {
  readonly kind: 'positionals';
  readonly positionals: readonly Positional[];
  readonly rest?: Rest;
}

/** What a command takes after its options. */
export type Arguments = ArgumentsSubcommands | ArgumentsPositionals;

/**
 * A command's declaration: its name, its texts for the help, its options and
 * its arguments. Write it `as const`, so that the values that `parse` reads
 * are typed from it.
 *
 * @example
 * const build = {
 *   name: 'build',
 *   summary: 'Build a target.',
 *   description: 'Build the app or another target.',
 *   options: { all: { long: 'all', description: 'Build every target.' } },
 *   arguments: { kind: 'positionals', positionals: [] },
 * } as const satisfies Command;
 */
export interface Command {
  /**
   * The word that names it, such as `verify`, or, for the program, the
   * program's name, such as `bin/dev`.
   */
  readonly name: string;
  /** One line, for the list of its parent's subcommands. */
  readonly summary: string;
  /** The help's prose, after the usage line. It may be empty. */
  readonly description: string;
  /**
   * Examples of the words after its name, which the help lists after the
   * options, each whole on a line of its own after the command's name.
   */
  readonly examples?: readonly string[];
  /** The help's prose after the lists of arguments and options. */
  readonly epilogue?: string;
  /**
   * Whether its parent's help and completion leave it out of the list of
   * subcommands, as for a command that only programs call. It is still read
   * when given.
   */
  readonly hidden?: boolean;
  /** Its options, by the names of their values, such as `skipGpu`. */
  readonly options: Readonly<Record<string, Option>>;
  readonly arguments: Arguments;
}
