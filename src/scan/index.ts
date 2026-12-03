// The scanner that reading and completion share. It reads a command's words
// by its declaration into a state, with the values that the words give and
// the problems that it finds. The usage texts take the help option's names,
// an option's name, whether the last positional argument repeats and what a
// number value takes from it, so that they show what the scanner reads.

export { optionValues, positionalValues, repeatingValues } from './level-values';
export { hasConstraints, numberRequirement } from './number-requirement';
export { plain } from './problem-text';
export type { ProblemText } from './problem-text';
export { readValue, sameValue } from './read-value';
export {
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
} from './scan';
export type { Level, Problem, ScanState } from './state';
