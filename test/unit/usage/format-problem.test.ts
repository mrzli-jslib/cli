import { describe, expect, it } from 'vitest';

import type { ProblemText } from '../../../src/scan';
import { formatProblem } from '../../../src/usage/format-problem';

describe('format-problem', () => {
  describe('formatProblem()', () => {
    describe('valid', () => {
      interface Example {
        readonly description: string;
        readonly problem: ProblemText;
        readonly width: number;
        readonly expected: string;
      }
      const EXAMPLES: readonly Example[] = [
        {
          description: 'gives a plain problem as its text, at any width',
          problem: { kind: 'plain', text: 'Unexpected argument: x' },
          width: 5,
          expected: 'Unexpected argument: x',
        },
        {
          description: 'puts the choices on the same line when they fit',
          problem: { kind: 'choices', subject: '--kind', values: ['z'], choices: ['a', 'b'] },
          width: 80,
          expected: 'Invalid --kind: z; the choices: a, b.',
        },
        {
          description: 'puts the choices on the same line when the line is exactly the width',
          problem: { kind: 'choices', subject: '--kind', values: ['z'], choices: ['a', 'b'] },
          width: 37,
          expected: 'Invalid --kind: z; the choices: a, b.',
        },
        {
          description: 'names several values, separated by commas',
          problem: { kind: 'choices', subject: '--kind', values: ['z', 'y'], choices: ['a'] },
          width: 80,
          expected: 'Invalid --kind: z, y; the choices: a.',
        },
        {
          description: 'wraps the choices on lines of their own, indented, when they do not fit',
          problem: { kind: 'choices', subject: '--kind', values: ['z'], choices: ['a', 'b'] },
          width: 36,
          expected: ['Invalid --kind: z; the choices:', '  a, b.'].join('\n'),
        },
        {
          description: 'fills each wrapped line with as many choices as fit',
          problem: {
            kind: 'choices',
            subject: '--kind',
            values: ['z'],
            choices: ['alpha', 'beta', 'gamma', 'delta', 'epsilon'],
          },
          width: 20,
          expected: [
            'Invalid --kind: z; the choices:',
            '  alpha, beta,',
            '  gamma, delta,',
            '  epsilon.',
          ].join('\n'),
        },
        {
          description: 'keeps the head whole when it is wider than the width',
          problem: { kind: 'choices', subject: '--kind', values: ['z'], choices: ['a', 'b'] },
          width: 10,
          expected: ['Invalid --kind: z; the choices:', '  a, b.'].join('\n'),
        },
      ];
      for (const { description, problem, width, expected } of EXAMPLES) {
        it(description, () => {
          const actual = formatProblem(problem, width);
          expect(actual).toBe(expected);
        });
      }
    });
  });
});
