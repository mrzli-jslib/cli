import { describe, expect, it } from 'vitest';

import type { ValueKind } from '../../../src/declaration';
import { readValue, sameValue } from '../../../src/scan/read-value';

const SUBJECT = '--kind';

const CHOICES: ValueKind = { kind: 'choice', choices: ['a', 'b'] };
const LIST: ValueKind = { kind: 'list', choices: ['unit', 'quick', 'gpu'] };
const NUMBER: ValueKind = { kind: 'number' };
const NUMBERS: ValueKind = { kind: 'numbers' };
const TEXT: ValueKind = { kind: 'text' };
const PATH: ValueKind = { kind: 'path' };

interface Example {
  readonly description: string;
  readonly kind: ValueKind;
  readonly input: string;
  readonly expected: unknown;
}

const VALUE_EXAMPLES: readonly Example[] = [
  { description: 'a choice', kind: CHOICES, input: 'b', expected: 'b' },
  { description: 'a list of choices', kind: LIST, input: 'unit,gpu', expected: ['unit', 'gpu'] },
  {
    description: 'a list that leaves out empty and repeated choices',
    kind: LIST,
    input: 'unit,,gpu,unit,',
    expected: ['unit', 'gpu'],
  },
  { description: 'an integer', kind: NUMBER, input: '2', expected: 2 },
  { description: 'a negative number', kind: NUMBER, input: '-1', expected: -1 },
  { description: 'a decimal', kind: NUMBER, input: '1.25', expected: 1.25 },
  { description: 'a negative decimal', kind: NUMBER, input: '-0.5', expected: -0.5 },
  {
    description: 'a number with no digits after the point',
    kind: NUMBER,
    input: '1.',
    expected: 1,
  },
  {
    description: 'a number with no digits before the point',
    kind: NUMBER,
    input: '.5',
    expected: 0.5,
  },
  {
    description: 'numbers separated by commas',
    kind: NUMBERS,
    input: '1.25,2',
    expected: [1.25, 2],
  },
  {
    description: 'numbers that leave out repeated and empty items',
    kind: NUMBERS,
    input: '1,,1,2',
    expected: [1, 2],
  },
  {
    description: 'text, which may contain commas and spaces',
    kind: TEXT,
    input: 'a, b c',
    expected: 'a, b c',
  },
  { description: 'a path', kind: PATH, input: 'src/x.ts', expected: 'src/x.ts' },
];

const PROBLEM_EXAMPLES: readonly Example[] = [
  { description: 'an empty choice', kind: CHOICES, input: '', expected: undefined },
  { description: 'an empty number', kind: NUMBER, input: '', expected: undefined },
  { description: 'an empty text', kind: TEXT, input: '', expected: undefined },
  { description: 'an empty list', kind: LIST, input: '', expected: undefined },
  { description: 'an empty path', kind: PATH, input: '', expected: undefined },
  { description: 'an empty numbers', kind: NUMBERS, input: '', expected: undefined },
];

describe('read-value', () => {
  describe('readValue()', () => {
    describe('valid', () => {
      for (const { description, kind, input, expected } of VALUE_EXAMPLES) {
        it(description, () => {
          const actual = readValue(kind, input, SUBJECT);
          expect(actual).toEqual({ kind: 'value', value: expected });
        });
      }
    });

    describe('problems', () => {
      for (const { description, kind, input } of PROBLEM_EXAMPLES) {
        it(`reports ${description} as missing`, () => {
          const actual = readValue(kind, input, SUBJECT);
          expect(actual).toEqual({
            kind: 'problem',
            problem: { kind: 'plain', text: '--kind needs a value.' },
          });
        });
      }

      it('reports a choice outside the choices, with the choices', () => {
        const actual = readValue(CHOICES, 'z', SUBJECT);
        expect(actual).toEqual({
          kind: 'problem',
          problem: { kind: 'choices', subject: SUBJECT, values: ['z'], choices: ['a', 'b'] },
        });
      });

      it('reports the unknown choices of a list, each once', () => {
        const actual = readValue(LIST, 'unit,z,gpu,z,y', SUBJECT);
        expect(actual).toEqual({
          kind: 'problem',
          problem: {
            kind: 'choices',
            subject: SUBJECT,
            values: ['z', 'y'],
            choices: ['unit', 'quick', 'gpu'],
          },
        });
      });

      it('reports a list with only empty items as missing', () => {
        const actual = readValue(LIST, ',', SUBJECT);
        expect(actual).toEqual({
          kind: 'problem',
          problem: { kind: 'plain', text: '--kind needs a value.' },
        });
      });

      it('reports numbers with only empty items as missing', () => {
        const actual = readValue(NUMBERS, ',,', SUBJECT);
        expect(actual).toEqual({
          kind: 'problem',
          problem: { kind: 'plain', text: '--kind needs a value.' },
        });
      });

      it('reports the items of numbers that are not numbers', () => {
        const actual = readValue(NUMBERS, '1,x,y', SUBJECT);
        expect(actual).toEqual({
          kind: 'problem',
          problem: { kind: 'plain', text: 'Invalid --kind: x, y; it takes numbers.' },
        });
      });

      it('reports a number that is not a decimal, such as a plus sign or an exponent', () => {
        expect(readValue(NUMBER, '+1', SUBJECT)).toEqual({
          kind: 'problem',
          problem: { kind: 'plain', text: 'Invalid --kind: +1; it takes a number.' },
        });
        expect(readValue(NUMBER, '1e3', SUBJECT)).toEqual({
          kind: 'problem',
          problem: { kind: 'plain', text: 'Invalid --kind: 1e3; it takes a number.' },
        });
      });

      it('reports a lone dash as not a number', () => {
        expect(readValue(NUMBER, '-', SUBJECT)).toEqual({
          kind: 'problem',
          problem: { kind: 'plain', text: 'Invalid --kind: -; it takes a number.' },
        });
      });
    });
  });

  describe('sameValue()', () => {
    it('is true for equal primitives', () => {
      expect(sameValue('a', 'a')).toBe(true);
      expect(sameValue(2, 2)).toBe(true);
      expect(sameValue(undefined, undefined)).toBe(true);
    });

    it('is false for values of different types that look alike', () => {
      expect(sameValue(1, '1')).toBe(false);
    });

    it('is true for arrays with the same items in the same order', () => {
      expect(sameValue(['unit', 'gpu'], ['unit', 'gpu'])).toBe(true);
      expect(sameValue([], [])).toBe(true);
    });

    it('is false for arrays with the same items in another order', () => {
      expect(sameValue(['unit', 'gpu'], ['gpu', 'unit'])).toBe(false);
    });

    it('is false for arrays of different lengths', () => {
      expect(sameValue(['unit'], ['unit', 'unit'])).toBe(false);
    });

    it('is false between an array and a value that is not one', () => {
      expect(sameValue([1], 1)).toBe(false);
      expect(sameValue(1, [1])).toBe(false);
    });
  });
});
