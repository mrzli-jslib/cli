import { checkRecord, checkString, checkStrings, fail } from '../check';
import type { Command, Positional } from './declaration';
import { ARGUMENTS_KIND_NAMES, VALUE_KIND_NAMES } from './kinds';

// The runtime check of a command's declaration, for callers that pass untyped
// data. It throws at the first part that does not fit, naming it by its path
// from the argument, such as 'command.options.kind.value'.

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
  if (kind === 'number' || kind === 'numbers') {
    checkNumberConstraints(valueKind, path);
  }
  const suggestions = valueKind['suggestions'];
  if (kind === 'text' && suggestions !== undefined && typeof suggestions !== 'function') {
    fail(`${path}.suggestions`, 'a function', suggestions);
  }
}

// A number value's constraints: bounds that a whole number can meet when it
// must be whole, and a max that is not below the min.
function checkNumberConstraints(valueKind: Readonly<Record<string, unknown>>, path: string): void {
  const integer = valueKind['integer'];
  if (integer !== undefined) {
    checkBoolean(integer, `${path}.integer`);
  }
  const min = checkBound(valueKind['min'], `${path}.min`, integer === true);
  const max = checkBound(valueKind['max'], `${path}.max`, integer === true);
  if (min !== undefined && max !== undefined && max < min) {
    fail(`${path}.max`, `at least the min, ${min}`, max);
  }
}

// A bound, left out or a finite number, and a safe integer for a whole
// number.
function checkBound(value: unknown, path: string, integer: boolean): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (integer) {
    if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
      fail(path, 'a safe integer when integer is true', value);
    }
  } else if (typeof value !== 'number' || !Number.isFinite(value)) {
    fail(path, 'a finite number', value);
  }
  return value;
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
