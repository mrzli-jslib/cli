import { describe, expect, it } from 'vitest';

import type {
  NumberConstraints,
  ValueKindNumber,
  ValueKindNumbers,
} from '../../../src/declaration';
import {
  hasConstraints,
  meetsNumberRequirement,
  numberRequirement,
} from '../../../src/scan/number-requirement';

const PORT: NumberConstraints = { integer: true, min: 1, max: 65535 };

describe('number-requirement', () => {
  describe('meetsNumberRequirement()', () => {
    interface Example {
      readonly description: string;
      readonly input: string;
      readonly constraints: NumberConstraints;
      readonly expected: boolean;
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'takes any decimal without constraints',
        input: '-1.25',
        constraints: {},
        expected: true,
      },
      {
        description: 'rejects text that is not a decimal',
        input: '1e3',
        constraints: {},
        expected: false,
      },
      {
        description:
          'rejects text that is not a decimal also when the constraints allow its number',
        input: '+80',
        constraints: PORT,
        expected: false,
      },
      {
        description: 'takes a fraction when integer is false',
        input: '1.5',
        constraints: { integer: false },
        expected: true,
      },
      {
        description: 'takes a whole number when integer is true',
        input: '-3',
        constraints: { integer: true },
        expected: true,
      },
      {
        description: 'takes a whole number written with a zero fraction',
        input: '3.0',
        constraints: { integer: true },
        expected: true,
      },
      {
        description: 'takes a whole number written with a point and no fraction',
        input: '3.',
        constraints: { integer: true },
        expected: true,
      },
      {
        description: 'takes zero written as a fraction of zeros',
        input: '-.00',
        constraints: { integer: true },
        expected: true,
      },
      {
        description: 'rejects a fraction when integer is true',
        input: '2.5',
        constraints: { integer: true },
        expected: false,
      },
      {
        description: 'rejects a fraction finer than a double holds when integer is true',
        input: '1.0000000000000001',
        constraints: { integer: true },
        expected: false,
      },
      {
        description: 'rejects a fraction that reads as a whole number when integer is true',
        input: '0.99999999999999999',
        constraints: { integer: true },
        expected: false,
      },
      {
        description: 'rejects a whole number beyond the safe integers',
        input: '9007199254740992',
        constraints: { integer: true },
        expected: false,
      },
      {
        description: 'takes the greatest safe integer',
        input: '9007199254740991',
        constraints: { integer: true },
        expected: true,
      },
      { description: 'takes the min', input: '1', constraints: PORT, expected: true },
      { description: 'takes the max', input: '65535', constraints: PORT, expected: true },
      {
        description: 'rejects a number below the min',
        input: '0',
        constraints: PORT,
        expected: false,
      },
      {
        description: 'rejects a number above the max',
        input: '65536',
        constraints: PORT,
        expected: false,
      },
      {
        description: 'takes a fraction between the bounds',
        input: '0.5',
        constraints: { min: 0, max: 1 },
        expected: true,
      },
      {
        description: 'rejects a fraction just below the min',
        input: '-0.001',
        constraints: { min: 0 },
        expected: false,
      },
      {
        description: 'takes a number above a min without a max',
        input: '1000000',
        constraints: { min: 1 },
        expected: true,
      },
      {
        description: 'takes a number below a max without a min',
        input: '-1000000',
        constraints: { max: 10 },
        expected: true,
      },
      {
        description: 'takes -0 for a min of 0',
        input: '-0',
        constraints: { integer: true, min: 0 },
        expected: true,
      },
    ];
    for (const { description, input, constraints, expected } of EXAMPLES) {
      it(description, () => {
        const actual = meetsNumberRequirement(input, constraints);
        expect(actual).toBe(expected);
      });
    }
  });

  describe('hasConstraints()', () => {
    interface Example {
      readonly description: string;
      readonly input: NumberConstraints;
      readonly expected: boolean;
    }
    const EXAMPLES: readonly Example[] = [
      { description: 'is false for none', input: {}, expected: false },
      { description: 'is false for integer false', input: { integer: false }, expected: false },
      { description: 'is true for integer true', input: { integer: true }, expected: true },
      { description: 'is true for a min', input: { min: 0 }, expected: true },
      { description: 'is true for a max', input: { max: 0 }, expected: true },
    ];
    for (const { description, input, expected } of EXAMPLES) {
      it(description, () => {
        const actual = hasConstraints(input);
        expect(actual).toBe(expected);
      });
    }
  });

  describe('numberRequirement()', () => {
    interface Example {
      readonly description: string;
      readonly input: ValueKindNumber | ValueKindNumbers;
      readonly expected: string;
    }
    const EXAMPLES: readonly Example[] = [
      { description: 'names a number', input: { kind: 'number' }, expected: 'a number' },
      { description: 'names numbers', input: { kind: 'numbers' }, expected: 'numbers' },
      {
        description: 'names a whole number',
        input: { kind: 'number', integer: true },
        expected: 'a whole number',
      },
      {
        description: 'names whole numbers',
        input: { kind: 'numbers', integer: true },
        expected: 'whole numbers',
      },
      {
        description: 'names both bounds',
        input: { kind: 'number', integer: true, min: 1, max: 65535 },
        expected: 'a whole number from 1 to 65535',
      },
      {
        description: 'names a min alone',
        input: { kind: 'numbers', min: 0.5 },
        expected: 'numbers of at least 0.5',
      },
      {
        description: 'names a max alone',
        input: { kind: 'number', max: -1 },
        expected: 'a number of at most -1',
      },
      {
        description: 'writes a small bound as a decimal, without an exponent',
        input: { kind: 'number', min: -1.5e-7, max: 1e-7 },
        expected: 'a number from -0.00000015 to 0.0000001',
      },
      {
        description: 'writes a large bound as a decimal, without an exponent',
        input: { kind: 'numbers', min: -1.5e21, max: 1e21 },
        expected: 'numbers from -1500000000000000000000 to 1000000000000000000000',
      },
      {
        description: 'writes bounds at the edges of where an exponent starts as they are',
        input: { kind: 'number', min: 0.000001, max: 1e20 },
        expected: 'a number from 0.000001 to 100000000000000000000',
      },
    ];
    for (const { description, input, expected } of EXAMPLES) {
      it(description, () => {
        const actual = numberRequirement(input);
        expect(actual).toBe(expected);
      });
    }
  });
});
