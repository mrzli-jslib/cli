import type { Option, Positional } from '../declaration';
import { sameValue } from './read-value';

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
// last one's is the array that repeatingValues() gives; another's is undefined
// when it was not given or could not be read.
export function positionalValues(
  declared: readonly Positional[],
  given: readonly unknown[],
): Readonly<Record<string, unknown>> {
  return Object.fromEntries(
    declared.map((positional, index) => [
      positional.name,
      positional.repeating === true ? repeatingValues(given, index) : given[index],
    ]),
  );
}

// The values of the repeating positional argument at the index, from the
// positional values given in order: those from its place on, without those
// that could not be read and without repeats, in the order first given.
export function repeatingValues(given: readonly unknown[], index: number): readonly unknown[] {
  const values = given.slice(index).filter((value) => value !== undefined);
  return values.filter(
    (value, at) => values.findIndex((earlier) => sameValue(earlier, value)) === at,
  );
}
