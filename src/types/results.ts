import type {
  ArgumentsPositionals,
  ArgumentsSubcommands,
  Command,
  Option,
  Positional,
  ValueKindChoice,
  ValueKindList,
  ValueKindNumber,
  ValueKindNumbers,
  ValueOption,
} from './declaration';

// The typed values that a declaration's words are read into, inferred from a
// declaration written as const.

type Presence<TRequired, TValue> = TRequired extends true ? TValue : TValue | undefined;

// A value of its kind: a choice, the list's choices, a number, the numbers of
// a list, or the text of a free value or a path.
type KindValue<TKind> =
  TKind extends ValueKindChoice<infer TChoice>
    ? TChoice
    : TKind extends ValueKindList<infer TChoice>
      ? readonly TChoice[]
      : TKind extends ValueKindNumber
        ? number
        : TKind extends ValueKindNumbers
          ? readonly number[]
          : string;

// A flag is whether it was given. Another option's value is undefined when it
// was not given, unless it is required.
type OptionValue<TOption extends Option> = TOption extends ValueOption
  ? Presence<TOption['required'], KindValue<TOption['value']>>
  : boolean;

type OptionValues<TOptions extends Readonly<Record<string, Option>>> = {
  readonly [TKey in keyof TOptions]: OptionValue<TOptions[TKey]>;
};

// Several values, with at least one when they are required.
type Several<TRequired, TValue> = TRequired extends true
  ? readonly [TValue, ...TValue[]]
  : readonly TValue[];

// A repeating positional argument's value is an array of its kind's values.
// Another's is the value, undefined when it was not given, unless it is
// required.
type Repetition<TRepeating, TRequired, TValue> = TRepeating extends true
  ? Several<TRequired, TValue>
  : Presence<TRequired, TValue>;

// A positional argument's repeating, which is unknown when it is left out, so
// that it does not repeat.
type RepeatingOf<TPositional> = TPositional extends { readonly repeating?: infer TRepeating }
  ? TRepeating
  : undefined;

// The passed-on words' required, which is unknown when it is left out, so
// that they are not required.
type RestRequiredOf<TRest> = TRest extends { readonly required?: infer TRequired }
  ? TRequired
  : undefined;

type PositionalValues<TList extends readonly Positional[]> = {
  readonly [TPositional in TList[number] as TPositional['name']]: Repetition<
    RepeatingOf<TPositional>,
    TPositional['required'],
    KindValue<TPositional['value']>
  >;
};

type ArgumentValues<TArguments> = TArguments extends ArgumentsSubcommands
  ? { readonly subcommand: SubcommandValues<TArguments['commands'][number]> }
  : TArguments extends ArgumentsPositionals
    ? { readonly positionals: PositionalValues<TArguments['positionals']> } & (TArguments extends {
        readonly rest: infer TRest extends object;
      }
        ? { readonly rest: Several<RestRequiredOf<TRest>, string> }
        : unknown)
    : never;

/**
 * The subcommand given, with its name and its own values. For a union of
 * commands, it is the union of their values, so a check of `name` narrows it.
 *
 * @example
 * type Given = SubcommandValues<typeof build | typeof verify>;
 * // { name: 'build'; options: ...; positionals: ... } | { name: 'verify'; ... }
 */
export type SubcommandValues<TCommand> = TCommand extends Command
  ? { readonly name: TCommand['name'] } & Values<TCommand>
  : never;

/**
 * The values of a command's words, typed from its declaration: `options`, by
 * the names the declaration gives them, and either `subcommand`, the values of
 * the subcommand given, or `positionals`, by their names, and `rest`, when the
 * command passes words on, typed as holding at least one when they are
 * required. A flag is `true` when given. A repeating positional argument is
 * an array of its values, empty when none is given, and typed as holding at
 * least one when it is required. Any other option or positional argument is
 * `undefined` when not given, unless it is required.
 *
 * @example
 * type BuildValues = Values<typeof build>;
 * // { options: { all: boolean }; positionals: { target: 'app' | 'cli' | undefined } }
 */
