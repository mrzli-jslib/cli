import { describe, expect, it } from 'vitest';

import type { ProblemText } from '../../../src/scan';
import { formatProblem } from '../../../src/usage/format-problem';

describe('format-problem', () => {
  describe('formatProblem()', () => {
    describe('valid', () => {
      it('gives a plain problem as its text, at any width', () => {
        const problem: ProblemText = { kind: 'plain', text: 'Unexpected argument: x' };
        const actual = formatProblem(problem, 5);
        expect(actual).toBe('Unexpected argument: x');
      });

      it('puts the choices on the same line when they fit', () => {
        const problem: ProblemText = {
          kind: 'choices',
          subject: '--kind',
          values: ['z'],
          choices: ['a', 'b'],
        };
        const actual = formatProblem(problem, 80);
        expect(actual).toBe('Invalid --kind: z; the choices: a, b.');
      });

      it('puts the choices on the same line when the line is exactly the width', () => {
        const problem: ProblemText = {
          kind: 'choices',
          subject: '--kind',
          values: ['z'],
          choices: ['a', 'b'],
        };
        const actual = formatProblem(problem, 37);
        expect(actual).toBe('Invalid --kind: z; the choices: a, b.');
      });

      it('names several values, separated by commas', () => {
        const problem: ProblemText = {
          kind: 'choices',
          subject: '--kind',
          values: ['z', 'y'],
          choices: ['a'],
        };
        const actual = formatProblem(problem, 80);
        expect(actual).toBe('Invalid --kind: z, y; the choices: a.');
      });

      it('wraps the choices on lines of their own, indented, when they do not fit', () => {
        const problem: ProblemText = {
          kind: 'choices',
          subject: '--kind',
          values: ['z'],
          choices: ['a', 'b'],
        };
        const actual = formatProblem(problem, 36);
        expect(actual).toBe(['Invalid --kind: z; the choices:', '  a, b.'].join('\n'));
      });

      it('fills each wrapped line with as many choices as fit', () => {
        const problem: ProblemText = {
          kind: 'choices',
          subject: '--kind',
          values: ['z'],
          choices: ['alpha', 'beta', 'gamma', 'delta', 'epsilon'],
        };
        const actual = formatProblem(problem, 20);
        expect(actual).toBe(
          [
            'Invalid --kind: z; the choices:',
            '  alpha, beta,',
            '  gamma, delta,',
            '  epsilon.',
          ].join('\n'),
        );
      });

      it('keeps the head whole when it is wider than the width', () => {
        const problem: ProblemText = {
          kind: 'choices',
          subject: '--kind',
          values: ['z'],
          choices: ['a', 'b'],
        };
        const actual = formatProblem(problem, 10);
        expect(actual).toBe(['Invalid --kind: z; the choices:', '  a, b.'].join('\n'));
      });
    });
  });
});
