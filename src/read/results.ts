import type { Command } from '../declaration';
import type { ParseResult } from '../parse';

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
