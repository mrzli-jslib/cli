import { ensureNever } from '@mrzli-jslib/assert';

import { checkRecord, checkStrings, fail } from '../check';
import { checkCommand, type Command, type SuggestionContext, type ValueKind } from '../declaration';
import {
  findOption,
  HELP_LONG,
  nextPositional,
  optionName,
  optionValues,
  passesOnNext,
  positionalValues,
  readsOptions,
  readValue,
  repeatingValues,
  sameValue,
  scanWords,
  splitInline,
  startScan,
  type Level,
} from '../scan';
import type { Completion } from './completion';

// Completion of a half-typed line. The scanner reads the words before the one
// being typed as parse() does, so that completion stops where the passed-on
// words begin and after a word out of place, such as an unknown option, where
// it offers nothing. A value that cannot be read keeps its word's place, so
// completion goes on after it.

const NOTHING: Completion = { kind: 'words', words: [] };
const FILES: Completion = { kind: 'files' };

/**
 * Completes a half-typed line by a command's declaration. The words before
 * the last are read as `parse` reads them. The last is the word being typed,
 * which may be empty. Completion offers the whole words that can replace it:
 * the subcommands, leaving out hidden ones, or the values of an option or of
 * the next positional argument, for each word of a repeating one, which
 * leaves out the values it already has. Once the
 * word starts with `-`, while the command's options may still come, before
 * `--` and the passed-on words, it offers the options instead, in their long
 * form, with `--help`, leaving out those already given. An option with a
 * value is offered as `--name=`, except a path option. A list of choices
 * completes its last choice. A path asks the shell for file names. A text
 * value's suggestions receive what the words before the one being typed give,
 * a `SuggestionContext`. Completion offers nothing after a word out of place,
 * such as an unknown option or an option given twice, and nothing for the
 * words that the command passes on, nor after the `--` that begins them. An
 * earlier value that cannot be read, such as `x` for a number, does not stop
 * it.
 *
 * @param command The command's declaration.
 * @param words The words after the command's name, the last one being typed.
 * No words means an empty word being typed.
 * @returns The completion. It is a promise, because a text value's
 * suggestions may be looked up asynchronously.
 * @throws {Error} At once, before a promise is returned, when `command` is not
 * a command declaration, or `words` is not an array of strings. The message
 * names the part that does not fit. The promise rejects when a suggestion
 * source throws or rejects.
 *
 * @example
 * await complete(program, ['verify', '--kind=co']);
 * // { kind: 'words', words: ['--kind=code'] }
 */
export function complete(command: Command, words: readonly string[]): Promise<Completion> {
  checkCommand(command, 'command');
  checkStrings(words, 'words');
  return completeWords(command, words);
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
 *
 * @example
 * completionOutput({ kind: 'words', words: ['code', 'tooling'] });
 * // 'words\ncode\ntooling\n'
 */
export function completionOutput(completion: Completion): string {
  checkCompletion(completion, 'completion');
  return formatCompletion(completion);
}

// The runtime check of a completion, for callers that pass untyped data.
function checkCompletion(value: unknown, path: string): asserts value is Completion {
  const completion = checkRecord(value, path, 'a completion');
  const kind = completion['kind'];
  if (kind === 'words') {
    checkStrings(completion['words'], `${path}.words`);
  } else if (kind !== 'files') {
    fail(`${path}.kind`, "'files' or 'words'", kind);
  }
}

// completionOutput() for a completion already checked.
export function formatCompletion(completion: Completion): string {
  return completion.kind === 'files'
    ? 'files\n'
    : ['words', ...completion.words].map((line) => `${line}\n`).join('');
}

// complete() for arguments already checked.
export async function completeWords(
  command: Command,
  words: readonly string[],
): Promise<Completion> {
  const typed = words.at(-1) ?? '';
  const state = scanWords(startScan(command, []), words.slice(0, -1));
  if (state.misplaced) {
    return NOTHING;
  }
  const level = state.current;
  const context = suggestionContext(level, state.outer);
  if (state.pending !== undefined) {
    return await valueCompletion(state.pending.option.value, typed, '', context);
  }
  // A lone - is a plain word, but under the cursor it starts an option. Only
  // a word that starts with - offers options, as git and cargo do.
  if (readsOptions(level) && typed.startsWith('-')) {
    return await optionCompletion(level, typed, context);
  }
  return await argumentCompletion(level, typed, context);
}

// What the words before the one being typed give a text value's suggestions:
// the values of the command that the word belongs to, so far, and the options
// of its parents, the outer levels.
function suggestionContext(level: Level, outer: readonly Level[]): SuggestionContext {
  const { command, options, positionals } = level;
  const declared = command.arguments;
  return {
    name: command.name,
    options: optionValues(command.options, options),
    positionals:
      declared.kind === 'positionals' ? positionalValues(declared.positionals, positionals) : {},
    parents: outer.map((parent) => ({
      name: parent.command.name,
      options: optionValues(parent.command.options, parent.options),
    })),
  };
}

// An option's name, or for --name=value its value. An option with a value is
// offered as --name=, so that its value follows in the same word, except a
// path's, which the shell completes as a word of its own. Options already
// given are left out, since none may be given twice.
async function optionCompletion(
  level: Level,
  typed: string,
  context: SuggestionContext,
): Promise<Completion> {
  const { name, inline } = splitInline(typed);
  if (inline !== undefined) {
    const found = findOption(level.command, name);
    return found.kind === 'option' &&
      !level.options.has(found.key) &&
      found.option.value !== undefined &&
      found.option.value.kind !== 'path'
      ? await valueCompletion(found.option.value, inline, `${name}=`, context)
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
// value, a repeating one's for each of its words; nothing once the words
// passed on begin.
async function argumentCompletion(
  level: Level,
  typed: string,
  context: SuggestionContext,
): Promise<Completion> {
  const declared = level.command.arguments;
  if (declared.kind === 'subcommands') {
    return matching(
      declared.commands.filter((command) => command.hidden !== true).map((command) => command.name),
      typed,
    );
  }
  if (passesOnNext(level)) {
    return NOTHING;
  }
  const positional = nextPositional(declared.positionals, level.positionals.length);
  if (positional === undefined) {
    return NOTHING;
  }
  const completion = await valueCompletion(positional.value, typed, '', context);
  return positional.repeating === true
    ? withoutGiven(
        completion,
        positional.value,
        positional.name,
        repeatingValues(level.positionals, declared.positionals.length - 1),
      )
    : completion;
}

// The completion without the words whose values a repeating positional
// argument was already given, since it takes each value once. A word is read
// as the argument reads it, of its kind and named by its subject, so that a
// list's choices are compared, not its text.
function withoutGiven(
  completion: Completion,
  kind: ValueKind,
  subject: string,
  given: readonly unknown[],
): Completion {
  if (completion.kind === 'files') {
    return completion;
  }
  const words = completion.words.filter((word) => {
    const read = readValue(kind, word, subject);
    return read.kind === 'problem' || !given.some((value) => sameValue(value, read.value));
  });
  return { kind: 'words', words };
}

// A value of the kind, each choice whole with the prefix before it, such as
// --kind=. A list completes its last choice and leaves out those it has. A
// text value's suggestions receive the context.
async function valueCompletion(
  kind: ValueKind,
  typed: string,
  prefix: string,
  context: SuggestionContext,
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
      return kind.suggestions !== undefined
        ? withPrefix(matching(await kind.suggestions(context), typed), prefix)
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
