import { ensureNever } from '@mrzli-jslib/assert';

import type { Command, ValueKind } from './types/declaration';
import type { Completion } from './types/results';
import type { Level } from './types/scan';
import { checkCommand, checkCompletion, checkStrings } from './utils/check';
import { DEFAULT_WIDTH } from './utils/defaults';
import { findOption, HELP_LONG, optionName, scanWords, splitInline, startScan } from './utils/scan';

// Completion of a half-typed line. The scanner reads the words before the one
// being typed as parse() does, so that completion stops where the passed-on
// words begin and after a problem, such as an unknown option, where it offers
// nothing.

const NOTHING: Completion = { kind: 'words', words: [] };
const FILES: Completion = { kind: 'files' };

/**
 * Completes a half-typed line by a command's declaration. The words before
 * the last are read as `parse` reads them. The last is the word being typed,
 * which may be empty. Completion offers the whole words that can replace it:
 * subcommands, which leave out hidden ones, values of a positional argument
 * or an option, and the command's options with `--help`, leaving out those
 * already given. An option with a value is offered as `--name=`, except a
 * path option. A list of choices completes its last choice. A path asks the
 * shell for file names. Completion offers nothing after a problem with the
 * words, such as an unknown option, and nothing for the words that the
 * command passes on.
 *
 * @param command The command's declaration.
 * @param words The words after the command's name, the last one being typed.
 * No words means an empty word being typed.
 * @returns The completion. It is a promise, because a text value's
 * suggestions may be looked up asynchronously.
 * @throws {Error} When `command` is not a command declaration, or `words` is
 * not an array of strings. The message names the part that does not fit. The
 * promise rejects when a suggestion source throws or rejects.
 * @example
 * await complete(program, ['verify', '--kind=co']);
 * // { kind: 'words', words: ['--kind=code'] }
 */
export async function complete(command: Command, words: readonly string[]): Promise<Completion> {
  checkCommand(command, 'command');
  checkStrings(words, 'words');
  return await completeWords(command, words);
}

/**
 * Formats a completion as Archon's completion contract prints it: its kind,
 * `files` or `words`, on the first line, then one word per line, each line
 * ending with a newline.
 *
 * @param completion The completion, as `complete` gives it.
 * @returns The text to print.
 * @throws {Error} When `completion` is not a completion. The message names the
 * part that does not fit.
 * @example
 * completionOutput({ kind: 'words', words: ['code', 'tooling'] });
 * // 'words\ncode\ntooling\n'
 */
export function completionOutput(completion: Completion): string {
  checkCompletion(completion, 'completion');
  return completion.kind === 'files'
    ? 'files\n'
    : ['words', ...completion.words].map((line) => `${line}\n`).join('');
}

async function completeWords(command: Command, words: readonly string[]): Promise<Completion> {
  const typed = words.at(-1) ?? '';
  // The width only shapes the problems' texts, which completion does not show.
  const state = scanWords(startScan(command, []), words.slice(0, -1), DEFAULT_WIDTH);
  if (state.problem) {
    return NOTHING;
  }
  if (state.pending) {
    return await valueCompletion(state.pending.option.value, typed, '');
  }
  const level = state.current;
  // A lone - is a plain word, but under the cursor it starts an option.
  if (level.phase === 'options' && typed.startsWith('-')) {
    return await optionCompletion(level, typed);
  }
  const argument = await argumentCompletion(level, typed);
  // A command that has no options of its own and passes the words on, such as
  // run cli, leaves the empty word to the program.
  const passesOn =
    level.command.arguments.kind === 'positionals' &&
    level.command.arguments.rest !== undefined &&
    Object.keys(level.command.options).length === 0;
  if (argument.kind === 'files' || level.phase === 'arguments' || typed !== '' || passesOn) {
    return argument;
  }
  // An empty word before the arguments may also start an option.
  const options = await optionCompletion(level, typed);
  return { kind: 'words', words: [...argument.words, ...wordsOf(options)] };
}

// An option's name, or for --name=value its value. An option with a value is
// offered as --name=, so that its value follows in the same word, except a
// path's, which the shell completes as a word of its own. Options already
// given are left out, since none may be given twice.
async function optionCompletion(level: Level, typed: string): Promise<Completion> {
  const { name, inline } = splitInline(typed);
  if (inline !== undefined) {
    const found = findOption(level.command, name);
    return found.kind === 'option' &&
      !level.options.has(found.key) &&
      found.option.value &&
      found.option.value.kind !== 'path'
      ? await valueCompletion(found.option.value, inline, `${name}=`)
      : NOTHING;
  }
  const declared = Object.entries(level.command.options)
    .filter(([key]) => !level.options.has(key))
    .map(([, option]) =>
      option.value === undefined || option.value.kind === 'path'
        ? optionName(option)
        : `${optionName(option)}=`,
    );
  return matching([...declared, `--${HELP_LONG}`], typed);
}

// The next argument: a subcommand's name, or the next positional argument's
// value; nothing once the words passed on begin.
async function argumentCompletion(level: Level, typed: string): Promise<Completion> {
  const declared = level.command.arguments;
  if (declared.kind === 'subcommands') {
    return matching(
      declared.commands.filter((command) => !command.hidden).map((command) => command.name),
      typed,
    );
  }
  const positional = declared.positionals[level.positionals.length];
  return positional ? await valueCompletion(positional.value, typed, '') : NOTHING;
}

// A value of the kind, each choice whole with the prefix before it, such as
// --kind=. A list completes its last choice and leaves out those it has.
async function valueCompletion(
  kind: ValueKind,
  typed: string,
  prefix: string,
): Promise<Completion> {
  switch (kind.kind) {
    case 'choice': {
      return withPrefix(matching(kind.choices, typed), prefix);
    }
    case 'list': {
      const at = typed.lastIndexOf(',') + 1;
      const head = typed.slice(0, at);
      const given = new Set(head.split(','));
      const left = kind.choices.filter((choice) => !given.has(choice));
      return withPrefix(matching(left, typed.slice(at)), `${prefix}${head}`);
    }
    case 'path': {
      return prefix === '' ? FILES : NOTHING;
    }
    case 'text': {
      return kind.suggestions
        ? withPrefix(matching(await kind.suggestions(), typed), prefix)
        : NOTHING;
    }
    case 'number':
    case 'numbers': {
      return NOTHING;
    }
    default: {
      return ensureNever(kind);
    }
  }
}

function matching(choices: readonly string[], typed: string): Completion {
  return { kind: 'words', words: choices.filter((choice) => choice.startsWith(typed)) };
}

function withPrefix(completion: Completion, prefix: string): Completion {
  return completion.kind === 'words'
    ? { kind: 'words', words: completion.words.map((word) => `${prefix}${word}`) }
    : completion;
}

function wordsOf(completion: Completion): readonly string[] {
  return completion.kind === 'words' ? completion.words : [];
}
