import { formatValue } from '@mrzli-jslib/inspect';

import { ARGUMENTS_KIND_NAMES, VALUE_KIND_NAMES } from '../kinds';
import type { Command, Positional } from '../types/declaration';
import type { Completion } from '../types/results';

// The runtime checks of the exported functions' arguments, for callers that
// pass untyped data. Each throws at the first part that does not fit, naming
// it by its path from the argument, such as 'command.options.kind.value'.

export function checkCommand(value: unknown, path: string): asserts value is Command {
  const command = checkRecord(value, path, 'a command declaration');
  checkName(command['name'], `${path}.name`);
  checkString(command['summary'], `${path}.summary`);
  checkString(command['description'], `${path}.description`);
  if (command['examples'] !== undefined) {
    checkStrings(command['examples'], `${path}.examples`);
  }
  if (command['epilogue'] !== undefined) {
    checkString(command['epilogue'], `${path}.epilogue`);
  }
  if (command['hidden'] !== undefined) {
    checkBoolean(command['hidden'], `${path}.hidden`);
  }
  const options = checkRecord(command['options'], `${path}.options`, 'an object of options');
  for (const [key, option] of Object.entries(options)) {
    checkOption(option, `${path}.options.${key}`);
  }
  checkArguments(command['arguments'], `${path}.arguments`);
}

export function checkStrings(value: unknown, path: string): asserts value is readonly string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
    fail(path, 'an array of strings', value);
  }
}

export function checkString(value: unknown, path: string): asserts value is string {
  if (typeof value !== 'string') {
    fail(path, 'a string', value);
  }
}

// A width that the texts wrap at: a whole number of columns, at least 1.
export function checkWidth(value: unknown, path: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    fail(path, 'a positive integer', value);
  }
}

export function checkCompletion(value: unknown, path: string): asserts value is Completion {
  const completion = checkRecord(value, path, 'a completion');
  const kind = completion['kind'];
  if (kind === 'words') {
    checkStrings(completion['words'], `${path}.words`);
  } else if (kind !== 'files') {
    fail(`${path}.kind`, "'files' or 'words'", kind);
  }
}

function checkOption(value: unknown, path: string): void {
  const option = checkRecord(value, path, 'an option');
  checkName(option['long'], `${path}.long`);
  if (option['short'] !== undefined) {
    checkName(option['short'], `${path}.short`);
  }
  checkString(option['description'], `${path}.description`);
  if (option['value'] !== undefined) {
    checkValueKind(option['value'], `${path}.value`);
    checkName(option['placeholder'], `${path}.placeholder`);
    checkBoolean(option['required'], `${path}.required`);
  }
}

function checkArguments(value: unknown, path: string): void {
  const declared = checkRecord(value, path, 'the arguments of a command');
  const kind = declared['kind'];
  if (!ARGUMENTS_KIND_NAMES.some((name) => name === kind)) {
    fail(`${path}.kind`, `one of ${ARGUMENTS_KIND_NAMES.join(', ')}`, kind);
  }
  if (kind === 'subcommands') {
    checkName(declared['placeholder'], `${path}.placeholder`);
    checkString(declared['heading'], `${path}.heading`);
    const commands = declared['commands'];
    if (!Array.isArray(commands)) {
      fail(`${path}.commands`, 'an array of commands', commands);
    }
    for (const [index, command] of commands.entries()) {
      checkCommand(command, `${path}.commands[${index}]`);
    }
    return;
  }
  const positionals = declared['positionals'];
  if (!Array.isArray(positionals)) {
    fail(`${path}.positionals`, 'an array of positional arguments', positionals);
  }
  for (const [index, positional] of positionals.entries()) {
    const positionalPath = `${path}.positionals[${index}]`;
    checkPositional(positional, positionalPath);
    if (positional.repeating === true && index < positionals.length - 1) {
      fail(
        `${positionalPath}.repeating`,
        'false or left out before the last positional argument',
        positional.repeating,
      );
    }
  }
  if (declared['rest'] !== undefined) {
    const rest = checkRecord(declared['rest'], `${path}.rest`, 'the rest of the words');
    checkName(rest['placeholder'], `${path}.rest.placeholder`);
    checkString(rest['description'], `${path}.rest.description`);
    if (rest['required'] !== undefined) {
      checkBoolean(rest['required'], `${path}.rest.required`);
    }
  }
}

function checkPositional(value: unknown, path: string): asserts value is Positional {
  const positional = checkRecord(value, path, 'a positional argument');
  checkName(positional['name'], `${path}.name`);
  checkString(positional['description'], `${path}.description`);
  checkValueKind(positional['value'], `${path}.value`);
  checkBoolean(positional['required'], `${path}.required`);
  if (positional['repeating'] !== undefined) {
    checkBoolean(positional['repeating'], `${path}.repeating`);
  }
}

function checkValueKind(value: unknown, path: string): void {
  const valueKind = checkRecord(value, path, 'a kind of value');
  const kind = valueKind['kind'];
  if (!VALUE_KIND_NAMES.some((name) => name === kind)) {
    fail(`${path}.kind`, `one of ${VALUE_KIND_NAMES.join(', ')}`, kind);
  }
  if (kind === 'choice' || kind === 'list') {
    checkStrings(valueKind['choices'], `${path}.choices`);
  }
  const suggestions = valueKind['suggestions'];
  if (kind === 'text' && suggestions !== undefined && typeof suggestions !== 'function') {
    fail(`${path}.suggestions`, 'a function', suggestions);
  }
}

// A name that the words or the usage show, which is never empty.
function checkName(value: unknown, path: string): void {
  if (typeof value !== 'string' || value === '') {
    fail(path, 'a non-empty string', value);
  }
}

function checkBoolean(value: unknown, path: string): void {
  if (typeof value !== 'boolean') {
    fail(path, 'a boolean', value);
  }
}

function checkRecord(
  value: unknown,
  path: string,
  requirement: string,
): Readonly<Record<string, unknown>> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail(path, requirement, value);
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- any object can be read by key.
  return value as Readonly<Record<string, unknown>>;
}

function fail(path: string, requirement: string, value: unknown): never {
  throw new Error(`'${path}' must be ${requirement}, got ${formatValue(value)}`);
}
