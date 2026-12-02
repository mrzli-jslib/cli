import { ensureNever } from '@mrzli-jslib/assert';

import type { ValueKind } from '../declaration';
import { plain, type ProblemText } from './problem-text';

const DECIMAL = /^-?(\d+(\.\d*)?|\.\d+)$/;

// The kinds of what reading a value gives.
export const READ_VALUE_KINDS = ['value', 'problem'] as const;
export type ReadValueKind = (typeof READ_VALUE_KINDS)[number];

export interface ReadValueBase {
  readonly kind: ReadValueKind;
}

export interface ReadValueValue extends ReadValueBase {
  readonly kind: 'value';
  readonly value: unknown;
}

// Why the text is not a value; the problem names the value as subject.
export interface ReadValueProblem extends ReadValueBase {
  readonly kind: 'problem';
  readonly problem: ProblemText;
}

// A value read from its text, or why it cannot be.
export type ReadValue = ReadValueValue | ReadValueProblem;

// The value of a text of the kind. Empty text is a missing value. A list
// leaves out empty and repeated choices, such as unit,,unit, which is unit.
export function readValue(kind: ValueKind, text: string, subject: string): ReadValue {
  if (text === '') {
    return { kind: 'problem', problem: plain(`${subject} needs a value.`) };
  }
  switch (kind.kind) {
    case 'choice': {
      return kind.choices.includes(text)
        ? { kind: 'value', value: text }
        : {
            kind: 'problem',
            problem: { kind: 'choices', subject, values: [text], choices: kind.choices },
          };
    }
    case 'list': {
      const items = [...new Set(text.split(',').filter((item) => item !== ''))];
      const unknown = items.filter((item) => !kind.choices.includes(item));
      if (items.length === 0) {
        return { kind: 'problem', problem: plain(`${subject} needs a value.`) };
      }
      return unknown.length > 0
        ? {
            kind: 'problem',
            problem: { kind: 'choices', subject, values: unknown, choices: kind.choices },
          }
        : { kind: 'value', value: items };
    }
    case 'numbers': {
      const items = text.split(',').filter((item) => item !== '');
      const bad = items.filter((item) => !DECIMAL.test(item));
      if (items.length === 0) {
        return { kind: 'problem', problem: plain(`${subject} needs a value.`) };
      }
      return bad.length > 0
        ? {
            kind: 'problem',
            problem: plain(`Invalid ${subject}: ${bad.join(', ')}; it takes numbers.`),
          }
        : { kind: 'value', value: [...new Set(items.map(Number))] };
    }
    case 'number': {
      return DECIMAL.test(text)
        ? { kind: 'value', value: Number(text) }
        : { kind: 'problem', problem: plain(`Invalid ${subject}: ${text}; it takes a number.`) };
    }
    case 'text':
    case 'path': {
      return { kind: 'value', value: text };
    }
    default: {
      return ensureNever(kind);
    }
  }
}

// Whether two values that readValue() gave are the same: equal, or for a list
// or numbers, with the same items in the same order.
export function sameValue(first: unknown, second: unknown): boolean {
  if (isArray(first) && isArray(second)) {
    return first.length === second.length && first.every((item, index) => item === second[index]);
  }
  return first === second;
}

// Array.isArray() without the any that it narrows to.
function isArray(value: unknown): value is readonly unknown[] {
  return Array.isArray(value);
}
