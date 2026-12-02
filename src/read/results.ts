import type { Command } from '../declaration';
import { PARSE_OUTCOMES, type ParseResult } from '../parse';

/** The outcomes of `read`: those of `parse`, and the completion. */
export const READ_OUTCOMES: readonly [...typeof PARSE_OUTCOMES, 'completion'] = [
  ...PARSE_OUTCOMES,
  'completion',
];
/** An outcome of `read`, such as `'completion'`. */
export type ReadOutcome = (typeof READ_OUTCOMES)[number];

/**
 * The field that every result of `read` has. The results of `parse` have it
 * through `ParseResultBase`, whose outcomes are among these.
 */
export interface ReadResultBase {
  /** Which result it is. */
  readonly outcome: ReadOutcome;
}

/**
 * The completion text for Archon's completion request, to print to the
 * standard output.
 *
 * @example
 * const result: ReadResultCompletion = { outcome: 'completion', text: 'words\nverify\n' };
 */
export interface ReadResultCompletion extends ReadResultBase {
  readonly outcome: 'completion';
  readonly text: string;
}

/**
 * What reading a program's words gives: a result of `parse`, or the
 * completion text for Archon's completion request.
 *
 * @template TCommand The type of the program's declaration, from which the
 * values are typed.
 */
export type ReadResult<TCommand extends Command> = ParseResult<TCommand> | ReadResultCompletion;
