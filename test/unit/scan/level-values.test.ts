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
    it('gives a flag false when it was not given, and true when it was', () => {
      expect(optionValues(declared, new Map()).full).toBe(false);
      expect(optionValues(declared, new Map([['full', true]])).full).toBe(true);
    });

    it('gives an option with a value undefined when it was not given', () => {
      expect(optionValues(declared, new Map()).kind).toBeUndefined();
    });

    it('gives an option with a value the value it was given', () => {
      expect(optionValues(declared, new Map([['kind', 'b']])).kind).toBe('b');
    });

    it('gives undefined for an option given a value that could not be read', () => {
      expect(optionValues(declared, new Map([['kind', undefined]])).kind).toBeUndefined();
    });

    it('gives every declared option, in the order declared', () => {
      const actual = optionValues(declared, new Map([['kind', 'a']]));
      expect(Object.keys(actual)).toEqual(['full', 'kind']);
      expect(actual).toEqual({ full: false, kind: 'a' });
    });
  });

  describe('positionalValues()', () => {
    it('gives each positional argument the value at its place', () => {
      const actual = positionalValues([branch, unit], ['main']);
      expect(actual).toEqual({ branch: 'main', unit: [] });
    });

    it('gives undefined for a positional argument that was not given', () => {
      const actual = positionalValues([branch], []);
      expect(actual).toEqual({ branch: undefined });
    });

    it('gives a repeating last argument the values from its place on', () => {
      const actual = positionalValues([branch, unit], ['main', 'core', 'cli', 'core']);
      expect(actual).toEqual({ branch: 'main', unit: ['core', 'cli'] });
    });

    it('gives undefined for a value that could not be read', () => {
      const actual = positionalValues([branch], [undefined]);
      expect(actual).toEqual({ branch: undefined });
    });
  });

  describe('repeatingValues()', () => {
    it('gives the values from the index on, without those that could not be read', () => {
      expect(repeatingValues([undefined, 'a', undefined, 'b'], 0)).toEqual(['a', 'b']);
    });

    it('leaves out the values before the index', () => {
      expect(repeatingValues(['x', 'a'], 1)).toEqual(['a']);
    });

    it('leaves out repeats, keeping the order first given', () => {
      expect(repeatingValues(['b', 'a', 'b'], 0)).toEqual(['b', 'a']);
    });

    it('compares lists by their items in order, so a list repeats only with the same order', () => {
      const given = [
        ['a', 'b'],
        ['a', 'b'],
        ['b', 'a'],
      ];
      expect(repeatingValues(given, 0)).toEqual([
        ['a', 'b'],
        ['b', 'a'],
      ]);
    });

    it('gives an empty list from an index past the values', () => {
      expect(repeatingValues(['a'], 3)).toEqual([]);
    });
  });
});
