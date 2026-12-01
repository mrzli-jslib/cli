// Each test that checks whether a call throws wraps it in a local `call`, even when it captures nothing.
// oxlint-disable unicorn/consistent-function-scoping

import { describe, expect, it } from 'vitest';

import { checkCommand, checkWidth } from '../../../src/utils/check';
import { devCommand, each, push, unitTest, verify } from '../test-commands';

const POSITIONALS = { kind: 'positionals', positionals: [] };

describe('check', () => {
  describe('checkCommand()', () => {
    describe('valid', () => {
      it('accepts a program with nested subcommands and every kind of value', () => {
        const call = (): void => {
          checkCommand(devCommand, 'command');
        };
        expect(call).not.toThrow();
      });

      it('accepts a repeating last positional argument', () => {
        const call = (): void => {
          checkCommand(push, 'command');
          checkCommand(unitTest, 'command');
        };
        expect(call).not.toThrow();
      });

      it('accepts required passed-on words', () => {
        const call = (): void => {
          checkCommand(each, 'command');
        };
        expect(call).not.toThrow();
      });
    });

    describe('throws', () => {
      interface InvalidExample {
        readonly description: string;
        readonly input: unknown;
        readonly expected: string;
      }

      const BRANCH = { name: 'branch', description: '', value: { kind: 'text' }, required: true };

      const INVALID_EXAMPLES: readonly InvalidExample[] = [
        {
          description: 'rejects null',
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
          description: 'rejects an empty name',
          input: { ...verify, name: '' },
          expected: `'command.name' must be a non-empty string, got ""`,
        },
        {
          description: 'rejects a description that is not a string',
          input: { ...verify, description: 1 },
          expected: "'command.description' must be a string, got 1",
        },
        {
          description: 'rejects examples that are not strings',
          input: { ...verify, examples: [1] },
          expected: "'command.examples' must be an array of strings, got [1]",
        },
        {
          description: 'rejects an epilogue that is not a string',
          input: { ...verify, epilogue: false },
          expected: "'command.epilogue' must be a string, got false",
        },
        {
          description: 'rejects a hidden that is not a boolean',
          input: { ...verify, hidden: 'yes' },
          expected: `'command.hidden' must be a boolean, got "yes"`,
        },
        {
          description: 'rejects options that are not an object',
          input: { ...verify, options: [] },
          expected: "'command.options' must be an object of options, got []",
        },
        {
          description: 'rejects an option that is not an object',
          input: { ...verify, options: { full: true } },
          expected: "'command.options.full' must be an option, got true",
        },
        {
          description: 'rejects an empty short name',
          input: { ...verify, options: { full: { long: 'full', short: '', description: '' } } },
          expected: `'command.options.full.short' must be a non-empty string, got ""`,
        },
        {
          description: 'rejects an option with a value but no placeholder',
          input: {
            ...verify,
            options: { kind: { long: 'kind', description: '', value: { kind: 'text' } } },
          },
          expected: "'command.options.kind.placeholder' must be a non-empty string, got undefined",
        },
        {
          description: 'rejects an option whose required is not a boolean',
          input: {
            ...verify,
            options: {
              kind: { long: 'kind', description: '', value: { kind: 'text' }, placeholder: 'x' },
            },
          },
          expected: "'command.options.kind.required' must be a boolean, got undefined",
        },
        {
          description: 'rejects an unknown kind of value',
          input: {
            ...verify,
            options: {
              kind: {
                long: 'kind',
                description: '',
                value: { kind: 'choise' },
                placeholder: 'x',
                required: false,
              },
            },
          },
          expected:
            '\'command.options.kind.value.kind\' must be one of choice, list, number, numbers, text, path, got "choise"',
        },
        {
          description: 'rejects choices that are not strings',
          input: {
            ...verify,
            arguments: {
              ...POSITIONALS,
              positionals: [
                {
                  name: 'target',
                  description: '',
                  value: { kind: 'list', choices: 'a,b' },
                  required: false,
                },
              ],
            },
          },
          expected:
            '\'command.arguments.positionals[0].value.choices\' must be an array of strings, got "a,b"',
        },
        {
          description: 'rejects suggestions that are not a function',
          input: {
            ...verify,
            arguments: {
              ...POSITIONALS,
              positionals: [
                {
                  name: 'branch',
                  description: '',
                  value: { kind: 'text', suggestions: ['main'] },
                  required: true,
                },
              ],
            },
          },
          expected:
            '\'command.arguments.positionals[0].value.suggestions\' must be a function, got ["main"]',
        },
        {
          description: 'rejects a positional argument without a name',
          input: {
            ...verify,
            arguments: {
              ...POSITIONALS,
              positionals: [{ description: '', value: { kind: 'path' }, required: true }],
            },
          },
          expected:
            "'command.arguments.positionals[0].name' must be a non-empty string, got undefined",
        },
        {
          description: 'rejects a repeating that is not a boolean',
          input: {
            ...verify,
            arguments: { ...POSITIONALS, positionals: [{ ...BRANCH, repeating: 'yes' }] },
          },
          expected: `'command.arguments.positionals[0].repeating' must be a boolean, got "yes"`,
        },
        {
          description: 'rejects a repeating positional argument before the last',
          input: {
            ...verify,
            arguments: {
              ...POSITIONALS,
              positionals: [{ ...BRANCH, repeating: true }, BRANCH],
            },
          },
          expected:
            "'command.arguments.positionals[0].repeating' must be false or left out before the last positional argument, got true",
        },
        {
          description: 'rejects positional arguments that are not an array',
          input: { ...verify, arguments: { kind: 'positionals' } },
          expected:
            "'command.arguments.positionals' must be an array of positional arguments, got undefined",
        },
        {
          description: 'rejects a rest without a placeholder',
          input: { ...verify, arguments: { ...POSITIONALS, rest: { description: '' } } },
          expected:
            "'command.arguments.rest.placeholder' must be a non-empty string, got undefined",
        },
        {
          description: 'rejects a rest whose required is not a boolean',
          input: {
            ...verify,
            arguments: {
              ...POSITIONALS,
              rest: { placeholder: 'command', description: '', required: 1 },
            },
          },
          expected: "'command.arguments.rest.required' must be a boolean, got 1",
        },
        {
          description: 'rejects missing arguments',
          input: { ...verify, arguments: undefined },
          expected: "'command.arguments' must be the arguments of a command, got undefined",
        },
        {
          description: 'rejects subcommands that are not an array',
          input: {
            ...verify,
            arguments: { kind: 'subcommands', placeholder: 'command', heading: 'Commands' },
          },
          expected: "'command.arguments.commands' must be an array of commands, got undefined",
        },
        {
          description: 'names a nested subcommand by its path',
          input: {
            ...verify,
            arguments: {
              kind: 'subcommands',
              placeholder: 'command',
              heading: 'Commands',
              commands: [verify, { ...verify, summary: undefined }],
            },
          },
          expected: "'command.arguments.commands[1].summary' must be a string, got undefined",
        },
      ];
      for (const { description, input, expected } of INVALID_EXAMPLES) {
        it(description, () => {
          const call = (): void => {
            checkCommand(input, 'command');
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
      interface InvalidExample {
        readonly description: string;
        readonly input: unknown;
        readonly expected: string;
      }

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
});
