import { ensureNotUndefined } from '@mrzli-jslib/assert';

import type { Command } from './types/declaration';
import type { ParseResult, UsageError, Values } from './types/results';
import type { Level, Problem, ScanState } from './types/scan';
import { helpText, usageText } from './usage';
import { checkCommand, checkString, checkStrings, checkWidth } from './utils/check';
import { DEFAULT_WIDTH } from './utils/defaults';
import { optionValues, positionalValues } from './utils/level-values';
import { levelsOf, optionName, scanWords, startScan } from './utils/scan';
import { formatProblem, plain } from './utils/values';

/**
 * The exit code for words that a command cannot read, such as an unknown
 * option.
 *
 * @example
 * process.exitCode = USAGE_EXIT_CODE;
 */
export const USAGE_EXIT_CODE = 2;

/**
 * Reads a program's words by its declaration. A program is one command whose
 * subcommands are its commands, nested as deep as needed, so the values hold
 * the subcommand given, with its name and its own values.
 *
 * A command's options may come before, between and after its positional
 * arguments, in any order. `--` ends them, and `-` alone is a plain word. A
 * repeating last positional argument takes every plain word left, each as one
 * of its values. In a command that passes words on, `--` also ends its own
 * words: all the words after it are passed on, and the positional arguments
 * not given before it stay unset, or are missing if required. The words the
 * command passes on, which are not read, begin at the first word after its
 * positional arguments are all given, also one that starts with `-`, or at
 * its first plain word when it has none, and only after `--` when its last
 * positional argument repeats. A positional value that cannot be read still
 * takes its place, so they begin after it. A parent's options come before its
 * subcommand's name, after which the words are the subcommand's. A help
 * option, `-h` or `--help`, wherever an option may come, asks for the help of
 * the command or subcommand it is given at, whatever else is wrong.
 * A command that needs a subcommand and is given none, with nothing else
 * wrong, gives its help as an error of its own. Otherwise, the first problem
 * is reported, followed by the usage of the command or subcommand it is in.
 *
 * @param command The program's declaration, written `as const` so that the
 * values are typed from it. Its name, such as `bin/dev`, starts the usage.
 * @param words The words after the program's name.
 * @param width The width, in columns, that the help, the usage and a long
 * list of choices in a problem wrap at, such as the terminal's. The default
 * is 80.
 * @returns The values to run with, the help text, the help of a command whose
 * subcommand is missing, to print where an error is printed, with exit code
 * `USAGE_EXIT_CODE`, or an error with that exit code.
 * @throws {Error} When `command` is not a command declaration, `words` is not
 * an array of strings, or `width` is not a positive integer. The message
 * names the part that does not fit, such as
 * `'words' must be an array of strings, got [1]`.
 * @example
 * const result = parse(program, ['build', '--all']);
 * // { outcome: 'parsed', values: { options: {}, subcommand: {
 * //   name: 'build', options: { all: true }, positionals: { target: undefined } } } }
 */
export function parse<const TCommand extends Command>(
  command: TCommand,
  words: readonly string[],
  width: number = DEFAULT_WIDTH,
): ParseResult<TCommand> {
  checkCommand(command, 'command');
  checkStrings(words, 'words');
  checkWidth(width, 'width');
  return parseWords(command, words, width);
}

// parse() for arguments already checked.
export function parseWords<TCommand extends Command>(
  command: TCommand,
  words: readonly string[],
  width: number,
): ParseResult<TCommand> {
  const state = scanWords(startScan(command, []), words);
  if (state.help !== undefined) {
    const { command: asked, prefix: parents } = state.help;
    return { outcome: 'help', text: helpText(asked, parents, width) };
  }
  const problem = finalProblem(state);
  if (problem === 'no-subcommand') {
    const { command: bare, prefix: parents } = state.current;
    return {
      outcome: 'help-error',
      message: helpText(bare, parents, width),
      exitCode: USAGE_EXIT_CODE,
    };
  }
  if (problem) {
    const { command: failed, prefix: parents } = problem.level;
    return {
      outcome: 'error',
      ...errorOf(failed, parents, formatProblem(problem.message, width), width),
    };
  }
  // The values are built from the declaration as Values describes them.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return { outcome: 'parsed', values: levelValues(levelsOf(state)) as Values<TCommand> };
}

