import type { Command } from '../declaration';
import type { Values } from './values';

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

/** The outcomes of `parse`. */
export const PARSE_OUTCOMES = ['parsed', 'help', 'error'] as const;
/** An outcome of `parse`, such as `'parsed'`. */
export type ParseOutcome = (typeof PARSE_OUTCOMES)[number];

/** The field that every result of `parse` has. */
export interface ParseResultBase {
  /** Which result it is. */
  readonly outcome: ParseOutcome;
}

/**
 * The values to run the command with.
 *
 * @template TCommand The type of the command's declaration, from which the
 * values are typed.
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

/** The kinds of what can be the only thing wrong with words. */
export const PARSE_PROBLEM_KINDS = ['missing-subcommand', 'missing-positional'] as const;
/** A kind of problem, such as `'missing-subcommand'`. */
export type ParseProblemKind = (typeof PARSE_PROBLEM_KINDS)[number];

/** The field that every problem of `ParseProblem` has. */
export interface ParseProblemBase {
  /** Which problem it is. */
  readonly kind: ParseProblemKind;
}

/**
 * A command that needs a subcommand was given none.
 *
 * @example
 * const problem: ParseProblemMissingSubcommand = { kind: 'missing-subcommand' };
 */
export interface ParseProblemMissingSubcommand extends ParseProblemBase {
  readonly kind: 'missing-subcommand';
}

/**
 * A required positional argument was not given.
 *
 * @example
 * const problem: ParseProblemMissingPositional = { kind: 'missing-positional', name: 'app' };
 */
export interface ParseProblemMissingPositional extends ParseProblemBase {
  readonly kind: 'missing-positional';
  /** The argument's name, as the command declares it, such as `'app'`. */
  readonly name: string;
}

/**
 * What was the only thing wrong with the words, for a program that adds to
 * the error by kind.
 */
export type ParseProblem = ParseProblemMissingSubcommand | ParseProblemMissingPositional;

/**
 * Words the command cannot read: the error to print, with its exit code. When
 * only one thing is wrong and it is of a kind of `ParseProblem`, `problem`
 * says which. A command that needs a subcommand and is given none gives its
 * whole help in place of a problem and its usage.
 *
 * @example
 * const result: ParseResultError = {
 *   outcome: 'error',
 *   message: 'Unknown option: --x\nUsage: bin/dev build [--all]',
 *   exitCode: 2,
 * };
 *
 * @example
 * const result: ParseResultError = {
 *   outcome: 'error',
 *   message: 'Usage: bin/dev <command> [<arguments>...]\n\nCommands:\n  build  Build a target.',
 *   exitCode: 2,
 *   problem: { kind: 'missing-subcommand' },
 * };
 *
 * @example
 * const result: ParseResultError = {
 *   outcome: 'error',
 *   message: 'No app given.\nUsage: bin/dev run <app>',
 *   exitCode: 2,
 *   problem: { kind: 'missing-positional', name: 'app' },
 * };
 */
export interface ParseResultError extends ParseResultBase, UsageError {
  readonly outcome: 'error';
  /**
   * The problem, then the command's usage, on lines of their own; when
   * `problem` is `{ kind: 'missing-subcommand' }`, the command's whole help.
   */
  readonly message: string;
  /**
   * What is wrong, when that is the only thing and it is of a kind of
   * `ParseProblem`: a subcommand or a positional argument is missing. A
   * program can then add to the help or the error by kind, such as an
   * epilogue that lists its apps when the missing positional is `app`. Left
   * out for any other error, also when such a problem comes with another.
   * Several missing positional arguments are one problem: the first. Missing required
   * passed-on words with a missing positional argument leave it out.
   * `ParseProblem` may gain kinds; a program handles the kinds it knows.
   */
  readonly problem?: ParseProblem;
}

/**
 * What reading a command's words gives: its values, the help, or an error.
 *
 * @template TCommand The type of the command's declaration, from which the
 * values are typed.
 */
export type ParseResult<TCommand extends Command> =
  | ParseResultParsed<TCommand>
  | ParseResultHelp
  | ParseResultError;
