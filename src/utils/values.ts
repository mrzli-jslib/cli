import { ensureNever } from '@mrzli-jslib/assert';

import type { ValueKind } from '../types/declaration';
import type { ReadValue } from '../types/values';
import { wrapWords } from './wrap';

const DECIMAL = /^-?(\d+(\.\d*)?|\.\d+)$/;

// The value of a text of the kind. Empty text is a missing value. A list
// leaves out empty and repeated choices, such as unit,,unit, which is unit.
// width is where a long list of choices in a problem wraps.
export function readValue(
  kind: ValueKind,
  text: string,
  subject: string,
  width: number,
): ReadValue {
  if (text === '') {
    return { ok: false, problem: `${subject} needs a value.` };
  }
  switch (kind.kind) {
    case 'choice': {
      return kind.choices.includes(text)
        ? { ok: true, value: text }
        : { ok: false, problem: invalid(subject, [text], kind.choices, width) };
    }
    case 'list': {
      const items = [...new Set(text.split(',').filter(Boolean))];
      const unknown = items.filter((item) => !kind.choices.includes(item));
      if (!items.length) {
        return { ok: false, problem: `${subject} needs a value.` };
      }
      return unknown.length
        ? { ok: false, problem: invalid(subject, unknown, kind.choices, width) }
        : { ok: true, value: items };
    }
    case 'numbers': {
      const items = text.split(',').filter(Boolean);
      const bad = items.filter((item) => !DECIMAL.test(item));
      if (!items.length) {
        return { ok: false, problem: `${subject} needs a value.` };
      }
      return bad.length
        ? { ok: false, problem: `Invalid ${subject}: ${bad.join(', ')}; it takes numbers.` }
        : { ok: true, value: [...new Set(items.map(Number))] };
    }
    case 'number': {
      return DECIMAL.test(text)
        ? { ok: true, value: Number(text) }
        : { ok: false, problem: `Invalid ${subject}: ${text}; it takes a number.` };
    }
    case 'text':
    case 'path': {
      return { ok: true, value: text };
    }
    default: {
      return ensureNever(kind);
    }
  }
}

// The problem of values outside the choices. The list of choices follows on
// the same line when it fits and otherwise wraps on lines of their own,
// indented by two spaces.
function invalid(
  subject: string,
  values: readonly string[],
  choices: readonly string[],
  width: number,
): string {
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
