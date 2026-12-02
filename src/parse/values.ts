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
} from '../declaration';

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
 * @template TCommand The type of the command's declaration, or a union of
 * such types.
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
 * @template TCommand The type of the command's declaration, from which the
 * values are typed.
 *
 * @example
 * type BuildValues = Values<typeof build>;
 * // { options: { all: boolean }; positionals: { target: 'app' | 'cli' | undefined } }
 */
export type Values<TCommand extends Command> = {
  readonly options: OptionValues<TCommand['options']>;
} & ArgumentValues<TCommand['arguments']>;
