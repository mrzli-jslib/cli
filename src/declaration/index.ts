// What a program declares about its commands' words, the closed sets of kinds
// in it, and the runtime check of its shape.

export { checkCommand } from './check-command';
export type {
  Arguments,
  ArgumentsBase,
  ArgumentsPositionals,
  ArgumentsSubcommands,
  Command,
  FlagOption,
  NumberConstraints,
  Option,
  OptionBase,
  Positional,
  Rest,
  SuggestionContext,
  SuggestionContextParent,
  SuggestionSource,
  ValueKind,
  ValueKindBase,
  ValueKindChoice,
  ValueKindList,
  ValueKindNumber,
  ValueKindNumbers,
  ValueKindPath,
  ValueKindText,
  ValueOption,
} from './declaration';
export { ARGUMENTS_KIND_NAMES, VALUE_KIND_NAMES } from './kinds';
export type { ArgumentsKindName, ValueKindName } from './kinds';
