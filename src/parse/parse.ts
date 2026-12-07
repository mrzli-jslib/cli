import { ensureNotUndefined } from '@mrzli-jslib/assert';

import { checkString, checkStrings, checkWidth } from '../check';
import { checkCommand, type Command } from '../declaration';
import {
  levelsOf,
  optionName,
  optionValues,
  plain,
  positionalValues,
  scanWords,
  startScan,
  type Level,
  type Problem,
  type ScanState,
} from '../scan';
import { DEFAULT_WIDTH, formatProblem, helpText, usageText } from '../usage';
import type { ParseProblem, ParseResult, UsageError } from './results';
import type { Values } from './values';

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
 * Otherwise, the first problem is reported, followed by the usage of the
 * command or subcommand it is in. A command that needs a subcommand and is
 * given none, with nothing else wrong, gives its whole help as the error,
 * with `problem` set to `{ kind: 'missing-subcommand' }`. A required positional
 * argument that is missing, with nothing else wrong, is reported as usual,
 * with `problem` set to `{ kind: 'missing-positional', name }`.
 *
 * @template TCommand The type of the program's declaration, from which the
 * values are typed.
 * @param command The program's declaration, written `as const` so that the
 * values are typed from it. Its name, such as `bin/dev`, starts the usage.
 * @param words The words after the program's name.
 * @param width The width, in columns, that the help, the usage and a long
 * list of choices in a problem wrap at, such as the terminal's. The default
 * is 80.
 * @returns The values to run with, the help text, or an error with exit code
 * `USAGE_EXIT_CODE`.
 * @throws {Error} When `command` is not a command declaration, `words` is not
 * an array of strings, or `width` is not a positive integer. The message
 * names the part that does not fit, such as
 * `'words' must be an array of strings, got [1]`.
 *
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
  const found = finalProblem(state);
  if (found !== undefined) {
    const { problem, parseProblem } = found;
    const { command: failed, prefix: parents } = problem.level;
    return {
      outcome: 'error',
      ...errorOf(failed, parents, formatProblem(problem.message, width), width),
      ...(parseProblem === undefined ? {} : { problem: parseProblem }),
    };
  }
  if (state.current.command.arguments.kind === 'subcommands') {
    // Only the subcommand is missing. The command's help serves better than a
    // problem there, as git and cargo show.
    const { command: bare, prefix: parents } = state.current;
    return {
      outcome: 'error',
      message: helpText(bare, parents, width),
      exitCode: USAGE_EXIT_CODE,
      problem: { kind: 'missing-subcommand' },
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
 *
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

// The problem to report, and its kind when it is the only thing wrong.
interface FoundProblem {
  readonly problem: Problem;
  readonly parseProblem?: ParseProblem;
}

// What a level lacks, and the kind of it when it is of one.
interface Missing {
  readonly message: string;
  readonly parseProblem?: ParseProblem;
}

// The first problem: one the scanner found, or else what the words leave
// missing, from the outermost level in. A missing subcommand is not one,
// since the command's help takes its place. Only a missing positional
// argument has a kind here, and only when the scanner found nothing, so that
// nothing else is wrong. When several positional arguments are missing, it
// is the first. Required passed-on words that are missing too leave it out.
function finalProblem(state: ScanState): FoundProblem | undefined {
  if (state.problem !== undefined) {
    return { problem: state.problem };
  }
  if (state.pending !== undefined) {
    return {
      problem: {
        message: plain(`${optionName(state.pending.option)} needs a value.`),
        level: state.current,
      },
    };
  }
  for (const level of levelsOf(state)) {
    const missing = missingOf(level);
    if (missing !== undefined) {
      return {
        problem: { message: plain(missing.message), level },
        parseProblem: missing.parseProblem,
      };
    }
  }
  return undefined;
}

// What the level lacks: a required option, a required positional argument or
// required passed-on words; undefined when it lacks nothing.
function missingOf(level: Level): Missing | undefined {
  const { options, arguments: declared } = level.command;
  const option = Object.entries(options).find(
    ([key, declaredOption]) =>
      declaredOption.value !== undefined && declaredOption.required && !level.options.has(key),
  );
  if (option !== undefined) {
    return { message: `Missing option: ${optionName(option[1])}` };
  }
  if (declared.kind === 'subcommands') {
    return undefined;
  }
  const lacksRest = declared.rest?.required === true && level.rest.length === 0;
  const positional = declared.positionals
    .slice(level.positionals.length)
    .find((candidate) => candidate.required);
  if (positional !== undefined) {
    // Required passed-on words that are missing too make it more than one
    // thing.
    return {
      message: `No ${positional.name} given.`,
      parseProblem: lacksRest ? undefined : { kind: 'missing-positional', name: positional.name },
    };
  }
  return declared.rest !== undefined && lacksRest
    ? { message: `No ${declared.rest.placeholder} given.` }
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
  return declared.rest === undefined
    ? { options, positionals: byName }
    : { options, positionals: byName, rest };
}