export type Values<TCommand extends Command> = {
  readonly options: OptionValues<TCommand['options']>;
} & ArgumentValues<TCommand['arguments']>;

/**
 * An error to print, with the exit code to end with.
 *
 * @example
 * const error: UsageError = { message: 'Unknown option: --x\nUsage: bin/dev', exitCode: 2 };
 */
export interface UsageError {
  /** The problem, then the command's usage, on lines of their own. */
  readonly message: string;
  readonly exitCode: number;
}

/** The field that every result of `parse` has. */
export interface ParseResultBase {
  /** Which result it is. */
  readonly outcome: 'parsed' | 'help' | 'error';
}

/**
 * The values to run the command with.
 *
 * @example
 * const result: ParseResultParsed<typeof build> = {
 *   outcome: 'parsed',
 *   values: { options: { all: false }, positionals: { target: 'app' } },
 * };
 */
export interface ParseResultParsed<TCommand extends Command> extends ParseResultBase {
  readonly outcome: 'parsed';
  readonly values: Values<TCommand>;
}

/**
 * The help that the words asked for, to print, ending with exit code 0.
 *
 * @example
 * const result: ParseResultHelp = { outcome: 'help', text: 'Usage: bin/dev build' };
 */
export interface ParseResultHelp extends ParseResultBase {
  readonly outcome: 'help';
  readonly text: string;
}

/**
 * Words the command cannot read: the error to print, with its exit code. When
 * the words name no subcommand of a command that needs one, and nothing else
 * is wrong, the message is that command's whole help in place of a problem
 * and its usage, and `missingSubcommand` is `true`.
 *
 * @example
 * const result: ParseResultError = {
 *   outcome: 'error',
 *   message: 'Unknown option: --x\nUsage: bin/dev build [--all]',
 *   exitCode: 2,
 * };
 * @example
 * const result: ParseResultError = {
 *   outcome: 'error',
 *   message: 'Usage: bin/dev <command> [<arguments>...]\n\nCommands:\n  build  Build a target.',
 *   exitCode: 2,
 *   missingSubcommand: true,
 * };
 */
export interface ParseResultError extends ParseResultBase, UsageError {
  readonly outcome: 'error';
  /**
   * The problem, then the command's usage, on lines of their own; when
   * `missingSubcommand` is `true`, the command's whole help.
   */
  readonly message: string;
  /**
   * `true` when the words name no subcommand of a command that needs one, and
   * nothing else is wrong, so that the message is that command's whole help.
   * A program can then add to it as it adds to the help that was asked for,
   * such as an epilogue that lists its apps. Left out for other errors.
   */
  readonly missingSubcommand?: true;
}

/** What reading a command's words gives: its values, the help, or an error. */
export type ParseResult<TCommand extends Command> =
  | ParseResultParsed<TCommand>
  | ParseResultHelp
  | ParseResultError;

/** The field that every completion has. */
export interface CompletionBase {
  /** Which completion it is. */
  readonly kind: 'files' | 'words';
}

/**
 * The shell completes file names, for a path.
 *
 * @example
 * const completion: CompletionFiles = { kind: 'files' };
 */
export interface CompletionFiles extends CompletionBase {
  readonly kind: 'files';
}

/**
 * The whole words that can replace the word being typed.
 *
 * @example
 * const completion: CompletionWords = { kind: 'words', words: ['--kind=code'] };
 */
export interface CompletionWords extends CompletionBase {
  readonly kind: 'words';
  readonly words: readonly string[];
}

/** What can come next on a half-typed line. */
export type Completion = CompletionFiles | CompletionWords;

/**
 * The completion text for Archon's completion request, to print to the
 * standard output.
 *
 * @example
 * const result: ReadResultCompletion = { outcome: 'completion', text: 'words\nverify\n' };
 */
export interface ReadResultCompletion {
  readonly outcome: 'completion';
  readonly text: string;
}

/**
 * What reading a program's words gives: a result of `parse`, or the
 * completion text for Archon's completion request.
 */
export type ReadResult<TCommand extends Command> = ParseResult<TCommand> | ReadResultCompletion;
