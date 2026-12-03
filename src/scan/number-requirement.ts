import type { NumberConstraints, ValueKindNumber, ValueKindNumbers } from '../declaration';

// What a number value takes: a decimal that meets the value's constraints.
// The scanner checks it, and its text names it both in a problem and in the
// help, so that the help says what the scanner checks.

const DECIMAL = /^-?(\d+(\.\d*)?|\.\d+)$/;

// Whether the text is a decimal whose number meets the constraints.
export function meetsNumberRequirement(text: string, constraints: NumberConstraints): boolean {
  if (!DECIMAL.test(text)) {
    return false;
  }
  const value = Number(text);
  const { integer, min, max } = constraints;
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
    return ` from ${min} to ${max}`;
  }
  if (min !== undefined) {
    return ` of at least ${min}`;
  }
  return max !== undefined ? ` of at most ${max}` : '';
}
