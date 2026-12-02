// Each test that checks whether a call throws wraps it in a local `call`, even when it captures nothing.
// oxlint-disable unicorn/consistent-function-scoping

import { describe, expect, it } from 'vitest';

import { checkRecord, checkString, checkStrings, checkWidth, fail } from '../../src/check';

interface InvalidExample {
  readonly description: string;
  readonly input: unknown;
  readonly expected: string;
}

describe('check', () => {
  describe('checkStrings()', () => {
    describe('valid', () => {
      it('accepts an array of strings', () => {
        const call = (): void => {
          checkStrings(['build', '--all'], 'words');
        };
        expect(call).not.toThrow();
      });

      it('accepts an empty array', () => {
        const call = (): void => {
          checkStrings([], 'words');
        };
        expect(call).not.toThrow();
      });
    });

    describe('throws', () => {
      const INVALID_EXAMPLES: readonly InvalidExample[] = [
        {
          description: 'rejects a string',
          input: 'build',
          expected: `'words' must be an array of strings, got "build"`,
        },
        {
          description: 'rejects an array with a number',
          input: ['build', 1],
          expected: `'words' must be an array of strings, got ["build",1]`,
        },
      ];
      for (const { description, input, expected } of INVALID_EXAMPLES) {
        it(description, () => {
          const call = (): void => {
            checkStrings(input, 'words');
          };
          expect(call).toThrow(new Error(expected));
        });
      }
    });
  });

  describe('checkString()', () => {
    describe('valid', () => {
      it('accepts an empty string', () => {
        const call = (): void => {
          checkString('', 'problem');
        };
        expect(call).not.toThrow();
      });
    });

    describe('throws', () => {
      const INVALID_EXAMPLES: readonly InvalidExample[] = [
        {
          description: 'rejects a number',
          input: 3,
          expected: "'problem' must be a string, got 3",
        },
        {
          description: 'rejects undefined',
          input: undefined,
          expected: "'problem' must be a string, got undefined",
        },
      ];
      for (const { description, input, expected } of INVALID_EXAMPLES) {
        it(description, () => {
          const call = (): void => {
            checkString(input, 'problem');
          };
          expect(call).toThrow(new Error(expected));
        });
      }
    });
  });

  describe('checkWidth()', () => {
    describe('valid', () => {
      it('accepts 1', () => {
        const call = (): void => {
          checkWidth(1, 'width');
        };
        expect(call).not.toThrow();
      });
    });

    describe('throws', () => {
      const INVALID_EXAMPLES: readonly InvalidExample[] = [
        {
          description: 'rejects 0',
          input: 0,
          expected: "'width' must be a positive integer, got 0",
        },
        {
          description: 'rejects a fraction',
          input: 1.5,
          expected: "'width' must be a positive integer, got 1.5",
        },
        {
          description: 'rejects a string',
          input: '80',
          expected: `'width' must be a positive integer, got "80"`,
        },
      ];
      for (const { description, input, expected } of INVALID_EXAMPLES) {
        it(description, () => {
          const call = (): void => {
            checkWidth(input, 'width');
          };
          expect(call).toThrow(new Error(expected));
        });
      }
    });
  });

  describe('checkRecord()', () => {
    describe('valid', () => {
      it('gives the object it is given', () => {
        const input = { name: 'build' };
        const actual = checkRecord(input, 'command', 'a command declaration');
        expect(actual).toBe(input);
      });
    });

    describe('throws', () => {
      const INVALID_EXAMPLES: readonly InvalidExample[] = [
        {
          description: 'rejects null',
          // An object to typeof, so the check must reject it by itself.
          // oxlint-disable-next-line unicorn/no-null
          input: null,
          expected: "'command' must be a command declaration, got null",
        },
        {
          description: 'rejects an array',
          input: [],
          expected: "'command' must be a command declaration, got []",
        },
        {
          description: 'rejects a string',
          input: 'build',
          expected: `'command' must be a command declaration, got "build"`,
        },
      ];
      for (const { description, input, expected } of INVALID_EXAMPLES) {
        it(description, () => {
          const call = (): void => {
            checkRecord(input, 'command', 'a command declaration');
          };
          expect(call).toThrow(new Error(expected));
        });
      }
    });
  });

  describe('fail()', () => {
    it('throws with the path, the requirement and the value', () => {
      const call = (): void => {
        fail('command.options.kind.long', 'a non-empty string', 3);
      };
      const message = "'command.options.kind.long' must be a non-empty string, got 3";
      expect(call).toThrow(new Error(message));
    });
  });
});
