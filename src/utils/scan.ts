import { ensureNever } from '@mrzli-jslib/assert';

import type { Command, Option, ValueOption } from '../types/declaration';
import type { FoundOption, Level, ScanState } from '../types/scan';
import { readValue } from './values';

// The one scanner that both reading and completion use, so that they agree on
// where a command's own options end. It reads one word at a time into a new
// state and keeps the first problem it finds. After an unknown option it reads
// on, so that a help option further on still counts.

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
    stopped: false,
    help: undefined,
  };
}

export function scanWords(state: ScanState, words: readonly string[], width: number): ScanState {
  return words.reduce((next, word) => scanWord(next, word, width), state);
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
  return found ? { kind: 'option', key: found[0], option: found[1] } : { kind: 'unknown' };
}

// Whether a word is an option rather than a plain word. - alone is plain, as
// it often means the standard input.
export function isOptionWord(word: string): boolean {
  return word.startsWith('-') && word !== '-';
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

function enter(command: Command, prefix: readonly string[]): Level {
  return {
    command,
    prefix,
    options: new Map(),
    phase: 'options',
    dashed: false,
    positionals: [],
    rest: [],
  };
}

function scanWord(state: ScanState, word: string, width: number): ScanState {
  if (state.stopped) {
    return state;
  }
  if (state.pending) {
    const { key, option } = state.pending;
    return setValue({ ...state, pending: undefined }, key, option, word, width);
  }
  const level = state.current;
  if (level.phase === 'options') {
    if (word === '--') {
      return { ...state, current: { ...level, phase: 'arguments', dashed: true } };
    }
    if (isOptionWord(word)) {
      return scanOption(state, word, width);
    }
    return scanArgument({ ...state, current: { ...level, phase: 'arguments' } }, word, width);
  }
  return scanArgument(state, word, width);
}

function scanOption(state: ScanState, word: string, width: number): ScanState {
  const level = state.current;
  const { name, inline } = splitInline(word);
  const found = findOption(level.command, name);
  switch (found.kind) {
    case 'help': {
      return withHelp(state, name, inline);
    }
    case 'unknown': {
      return withProblem(state, `Unknown option: ${name}`);
    }
    case 'option': {
      const { key, option } = found;
      if (level.options.has(key)) {
        return withProblem(state, `${optionName(option)} is given twice.`);
      }
      if (option.value === undefined) {
        return inline === undefined
          ? withOption(state, key, true)
          : withProblem(state, `${optionName(option)} takes no value.`);
      }
      return inline === undefined
        ? { ...state, pending: { key, option } }
        : setValue(state, key, option, inline, width);
    }
    default: {
      return ensureNever(found);
    }
  }
}

function setValue(
  state: ScanState,
  key: string,
  option: ValueOption,
  text: string,
  width: number,
): ScanState {
  const read = readValue(option.value, text, optionName(option), width);
  return read.ok ? withOption(state, key, read.value) : withProblem(state, read.problem);
}

function scanArgument(state: ScanState, word: string, width: number): ScanState {
  const level = state.current;
  const { arguments: declared } = level.command;
  if (declared.kind === 'subcommands') {
    const subcommand = declared.commands.find((command) => command.name === word);
    if (!subcommand) {
      return { ...withProblem(state, `Unknown ${declared.placeholder}: ${word}`), stopped: true };
    }
    return {
      ...state,
      outer: [...state.outer, level],
      current: enter(subcommand, [...level.prefix, level.command.name]),
    };
  }
  const positional = declared.positionals[level.positionals.length];
  // Before --, a word that does not go on is never an option's value: help
  // still counts, and another option is out of place.
  if (!level.dashed && (positional || !declared.rest)) {
    if (word === '--') {
      return { ...state, current: { ...level, dashed: true } };
    }
    if (isOptionWord(word)) {
      return misplacedOption(state, word);
    }
  }
  if (positional) {
    const read = readValue(positional.value, word, positional.name, width);
    return read.ok
      ? { ...state, current: { ...level, positionals: [...level.positionals, read.value] } }
      : withProblem(state, read.problem);
  }
  if (declared.rest) {
    return { ...state, current: { ...level, rest: [...level.rest, word] } };
  }
  return withProblem(state, `Unexpected argument: ${word}`);
}

// An option word among a command's arguments: the help option, an unknown
// option, or one of the command's, which come before the arguments.
function misplacedOption(state: ScanState, word: string): ScanState {
  const { name, inline } = splitInline(word);
  const found = findOption(state.current.command, name);
  switch (found.kind) {
    case 'help': {
      return withHelp(state, name, inline);
    }
    case 'unknown': {
      return withProblem(state, `Unknown option: ${name}`);
    }
    case 'option': {
      return withProblem(state, `Options come before the arguments: ${word}`);
    }
    default: {
      return ensureNever(found);
    }
  }
}

function withHelp(state: ScanState, name: string, inline: string | undefined): ScanState {
  if (inline !== undefined) {
    return withProblem(state, `${name} takes no value.`);
  }
  return state.help === undefined ? { ...state, help: state.current } : state;
}

function withOption(state: ScanState, key: string, value: unknown): ScanState {
  const level = state.current;
  return { ...state, current: { ...level, options: new Map([...level.options, [key, value]]) } };
}

function withProblem(state: ScanState, message: string): ScanState {
  return state.problem ? state : { ...state, problem: { message, level: state.current } };
}
