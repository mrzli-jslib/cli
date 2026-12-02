import type { Option, Positional } from '../types/declaration';

// The values given at one level of the scan, by their names, as parse() gives
// them and as a suggestion source receives them.

// The options' values: a flag's is whether it was given, another's is
// undefined when it was not given or could not be read.
export function optionValues(
  declared: Readonly<Record<string, Option>>,
  given: ReadonlyMap<string, unknown>,
): Readonly<Record<string, unknown>> {
  return Object.fromEntries(
    Object.entries(declared).map(([key, option]) => [
      key,
      given.get(key) ?? (option.value === undefined ? false : undefined),
    ]),
  );
}

// The positional arguments' values, from those given in order: a repeating
// last one's is an array of the values from its place on, without those that
// could not be read and without repeats, in the order first seen; another's
// is undefined when it was not given or could not be read.
export function positionalValues(
  declared: readonly Positional[],
  given: readonly unknown[],
): Readonly<Record<string, unknown>> {
  return Object.fromEntries(
    declared.map((positional, index) => [
      positional.name,
      positional.repeating
        ? [...new Set(given.slice(index).filter((value) => value !== undefined))]
        : given[index],
    ]),
  );
}
