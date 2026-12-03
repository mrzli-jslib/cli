import { checkStrings, checkWidth } from '../check';
import {
  checkCommand,
  type Command,
  type Option,
  type Positional,
  type Rest,
  type ValueKind,
} from '../declaration';
import {
  hasConstraints,
  HELP_LONG,
  HELP_SHORT,
  numberRequirement,
  optionName,
  repeatsLast,
} from '../scan';
import { DEFAULT_WIDTH } from './defaults';
import { wrapWords } from './wrap';

// The usage texts a declaration gives: the short usage, which an error
// prints, and the help, which adds the command's own prose and the lists
// of what it declares. prefix is the words that name the command's parents,
// such as bin/dev, or bin/dev run for run's subcommands.

// The widest name in a list that its description follows on the same line;
// a wider one has its description on the next line.
const WIDEST_NAME = 24;

// The least width a description wraps at, however far the names push it.
const MINIMUM_ROOM = 30;

// How the words passed on are read (parse()), for a command without
// positional arguments, for one with them, and for one whose last positional
// argument repeats.
const REST_RULE =
  "They start at the first plain word, or after --, and go on as they are, -- and the command's options included.";
const REST_AFTER_POSITIONALS_RULE =
  'They start at the first word after the positional arguments, also one that starts with -, ' +
  'except a -- there, which only marks their start. ' +
  'A -- given earlier starts them right after it, and leaves the positional arguments not yet given unset, or missing if required. ' +
  "They go on as they are, -- and the command's options included.";
const REST_AFTER_REPEATING_RULE =
  'They start after --, as the last positional argument takes every plain word before it. ' +
  'The positional arguments not given before -- stay unset or empty, or missing if required. ' +
  "They go on as they are, -- and the command's options included.";

const HELP_OPTION: Option = {
  long: HELP_LONG,
  short: HELP_SHORT,
  description: 'Show this help.',
};

/**
 * Gives a command's short usage: the words that name it, then its options and
 * arguments, wrapped at the width under the first of them. A program prints it
 * after a problem with the words, as `usageError` does.
 *
 * @param command The command's declaration.
 * @param prefix The words that name the command's parents, such as
 * `['bin/dev']` for the program `bin/dev`'s command `verify`. It is empty for
 * the program itself.
 * @param width The width, in columns, that the usage wraps at, such as the
 * terminal's. The default is 80.
 * @returns The usage, on one line or more.
 * @throws {Error} When `command` is not a command declaration, `prefix` is not
 * an array of strings, or `width` is not a positive integer. The message
 * names the part that does not fit, such as
 * `'command.options.kind.long' must be a non-empty string, got 3`.
 *
 * @example
 * usage(verify, ['bin/dev']);
 * // 'Usage: bin/dev verify [--kind <kind>] [--full]'
 */
export function usage(
  command: Command,
  prefix: readonly string[],
  width: number = DEFAULT_WIDTH,
): string {
  checkCommand(command, 'command');
  checkStrings(prefix, 'prefix');
  checkWidth(width, 'width');
  return usageText(command, prefix, width);
}

/**
 * Gives a command's help: its usage, its description, the list of its
 * subcommands or arguments, the list of its options with the help option
 * last, its examples and its epilogue. A number value with constraints adds
 * what it takes to the description of its option or positional argument, such
 * as `It takes a whole number of at least 1.` The prose and the lists wrap at
 * the width. The examples do not wrap.
 *
 * @param command The command's declaration.
 * @param prefix The words that name the command's parents, as for `usage`.
 * @param width The width, in columns, that the help wraps at, such as the
 * terminal's. The default is 80. A list's descriptions keep at least 30
 * columns, however wide its names are.
 * @returns The help, on several lines.
 * @throws {Error} When `command` is not a command declaration, `prefix` is not
 * an array of strings, or `width` is not a positive integer.
 *
 * @example
 * help(build, ['bin/dev']);
 * // 'Usage: bin/dev build [--all] [<target>]\nBuild a target.\n\nArguments: ...'
 */
export function help(
  command: Command,
  prefix: readonly string[],
  width: number = DEFAULT_WIDTH,
): string {
  checkCommand(command, 'command');
  checkStrings(prefix, 'prefix');
  checkWidth(width, 'width');
  return helpText(command, prefix, width);
}

// The usage line, such as "Usage: bin/dev verify [--kind <kind>] [--full]",
// wrapped at the width under the first option or argument.
export function usageText(command: Command, prefix: readonly string[], width: number): string {
  const head = `Usage: ${[...prefix, command.name].join(' ')}`;
  const indent = ' '.repeat(head.length + 1);
  return wrapWords([head, ...synopsisParts(command)], width, '', indent).join('\n');
}

