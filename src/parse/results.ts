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
 *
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
