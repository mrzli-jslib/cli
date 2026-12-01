// The closed sets of kinds in a declaration, as lists that the runtime checks
// read.

/** The kinds of values that an option or a positional argument can take. */
export const VALUE_KIND_NAMES = ['choice', 'list', 'number', 'numbers', 'text', 'path'] as const;
/** The name of a kind of value, such as `'choice'`. */
export type ValueKindName = (typeof VALUE_KIND_NAMES)[number];

/** The kinds of arguments that a command can take. */
export const ARGUMENTS_KIND_NAMES = ['subcommands', 'positionals'] as const;
/** The name of a kind of arguments, such as `'subcommands'`. */
export type ArgumentsKindName = (typeof ARGUMENTS_KIND_NAMES)[number];
