import type { NumberConstraints, ValueKindNumber, ValueKindNumbers } from '../declaration';

// What a number value takes: a decimal that meets the value's constraints.
// The scanner checks it, and its text names it both in a problem and in the
// help, so that the help says what the scanner checks.

const DECIMAL = /^-?(\d+(\.\d*)?|\.\d+)$/;

// A decimal whose fraction, if any, is zeros, such as 3, 3. or 3.0. The text
// decides it, as a fraction finer than a double holds, such as the one in
// 1.0000000000000001, is lost when it is read.
const WHOLE_DECIMAL = /^-?(\d+(\.0*)?|\.0+)$/;

// Whether the text is a decimal whose number meets the constraints.
export function meetsNumberRequirement(text: string, constraints: NumberConstraints): boolean {
  const { integer, min, max } = constraints;
  if (!(integer === true ? WHOLE_DECIMAL : DECIMAL).test(text)) {
    return false;
  }
  const value = Number(text);
  return (
    (integer !== true || Number.isSafeInteger(value)) &&
    (min === undefined || value >= min) &&
    (max === undefined || value <= max)
  );
}

// Whether the constraints require anything beyond a decimal.
export function hasConstraints(constraints: NumberConstraints): boolean {
  return (
    constraints.integer === true || constraints.min !== undefined || constraints.max !== undefined
  );
}

// What the value takes, in words, such as "a number", "a whole number from 1
// to 65535" or "numbers of at least 0.5".
export function numberRequirement(kind: ValueKindNumber | ValueKindNumbers): string {
  const noun = kind.integer === true ? 'whole number' : 'number';
  const taken = kind.kind === 'numbers' ? `${noun}s` : `a ${noun}`;
  return `${taken}${rangeText(kind.min, kind.max)}`;
}

// The bounds in words, after the noun; empty without bounds.
function rangeText(min: number | undefined, max: number | undefined): string {
  if (min !== undefined && max !== undefined) {
    return ` from ${decimalText(min)} to ${decimalText(max)}`;
  }
  if (min !== undefined) {
    return ` of at least ${decimalText(min)}`;
  }
  return max !== undefined ? ` of at most ${decimalText(max)}` : '';
}

// A finite number written as a decimal that a number value reads, with the
// digits of String(), which gives the shortest digits that read back as the
// number, but without its exponent, so that 1e-7 is 0.0000001. String() uses
// an exponent only below 1e-6 in size, where the point comes before all the
// digits, and from 1e21, where it comes after them.
function decimalText(value: number): string {
  const text = String(value);
  const at = text.indexOf('e');
  if (at < 0) {
    return text;
  }
  const sign = text.startsWith('-') ? '-' : '';
  const [whole = '', fraction = ''] = text.slice(sign.length, at).split('.');
  const digits = `${whole}${fraction}`;
  const point = whole.length + Number(text.slice(at + 1));
  return point <= 0
    ? `${sign}0.${'0'.repeat(-point)}${digits}`
    : `${sign}${digits}${'0'.repeat(point - digits.length)}`;
}
