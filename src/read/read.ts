import { checkStrings, checkWidth } from '../check';
import { completeWords, formatCompletion } from '../complete';
import { checkCommand, type Command } from '../declaration';
import { parseWords } from '../parse';
import { DEFAULT_WIDTH } from '../usage';
import type { ReadResult } from './results';

// The first word of Archon's completion request, which a shell's completion
// function sends on Tab.
const COMPLETE_REQUEST = '__complete';

/**
 * Reads a program's words: the one entry point for a program that runs its
 * commands, prints their help and completes them.
 *
 * When the first word is `__complete`, the words are Archon's completion
 * request: the rest are the words after the program's name, the last one
 * being typed. `read` completes them as `complete` does and gives the text to
 * print, as `completionOutput` formats it. Otherwise, it reads the words as
 * `parse` does. A program must not declare a command named `__complete`,
 * because `read` takes that first word as the request.
 *
 * @template TCommand The type of the program's declaration, from which the
 * values are typed.
 * @param program The program's declaration, written `as const` so that the
 * values are typed from it.
 * @param words The words after the program's name.
 * @param width The width, in columns, that the help and the usage wrap at,
 * such as the terminal's. The default is 80.
 * @returns A promise of what to do: run with the values (`'parsed'`), print
 * the help to the standard output and end with exit code 0 (`'help'`), print
 * the error to the standard error and end with its exit code (`'error'`),
 * whose `problem` says what is wrong when that is the only thing, such as a
 * missing subcommand, in which case the message is the command's whole help,
 * or print the completion text to the standard output
 * (`'completion'`). It is a promise because a text value's suggestions may be
 * looked up asynchronously.
 * @throws {Error} At once, before a promise is returned, when `program` is not
 * a command declaration, `words` is not an array of strings, or `width` is not
 * a positive integer. The message names the part that does not fit. The
 * promise rejects when a suggestion source throws or rejects.
 *
 * @example
 * const result = await read(program, ['__complete', 'ver']);
 * // { outcome: 'completion', text: 'words\nverify\n' }
 */
export function read<const TCommand extends Command>(
  program: TCommand,
  words: readonly string[],
  width: number = DEFAULT_WIDTH,
): Promise<ReadResult<TCommand>> {
  checkCommand(program, 'program');
  checkStrings(words, 'words');
  checkWidth(width, 'width');
  const [first, ...rest] = words;
  if (first === COMPLETE_REQUEST) {
    return completeWords(program, rest).then((completion): ReadResult<TCommand> => ({
      outcome: 'completion',
      text: formatCompletion(completion),
    }));
  }
  return Promise.resolve(parseWords(program, words, width));
}