// The usage line, the command's prose, its subcommands or arguments, its
// options, the help option last, its examples, unwrapped, and the epilogue's
// prose, the prose wrapped at the width.
export function helpText(command: Command, prefix: readonly string[], width: number): string {
  const declared = command.arguments;
  const listed =
    declared.kind === 'subcommands'
      ? [
          section(
            width,
            declared.heading,
            declared.commands
              .filter((sub) => sub.hidden !== true)
              .map((sub) => [sub.name, sub.summary]),
          ),
        ]
      : [
          section(width, 'Arguments', [
            ...declared.positionals.map((positional): readonly [string, string] => [
              positionalForm(positional),
              valueDescription(positional.description, positional.value),
            ]),
            ...(declared.rest !== undefined
              ? [
                  [
                    restForm(declared.rest, repeatsLast(declared.positionals)),
                    `${declared.rest.description} ${restRule(declared.positionals)}`,
                  ] as const,
                ]
              : []),
          ]),
        ];
  const options = section(
    width,
    'Options',
    [...Object.values(command.options), HELP_OPTION].map((option) => [
      optionForm(option, true),
      valueDescription(option.description, option.value),
    ]),
  );
  const head = [usageText(command, prefix, width), wrapText(command.description, width)];
  const name = [...prefix, command.name].join(' ');
  const examples =
    command.examples !== undefined && command.examples.length > 0
      ? ['Examples:', ...command.examples.map((example) => `  ${name} ${example}`)].join('\n')
      : '';
  return [
    head.filter((text) => text !== '').join('\n'),
    ...listed,
    options,
    examples,
    wrapText(command.epilogue ?? '', width),
  ]
    .filter((text) => text !== '')
    .join('\n\n');
}

function synopsisParts(command: Command): readonly string[] {
  const options = Object.values(command.options).map((option) => {
    const form = optionForm(option, false);
    return option.value !== undefined && option.required ? form : `[${form}]`;
  });
  const declared = command.arguments;
  if (declared.kind === 'subcommands') {
    return [...options, `<${declared.placeholder}>`, '[<arguments>...]'];
  }
  return [
    ...options,
    ...declared.positionals.map(positionalForm),
    ...(declared.rest === undefined
      ? []
      : [restForm(declared.rest, repeatsLast(declared.positionals))]),
  ];
}

// An option as the usage shows it: --kind <kind>, --only <part>[,<part>...],
// or with its short name in the option list, -h, --help.
function optionForm(option: Option, withShort: boolean): string {
  const name =
    withShort && option.short !== undefined
      ? `-${option.short}, ${optionName(option)}`
      : optionName(option);
  if (option.value === undefined) {
    return name;
  }
  const value = `<${option.placeholder}>`;
  return option.value.kind === 'list' || option.value.kind === 'numbers'
    ? `${name} ${value}[,${value}...]`
    : `${name} ${value}`;
}

// An option's or a positional argument's description, followed by what its
// number value takes when the value has constraints, such as "It takes a
// whole number of at least 1.", so that the help says what parse() checks.
function valueDescription(description: string, value: ValueKind | undefined): string {
  if (value === undefined || (value.kind !== 'number' && value.kind !== 'numbers')) {
    return description;
  }
  return hasConstraints(value)
    ? [description, `It takes ${numberRequirement(value)}.`].filter((text) => text !== '').join(' ')
    : description;
}

// A positional argument as the usage shows it: <branch> or [<target>], or for
// a repeating one, <unit>... or [<unit>...].
function positionalForm(positional: Positional): string {
  const form = positional.repeating === true ? `<${positional.name}>...` : `<${positional.name}>`;
  return positional.required ? form : `[${form}]`;
}

// The passed-on words as the usage shows them, in the form of a repeating
// positional argument: [<arguments>...], or <command>... when they are
// required. After a repeating positional argument they need --, which the
// form shows: [-- <arguments>...] or -- <command>...
function restForm(rest: Rest, afterRepeating: boolean): string {
  const form = `<${rest.placeholder}>...`;
  const marked = afterRepeating ? `-- ${form}` : form;
  return rest.required === true ? marked : `[${marked}]`;
}

// Where the passed-on words start, by the positional arguments before them.
function restRule(positionals: readonly Positional[]): string {
  if (positionals.length === 0) {
    return REST_RULE;
  }
  return repeatsLast(positionals) ? REST_AFTER_REPEATING_RULE : REST_AFTER_POSITIONALS_RULE;
}

// A list under its heading, each name followed by its description, the
// descriptions' lines aligned and wrapped at the width; empty without
// entries.
function section(
  width: number,
  heading: string,
  entries: ReadonlyArray<readonly [string, string]>,
): string {
  if (entries.length === 0) {
    return '';
  }
  const column = Math.max(
    ...entries.map(([name]) => name.length).filter((length) => length <= WIDEST_NAME),
    0,
  );
  const indent = ' '.repeat(2 + column + 2);
  const room = Math.max(width - indent.length, MINIMUM_ROOM);
  const lines = entries.flatMap(([name, description]) => {
    const [first = '', ...more] = wrapText(description, room).split('\n');
    const rest = more.map((line) => `${indent}${line}`);
    const entryLines =
      name.length > column
        ? [`  ${name}`, `${indent}${first}`, ...rest]
        : [`  ${name.padEnd(column)}  ${first}`, ...rest];
    return entryLines.map((line) => line.trimEnd());
  });
  return [`${heading}:`, ...lines].join('\n');
}

// The text's lines wrapped at the width, each further line of a line keeping
// its leading spaces. A word wider than the width stays whole.
function wrapText(text: string, width: number): string {
  return text
    .split('\n')
    .flatMap((line) => {
      const lead = line.slice(0, line.length - line.trimStart().length);
      return wrapWords(line.slice(lead.length).split(' '), width, lead, lead);
    })
    .join('\n');
}