/**
 * Gives the error for words that a command cannot take: the problem, the
 * command's usage and exit code `USAGE_EXIT_CODE`, in the form that `parse`
 * reports its own problems. A command reports this way the problems that its
 * declaration cannot express, such as two options that exclude each other.
 *
 * @param command The command's declaration.
 * @param prefix The words that name the command's parents, such as
 * `['bin/dev']` for the program `bin/dev`'s command `build`.
 * @param problem The problem, as a sentence.
 * @param width The width, in columns, that the usage wraps at. The default is
 * 80.
 * @returns The error.
 * @throws {Error} When `command` is not a command declaration, `prefix` is not
 * an array of strings, `problem` is not a string, or `width` is not a positive
 * integer. The message names the part that does not fit.
 * @example
 * usageError(build, ['bin/dev'], '--all takes no target.');
 * // { message: '--all takes no target.\nUsage: bin/dev build [--all] [<target>]', exitCode: 2 }
 */
export function usageError(
  command: Command,
  prefix: readonly string[],
  problem: string,
  width: number = DEFAULT_WIDTH,
): UsageError {
  checkCommand(command, 'command');
  checkStrings(prefix, 'prefix');
  checkString(problem, 'problem');
  checkWidth(width, 'width');
  return errorOf(command, prefix, problem, width);
}

function errorOf(
  command: Command,
  prefix: readonly string[],
  problem: string,
  width: number,
): UsageError {
  return {
    message: `${problem}\n${usageText(command, prefix, width)}`,
    exitCode: USAGE_EXIT_CODE,
  };
}

// The first problem: one the scanner found, or else what the words leave
// missing, from the outermost level in. When all that is missing is the
// innermost command's subcommand, it is 'no-subcommand', since the help
// serves better than a problem there.
function finalProblem(state: ScanState): Problem | 'no-subcommand' | undefined {
  if (state.problem) {
    return state.problem;
  }
  if (state.pending) {
    return {
      message: plain(`${optionName(state.pending.option)} needs a value.`),
      level: state.current,
    };
  }
  for (const level of levelsOf(state)) {
    const message = missing(level, level === state.current);
    if (message === NO_SUBCOMMAND) {
      return 'no-subcommand';
    }
    if (message) {
      return { message: plain(message), level };
    }
  }
  return undefined;
}

// What missing() gives when only the subcommand is lacking.
const NO_SUBCOMMAND = Symbol('no subcommand');

// What the level lacks: a required option, a required positional argument,
// required passed-on words or, at the innermost level, its subcommand.
function missing(level: Level, innermost: boolean): string | typeof NO_SUBCOMMAND | undefined {
  const { options, arguments: declared } = level.command;
  const option = Object.entries(options).find(
    ([key, declaredOption]) =>
      declaredOption.value !== undefined && declaredOption.required && !level.options.has(key),
  );
  if (option) {
    return `Missing option: ${optionName(option[1])}`;
  }
  if (declared.kind === 'subcommands') {
    return innermost ? NO_SUBCOMMAND : undefined;
  }
  const positional = declared.positionals
    .slice(level.positionals.length)
    .find((candidate) => candidate.required);
  if (positional) {
    return `No ${positional.name} given.`;
  }
  return declared.rest?.required && level.rest.length === 0
    ? `No ${declared.rest.placeholder} given.`
    : undefined;
}

// The values from the outermost level in: its options, and its subcommand's
// values or its positional arguments and rest.
function levelValues(levels: readonly Level[]): Readonly<Record<string, unknown>> {
  const [level, ...inner] = levels;
  const { command, options: given, positionals, rest } = ensureNotUndefined(level, 'level');
  const options = optionValues(command.options, given);
  const declared = command.arguments;
  if (declared.kind === 'subcommands') {
    const subcommand = ensureNotUndefined(inner[0], 'subcommand level');
    return { options, subcommand: { name: subcommand.command.name, ...levelValues(inner) } };
  }
  const byName = positionalValues(declared.positionals, positionals);
  return declared.rest ? { options, positionals: byName, rest } : { options, positionals: byName };
}
