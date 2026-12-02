import { formatValue } from '@mrzli-jslib/inspect';

// The runtime checks of the exported functions' arguments, for callers that
// pass untyped data. Each throws at the first part that does not fit, naming
// it by its path from the argument, such as 'command.options.kind.value'.
// The checks of a declaration and of a completion build on these.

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

export function checkRecord(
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

export function fail(path: string, requirement: string, value: unknown): never {
  throw new Error(`'${path}' must be ${requirement}, got ${formatValue(value)}`);
}
