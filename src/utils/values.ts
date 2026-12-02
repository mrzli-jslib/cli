import { ensureNever } from '@mrzli-jslib/assert';

import type { ValueKind } from '../types/declaration';
import type { ProblemText, ReadValue } from '../types/values';
import { wrapWords } from './wrap';

const DECIMAL = /^-?(\d+(\.\d*)?|\.\d+)$/;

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
      const items = [...new Set(text.split(',').filter(Boolean))];
      const unknown = items.filter((item) => !kind.choices.includes(item));
      if (!items.length) {
        return { kind: 'problem', problem: plain(`${subject} needs a value.`) };
      }
      return unknown.length
        ? {
            kind: 'problem',
            problem: { kind: 'choices', subject, values: unknown, choices: kind.choices },
          }
        : { kind: 'value', value: items };
    }
    case 'numbers': {
      const items = text.split(',').filter(Boolean);
      const bad = items.filter((item) => !DECIMAL.test(item));
      if (!items.length) {
        return { kind: 'problem', problem: plain(`${subject} needs a value.`) };
      }
      return bad.length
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

// A plain problem.
export function plain(text: string): ProblemText {
  return { kind: 'plain', text };
}

// A problem's text, wrapped at the width. For values outside the choices, the
// list of choices follows on the same line when it fits and otherwise wraps
// on lines of their own, indented by two spaces.
export function formatProblem(problem: ProblemText, width: number): string {
  if (problem.kind === 'plain') {
    return problem.text;
  }
  const { subject, values, choices } = problem;
  const head = `Invalid ${subject}: ${values.join(', ')}; the choices:`;
  const line = `${head} ${choices.join(', ')}.`;
  if (line.length <= width) {
    return line;
  }
  const items = choices.map((choice, index) =>
    index < choices.length - 1 ? `${choice},` : `${choice}.`,
  );
  const lines = wrapWords(items, width, '  ', '  ');
  return [head, ...lines].join('\n');
}
