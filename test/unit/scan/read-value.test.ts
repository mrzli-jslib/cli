import { describe, expect, it } from 'vitest';

import type { ValueKind } from '../../../src/declaration';
import type { ProblemText } from '../../../src/scan';
import { readValue, sameValue } from '../../../src/scan/read-value';

const SUBJECT = '--kind';

const CHOICES: ValueKind = { kind: 'choice', choices: ['a', 'b'] };
const LIST: ValueKind = { kind: 'list', choices: ['unit', 'quick', 'gpu'] };
const NUMBER: ValueKind = { kind: 'number' };
const NUMBERS: ValueKind = { kind: 'numbers' };
const PORT: ValueKind = { kind: 'number', integer: true, min: 1, max: 65535 };
const SCALES: ValueKind = { kind: 'numbers', min: 0.5, max: 4 };
const TEXT: ValueKind = { kind: 'text' };
const PATH: ValueKind = { kind: 'path' };

describe('read-value', () => {
  describe('readValue()', () => {
    describe('valid', () => {
      interface Example {
        readonly description: string;
        readonly kind: ValueKind;
        readonly input: string;
        readonly expected: unknown;
      }
      const EXAMPLES: readonly Example[] = [
        { description: 'a choice', kind: CHOICES, input: 'b', expected: 'b' },
        {
          description: 'a list of choices',
          kind: LIST,
          input: 'unit,gpu',
          expected: ['unit', 'gpu'],
        },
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
        { description: 'a decimal without a fraction', kind: NUMBER, input: '1.', expected: 1 },
        {
          description: 'a decimal without an integer part',
          kind: NUMBER,
          input: '.5',
          expected: 0.5,
        },
        {
          description: 'a negative decimal without a fraction',
          kind: NUMBER,
          input: '-1.',
          expected: -1,
        },
        {
          description: 'a negative decimal without an integer part',
          kind: NUMBER,
          input: '-.5',
          expected: -0.5,
        },
        {
          description: 'numbers separated by commas',
          kind: NUMBERS,
          input: '1.25,2',
          expected: [1.25, 2],
        },
        {
          description: 'numbers without a fraction or an integer part',
          kind: NUMBERS,
          input: '1.,.5',
          expected: [1, 0.5],
        },
        {
          description: 'numbers that leave out repeated and empty items',
          kind: NUMBERS,
          input: '1,,1,2',
          expected: [1, 2],
        },
        {
          description: 'numbers that leave out a number repeated in another form',
          kind: NUMBERS,
          input: '1,1.0',
          expected: [1],
        },
        {
          description: 'a number that meets its constraints',
          kind: PORT,
          input: '8080',
          expected: 8080,
        },
        {
          description: 'numbers that meet their constraints',
          kind: SCALES,
          input: '0.5,4',
          expected: [0.5, 4],
        },
        {
          description: 'text, which may contain commas and spaces',
          kind: TEXT,
          input: 'a, b c',
          expected: 'a, b c',
        },
        { description: 'a path', kind: PATH, input: 'src/x.ts', expected: 'src/x.ts' },
      ];
      for (const { description, kind, input, expected } of EXAMPLES) {
        it(description, () => {
          const actual = readValue(kind, input, SUBJECT);
          expect(actual).toEqual({ kind: 'value', value: expected });
        });
      }
    });

    describe('problems', () => {
      const MISSING: ProblemText = { kind: 'plain', text: '--kind needs a value.' };

      interface Example {
        readonly description: string;
        readonly kind: ValueKind;
        readonly input: string;
        readonly expected: ProblemText;
      }
      const EXAMPLES: readonly Example[] = [
        {
          description: 'reports an empty choice as missing',
          kind: CHOICES,
          input: '',
          expected: MISSING,
        },
        {
          description: 'reports an empty number as missing',
          kind: NUMBER,
          input: '',
          expected: MISSING,
        },
        {
          description: 'reports an empty text as missing',
          kind: TEXT,
          input: '',
          expected: MISSING,
        },
        {
          description: 'reports an empty list as missing',
          kind: LIST,
          input: '',
          expected: MISSING,
        },
        {
          description: 'reports an empty path as missing',
          kind: PATH,
          input: '',
          expected: MISSING,
        },
        {
          description: 'reports empty numbers as missing',
          kind: NUMBERS,
          input: '',
          expected: MISSING,
        },
        {
          description: 'reports a list with only empty items as missing',
          kind: LIST,
          input: ',',
          expected: MISSING,
        },
        {
          description: 'reports numbers with only empty items as missing',
          kind: NUMBERS,
          input: ',,',
          expected: MISSING,
        },
        {
          description: 'reports a choice outside the choices, with the choices',
          kind: CHOICES,
          input: 'z',
          expected: { kind: 'choices', subject: SUBJECT, values: ['z'], choices: ['a', 'b'] },
        },
        {
          description: 'reports the unknown choices of a list, each once',
          kind: LIST,
          input: 'unit,z,gpu,z,y',
          expected: {
            kind: 'choices',
            subject: SUBJECT,
            values: ['z', 'y'],
            choices: ['unit', 'quick', 'gpu'],
          },
        },
        {
          description: 'reports the items of numbers that are not numbers',
          kind: NUMBERS,
          input: '1,x,y',
          expected: { kind: 'plain', text: 'Invalid --kind: x, y; it takes numbers.' },
        },
        {
          description: 'reports a number with an exponent, which is not a decimal',
          kind: NUMBER,
          input: '1e3',
          expected: { kind: 'plain', text: 'Invalid --kind: 1e3; it takes a number.' },
        },
        {
          description: 'reports a number with a plus sign, which is not a decimal',
          kind: NUMBER,
          input: '+1',
          expected: { kind: 'plain', text: 'Invalid --kind: +1; it takes a number.' },
        },
        {
          description: 'reports the items of numbers with a plus sign or an exponent',
          kind: NUMBERS,
          input: '+1,1e3',
          expected: { kind: 'plain', text: 'Invalid --kind: +1, 1e3; it takes numbers.' },
        },
        {
          description: 'reports a lone dot as not a number',
          kind: NUMBER,
          input: '.',
          expected: { kind: 'plain', text: 'Invalid --kind: .; it takes a number.' },
        },
        {
          description: 'reports a lone dash as not a number',
          kind: NUMBER,
          input: '-',
          expected: { kind: 'plain', text: 'Invalid --kind: -; it takes a number.' },
        },
        {
          description: 'reports a number outside its constraints, with what it takes',
          kind: PORT,
          input: '70000',
          expected: {
            kind: 'plain',
            text: 'Invalid --kind: 70000; it takes a whole number from 1 to 65535.',
          },
        },
        {
          description: 'reports text that is not a number with what a constrained number takes',
          kind: PORT,
          input: 'http',
          expected: {
            kind: 'plain',
            text: 'Invalid --kind: http; it takes a whole number from 1 to 65535.',
          },
        },
        {
          description: 'reports the items of numbers outside their constraints or not numbers',
          kind: SCALES,
          input: '0,1,x,8',
          expected: {
            kind: 'plain',
            text: 'Invalid --kind: 0, x, 8; it takes numbers from 0.5 to 4.',
          },
        },
        {
          description: 'reports empty numbers with constraints as missing',
          kind: SCALES,
          input: ',',
          expected: MISSING,
        },
      ];
      for (const { description, kind, input, expected } of EXAMPLES) {
        it(description, () => {
          const actual = readValue(kind, input, SUBJECT);
          expect(actual).toEqual({ kind: 'problem', problem: expected });
        });
      }
    });
  });

  describe('sameValue()', () => {
    interface Example {
      readonly description: string;
      readonly first: unknown;
      readonly second: unknown;
      readonly expected: boolean;
    }
    const EXAMPLES: readonly Example[] = [
      { description: 'is true for equal texts', first: 'a', second: 'a', expected: true },
      { description: 'is true for equal numbers', first: 2, second: 2, expected: true },
      {
        description: 'is true for two undefined values',
        first: undefined,
        second: undefined,
        expected: true,
      },
      {
        description: 'is false for values of different types that look alike',
        first: 1,
        second: '1',
        expected: false,
      },
      {
        description: 'is true for arrays with the same items in the same order',
        first: ['unit', 'gpu'],
        second: ['unit', 'gpu'],
        expected: true,
      },
      { description: 'is true for two empty arrays', first: [], second: [], expected: true },
      {
        description: 'is false for arrays with the same items in another order',
        first: ['unit', 'gpu'],
        second: ['gpu', 'unit'],
        expected: false,
      },
      {
        description: 'is false for arrays of different lengths',
        first: ['unit'],
        second: ['unit', 'unit'],
        expected: false,
      },
      {
        description: 'is false for an array and a value that is not one',
        first: [1],
        second: 1,
        expected: false,
      },
      {
        description: 'is false for a value and an array',
        first: 1,
        second: [1],
        expected: false,
      },
    ];
    for (const { description, first, second, expected } of EXAMPLES) {
      it(description, () => {
        const actual = sameValue(first, second);
        expect(actual).toBe(expected);
      });
    }
  });
});
