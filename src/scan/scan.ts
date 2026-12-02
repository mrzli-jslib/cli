import { ensureNever } from '@mrzli-jslib/assert';

import type { Command, Option, Positional, ValueOption } from '../declaration';
import { plain, type ProblemText } from './problem-text';
import { readValue } from './read-value';
import type { FoundOption, Level, ScanState } from './state';

// The one scanner that both reading and completion use, so that they agree on
// where a command's own options end. Options may come before, between and
// after the positional arguments, until -- or the passed-on words. It reads
// one word at a time into a new state and keeps the first problem it finds.
// After an unknown option it reads on, so that a help option further on still
// counts. A value that cannot be read still takes its word's place, so that
// completion can go on after it.

export const HELP_LONG = 'help';
export const HELP_SHORT = 'h';

// The state before the first word of the command. prefix is the words that
// name its parents in the usage, such as bin/dev.
export function startScan(command: Command, prefix: readonly string[]): ScanState {
  return {
    outer: [],
    current: enter(command, prefix),
    pending: undefined,
    problem: undefined,
    misplaced: false,
    stopped: false,
    help: undefined,
  };
}

export function scanWords(state: ScanState, words: readonly string[]): ScanState {
  return words.reduce(scanWord, state);
}

// The levels entered, the outermost first.
export function levelsOf(state: ScanState): readonly Level[] {
  return [...state.outer, state.current];
}

// What an option word without its =value means in the command: --name, or -x
// for a short name. There is no bundling, so -ab is unknown.
export function findOption(command: Command, word: string): FoundOption {
  if (word === `--${HELP_LONG}` || word === `-${HELP_SHORT}`) {
    return { kind: 'help' };
  }
  const found = Object.entries(command.options).find(
    ([, option]) =>
      word === `--${option.long}` || (option.short !== undefined && word === `-${option.short}`),
  );
  return found === undefined
    ? { kind: 'unknown' }
    : { kind: 'option', key: found[0], option: found[1] };
}

// An option word split at its first =, as in --kind=code.
export function splitInline(word: string): { readonly name: string; readonly inline?: string } {
  const at = word.indexOf('=');
  return word.startsWith('--') && at > 0
    ? { name: word.slice(0, at), inline: word.slice(at + 1) }
    : { name: word };
}

export function optionName(option: Option): string {
  return `--${option.long}`;
}

// Whether the level still reads option words: until -- or until the words it
// passes on begin. A command with positional arguments passes on from the
// first word after them, one without from its first plain word. A repeating
// positional argument takes every plain word, so that only -- starts them.
export function readsOptions(level: Level): boolean {
  return !level.dashed && level.rest.length === 0 && !restIsDue(level);
}

// Whether the next plain word is passed on: the command passes words on, and
// either has all its positional arguments or has met --, which ends its own
// words, so that the positional arguments not yet given stay unset.
export function passesOnNext(level: Level): boolean {
  const declared = level.command.arguments;
  return (
    declared.kind === 'positionals' &&
    declared.rest !== undefined &&
    (level.dashed || nextPositional(declared.positionals, level.positionals.length) === undefined)
  );
}

// The positional argument that the next plain word is a value of, after the
// given number of values: the next one, or the last again when it repeats;
// undefined when they are all given.
export function nextPositional(
  positionals: readonly Positional[],
  given: number,
): Positional | undefined {
  return positionals[given] ?? (repeatsLast(positionals) ? positionals.at(-1) : undefined);
}

// Whether the last positional argument repeats, so that it takes every plain
// word left.
export function repeatsLast(positionals: readonly Positional[]): boolean {
  return positionals.at(-1)?.repeating === true;
}

// Whether a command with positional arguments has them all, so that its next
// word starts the passed-on words.
function restIsDue(level: Level): boolean {
  const declared = level.command.arguments;
  return (
    declared.kind === 'positionals' &&
    declared.rest !== undefined &&
    declared.positionals.length > 0 &&
    nextPositional(declared.positionals, level.positionals.length) === undefined
  );
}

function enter(command: Command, prefix: readonly string[]): Level {
  return {
    command,
    prefix,
    options: new Map(),
    dashed: false,
    positionals: [],
    rest: [],
  };
}

