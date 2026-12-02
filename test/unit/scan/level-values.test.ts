import { describe, expect, it } from 'vitest';

import type { Option, Positional } from '../../../src/declaration';
import { optionValues, positionalValues, repeatingValues } from '../../../src/scan/level-values';

const declared: Record<string, Option> = {
  full: { long: 'full', description: 'Show all.' },
  kind: {
    long: 'kind',
    description: 'The kind.',
    value: { kind: 'choice', choices: ['a', 'b'] },
    placeholder: 'kind',
    required: false,
  },
};

const branch: Positional = {
  name: 'branch',
  description: 'A branch.',
  value: { kind: 'text' },
  required: true,
};

const unit: Positional = {
  name: 'unit',
  description: 'A unit.',
  value: { kind: 'text' },
  required: false,
  repeating: true,
};

describe('level-values', () => {
  describe('optionValues()', () => {
    interface Example {
      readonly description: string;
      readonly given: ReadonlyMap<string, unknown>;
      readonly expected: Readonly<Record<string, unknown>>;
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'gives a flag false and an option with a value undefined when not given',
        given: new Map(),
        expected: { full: false, kind: undefined },
      },
      {
        description: 'gives a flag true when it was given',
        given: new Map([['full', true]]),
        expected: { full: true, kind: undefined },
      },
      {
        description: 'gives an option with a value the value it was given',
        given: new Map([['kind', 'b']]),
        expected: { full: false, kind: 'b' },
      },
      {
        description: 'gives undefined for an option given a value that could not be read',
        given: new Map([['kind', undefined]]),
        expected: { full: false, kind: undefined },
      },
    ];
    for (const { description, given, expected } of EXAMPLES) {
      it(description, () => {
        const actual = optionValues(declared, given);
        expect(actual).toStrictEqual(expected);
      });
    }

    it('gives every declared option, in the order declared', () => {
      const actual = optionValues(declared, new Map([['kind', 'a']]));
      expect(Object.keys(actual)).toEqual(['full', 'kind']);
    });
  });

  describe('positionalValues()', () => {
    interface Example {
      readonly description: string;
      readonly positionals: readonly Positional[];
      readonly given: readonly unknown[];
      readonly expected: Readonly<Record<string, unknown>>;
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'gives each positional argument the value at its place',
        positionals: [branch, unit],
        given: ['main'],
        expected: { branch: 'main', unit: [] },
      },
      {
        description: 'gives undefined for a positional argument that was not given',
        positionals: [branch],
        given: [],
        expected: { branch: undefined },
      },
      {
        description: 'gives a repeating last argument the values from its place on',
        positionals: [branch, unit],
        given: ['main', 'core', 'cli', 'core'],
        expected: { branch: 'main', unit: ['core', 'cli'] },
      },
      {
        description: 'gives undefined for a value that could not be read',
        positionals: [branch],
        given: [undefined],
        expected: { branch: undefined },
      },
    ];
    for (const { description, positionals, given, expected } of EXAMPLES) {
      it(description, () => {
        const actual = positionalValues(positionals, given);
        expect(actual).toStrictEqual(expected);
      });
    }
  });

  describe('repeatingValues()', () => {
    interface Example {
      readonly description: string;
      readonly given: readonly unknown[];
      readonly index: number;
      readonly expected: readonly unknown[];
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'gives the values from the index on, without those that could not be read',
        given: [undefined, 'a', undefined, 'b'],
        index: 0,
        expected: ['a', 'b'],
      },
      {
        description: 'leaves out the values before the index',
        given: ['x', 'a'],
        index: 1,
        expected: ['a'],
      },
      {
        description: 'leaves out repeats, keeping the order first given',
        given: ['b', 'a', 'b'],
        index: 0,
        expected: ['b', 'a'],
      },
      {
        description:
          'compares lists by their items in order, so a list repeats only with the same order',
        given: [
          ['a', 'b'],
          ['a', 'b'],
          ['b', 'a'],
        ],
        index: 0,
        expected: [
          ['a', 'b'],
          ['b', 'a'],
        ],
      },
      {
        description: 'gives an empty list from an index past the values',
        given: ['a'],
        index: 3,
        expected: [],
      },
    ];
    for (const { description, given, index, expected } of EXAMPLES) {
      it(description, () => {
        const actual = repeatingValues(given, index);
        expect(actual).toEqual(expected);
      });
    }
  });
});