function scanWord(state: ScanState, word: string): ScanState {
  if (state.stopped) {
    return state;
  }
  if (state.pending !== undefined) {
    const { key, option } = state.pending;
    return withOptionValue({ ...state, pending: undefined }, key, option, word);
  }
  const level = state.current;
  // The first -- ends the command's own words when it passes words on, and
  // only the options otherwise. Where the passed-on words are due it only
  // marks their start. A later -- is a word like any other.
  if (!level.dashed && level.rest.length === 0 && word === '--') {
    return { ...state, current: { ...level, dashed: true } };
  }
  if (readsOptions(level) && isOptionWord(word)) {
    return scanOption(state, word);
  }
  return scanArgument(state, word);
}

// Whether a word is an option rather than a plain word. - alone is plain, as
// it often means the standard input.
function isOptionWord(word: string): boolean {
  return word.startsWith('-') && word !== '-';
}

function scanOption(state: ScanState, word: string): ScanState {
  const level = state.current;
  const { name, inline } = splitInline(word);
  const found = findOption(level.command, name);
  switch (found.kind) {
    case 'help': {
      return withHelp(state, name, inline);
    }
    case 'unknown': {
      return withMisplaced(state, `Unknown option: ${name}`);
    }
    case 'option': {
      const { key, option } = found;
      if (level.options.has(key)) {
        return withMisplaced(state, `${optionName(option)} is given twice.`);
      }
      if (option.value === undefined) {
        return inline === undefined
          ? withOption(state, key, true)
          : withMisplaced(state, `${optionName(option)} takes no value.`);
      }
      return inline === undefined
        ? { ...state, pending: { key, option } }
        : withOptionValue(state, key, option, inline);
    }
    default: {
      return ensureNever(found);
    }
  }
}

// The state with the option's value read from the text, or, when the text is
// not a value of its kind, with the option given without a value and the
// problem.
function withOptionValue(
  state: ScanState,
  key: string,
  option: ValueOption,
  text: string,
): ScanState {
  const read = readValue(option.value, text, optionName(option));
  return read.kind === 'value'
    ? withOption(state, key, read.value)
    : withProblemText(withOption(state, key, undefined), read.problem);
}

function scanArgument(state: ScanState, word: string): ScanState {
  const level = state.current;
  const { arguments: declared } = level.command;
  if (declared.kind === 'subcommands') {
    const subcommand = declared.commands.find((command) => command.name === word);
    if (subcommand === undefined) {
      return { ...withMisplaced(state, `Unknown ${declared.placeholder}: ${word}`), stopped: true };
    }
    return {
      ...state,
      outer: [...state.outer, level],
      current: enter(subcommand, [...level.prefix, level.command.name]),
    };
  }
  if (passesOnNext(level)) {
    return { ...state, current: { ...level, rest: [...level.rest, word] } };
  }
  const positional = nextPositional(declared.positionals, level.positionals.length);
  if (positional !== undefined) {
    const read = readValue(positional.value, word, positional.name);
    return read.kind === 'value'
      ? withPositional(state, read.value)
      : withProblemText(withPositional(state, undefined), read.problem);
  }
  return withMisplaced(state, `Unexpected argument: ${word}`);
}

function withHelp(state: ScanState, name: string, inline: string | undefined): ScanState {
  if (inline !== undefined) {
    return withMisplaced(state, `${name} takes no value.`);
  }
  return state.help === undefined ? { ...state, help: state.current } : state;
}

function withOption(state: ScanState, key: string, value: unknown): ScanState {
  const level = state.current;
  return { ...state, current: { ...level, options: new Map([...level.options, [key, value]]) } };
}

function withPositional(state: ScanState, value: unknown): ScanState {
  const level = state.current;
  return { ...state, current: { ...level, positionals: [...level.positionals, value] } };
}

// A problem with a word that has no place in the command, or a place it may
// not take, after which the places of the words are uncertain.
function withMisplaced(state: ScanState, message: string): ScanState {
  return { ...withProblemText(state, plain(message)), misplaced: true };
}

// The problem, unless one was found before.
function withProblemText(state: ScanState, message: ProblemText): ScanState {
  return state.problem === undefined
    ? { ...state, problem: { message, level: state.current } }
    : state;
}
