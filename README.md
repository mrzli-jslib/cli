# Cli

Declare command-line commands once to parse, document and complete them.

A program declares its commands as data: their options, their arguments and the texts for their help. From that one declaration, the library reads the words of a command line into typed values, writes the usage and help texts, and completes a half-typed line for the shell. It runs no command, reads no process state and prints nothing. The program does that with what the library returns.

## Usage

A program is one command whose subcommands are its commands, nested as deep as needed. Write the declaration `as const`, so that the values are typed from it:

```ts
import type { Command } from '@mrzli-jslib/cli';

import { listBranches } from './git';

const build = {
  name: 'build',
  summary: 'Build a target.',
  description: 'Build the app or another target.',
  options: {
    release: { long: 'release', short: 'r', description: 'Build with optimizations.' },
  },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'target',
        description: 'The target to build.',
        value: { kind: 'choice', choices: ['app', 'cli'] },
        required: false,
      },
    ],
  },
} as const satisfies Command;

const integrate = {
  name: 'integrate',
  summary: "Bring a helper's branch onto this one.",
  description: '',
  options: {},
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'branch',
        description: 'The branch to bring in.',
        value: { kind: 'text', suggestions: listBranches },
        required: true,
      },
    ],
  },
} as const satisfies Command;

export const program = {
  name: 'bin/dev',
  summary: "The project's commands.",
  description: '',
  epilogue: 'bin/dev <command> --help describes a command.',
  options: {},
  arguments: {
    kind: 'subcommands',
    placeholder: 'command',
    heading: 'Commands',
    commands: [build, integrate],
  },
} as const satisfies Command;
```

`listBranches` returns a promise of Git's branch names. The program's `dev.ts` reads the words, calls `read` and acts on its result. It maps each command's name to the function that runs it, so that help and completion load only the declarations:

```ts
import { read } from '@mrzli-jslib/cli';

import { program } from './commands';

const result = await read(program, process.argv.slice(2), process.stdout.columns ?? 80);
switch (result.outcome) {
  case 'completion': {
    process.stdout.write(result.text);
    break;
  }
  case 'help': {
    process.stdout.write(`${result.text}\n`);
    break;
  }
  case 'error': {
    process.stderr.write(`${result.message}\n`);
    process.exitCode = result.exitCode;
    break;
  }
  case 'parsed': {
    const { subcommand } = result.values;
    if (subcommand.name === 'build') {
      // subcommand.options.release is a boolean, and
      // subcommand.positionals.target is 'app' | 'cli' | undefined.
      await (await import('./build')).run(subcommand);
    } else {
      await (await import('./integrate')).run(subcommand);
    }
    break;
  }
}
```

## Declarations

A `Command` has a `name`, a one-line `summary` for its parent's list, a `description` for its help, and optionally `examples`, an `epilogue` and `hidden`. A hidden command is left out of its parent's help and completion, but it is still read when given.

`options` maps the name of each option's value, such as `skipGpu`, to its declaration:

- A flag, such as `{ long: 'skip-gpu', description: '...' }`, is `true` when given and `false` otherwise.
- An option with a value also has `value`, a `placeholder` for the usage and `required`. It is given as `--kind code` or `--kind=code`. An option that is not required is `undefined` when not given.
- `short` adds a one-dash name, such as `-r`. Short options are not bundled, so `-ab` is unknown.
- Every command has the help option, `-h` and `--help`, without declaring it.

`arguments` is one of these:

- `{ kind: 'subcommands', placeholder, heading, commands }`: the first argument names a subcommand, and the words after it are that subcommand's.
- `{ kind: 'positionals', positionals, rest? }`: positional arguments in order, the optional ones last, and with `rest`, the words that the command passes on to a program. `rest` has a `placeholder` for the usage, a `description` and optionally `required`: when it is `true`, at least one word must be passed on.

The last positional argument may repeat, with `repeating: true`. It then takes its values as separate words, one or more, or any number when it is not required, such as `core cli` in `test core cli`. Its value is an array of its kind's values, in the order first given and without repeats, empty when none is given, and each word is read and completed as one value. Separate words let the shell expand a glob into them. An option takes several values in one word instead, with a `list` or `numbers` value.

A value has one of these kinds:

| Kind      | Example        | Value                             | Completion                |
| --------- | -------------- | --------------------------------- | ------------------------- |
| `choice`  | `code`         | one of `choices`                  | the choices               |
| `list`    | `unit,quick`   | choices of `choices`, in an array | the next choice           |
| `number`  | `1.25`         | a number                          | nothing                   |
| `numbers` | `1.25,2`       | numbers, in an array              | nothing                   |
| `text`    | `feature-a`    | the text                          | the `suggestions`, if any |
| `path`    | `src/index.ts` | the text                          | file names, by the shell  |

A number is written as a decimal: an optional `-`, then digits with at most one `.` before, between or after them, such as `2`, `-1`, `1.25`, `1.` or `.5`. A `+` or an exponent, as in `+1` or `1e3`, makes the value invalid.

A `number` or `numbers` value may declare constraints on each number:

- `integer: true` takes only whole numbers, such as `3` or `3.0`, that are safe integers, from -(2^53 - 1) to 2^53 - 1, so that they read exactly.
- `min` and `max` are the least and the greatest number, both included. They are finite, `max` is at least `min`, and they are safe integers when `integer` is `true`.

A number that does not meet them counts as a value that cannot be read: the problem names the option or positional argument and what it takes, and completion goes on after its word. Completion offers nothing for a number, with constraints or without. The help adds what the value takes to the description of its option or positional argument:

```ts
const runs = {
  long: 'runs',
  description: 'How many runs of each scenario; 5 by default.',
  value: { kind: 'number', integer: true, min: 1 },
  placeholder: 'n',
  required: false,
} as const;
```

`--runs 0` gives the problem `Invalid --runs: 0; it takes a whole number of at least 1.`, and the help lists:

```text
  --runs <n>  How many runs of each scenario; 5 by default. It takes a whole
              number of at least 1.
```

A value with both bounds takes, for example, `a whole number from 1 to 65535`, one with only a `max` takes `a number of at most 100`, and a `numbers` value takes `numbers from 0.5 to 4`.

A text value's `suggestions` is a function that returns the suggestions, or a promise of them, such as Git's branch names. The library calls it only during completion. It receives a `SuggestionContext`, what the words before the one being completed give, so that the suggestions can follow them, as a script follows the app named before it:

```ts
import type { Command } from '@mrzli-jslib/cli';

import { listApps, listScripts } from './apps';

const script = {
  name: 'script',
  summary: "Run an app's script.",
  description: '',
  options: {},
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'app',
        description: 'The app.',
        value: { kind: 'text', suggestions: listApps },
        required: true,
      },
      {
        name: 'script',
        description: 'The script to run.',
        value: {
          kind: 'text',
          suggestions: ({ positionals: { app } }) =>
            typeof app === 'string' ? listScripts(app) : [],
        },
        required: true,
      },
    ],
  },
} as const satisfies Command;
```

The context holds:

- `name`, `options` and `positionals`: the command's name, and its values given so far, as `parse` gives them in `values`. A repeating argument's value holds its words before the one being completed. For a command with subcommands, `positionals` is an empty object.
- `parents`: the `name` and `options` of each command that the command is a subcommand of, the program first.

A value that cannot be read, such as `x` for a number or a number outside its constraints, is left out, as if it were not given. The values are typed `unknown`, because the function is written inside the declaration, before the declaration's types are known, so the function checks a value's type before it uses it.

## How the words are read

- A command's options may come before, between and after its positional arguments, in any order, as in git, npm and cargo. A word that starts with `-` is an option word, except `-` alone, which is a plain word.
- A repeating positional argument takes every plain word left, each as one of its values. A value given again is dropped, as in a comma list, so `test core cli core` gives `core` and `cli`. A `list` or `numbers` value is given again when it has the same items in the same order.
- `--` ends the options. After it, in a command with positional arguments and no passed-on words, every word is a positional argument, also one that starts with `-`.
- In a command with passed-on words, `--` ends the command's own words too: every word after it is passed on, also one that starts with `-` or is `--`. The positional arguments not given before it stay unset, or are missing if required. For `test [<target>] [<pytest options>...]`, `test -- -x` gives no target and passes on `-x`. In such a command a positional value that starts with `-`, such as a negative number, cannot be given; a path can be written as `./-draft.py`.
- The passed-on words begin at the first word after the positional arguments are all given, also one that starts with `-`, or after `--`. A positional value that cannot be read, such as `x` for a number, still takes its place, so they begin after it. When the last positional argument repeats, they begin only after `--`, as in `test core cli -- -x`. A command without positional arguments passes on from its first plain word, or after `--`. A `--` where the passed-on words begin only marks their start. From there no word is read, so the passed-on words may hold `--` and the command's own option names.
- An option belongs to the command it is given at. A parent's options come before its subcommand's name. After the name, the words are the subcommand's, so a parent's option there is unknown to the subcommand.
- A help option, `-h` or `--help`, wherever an option may come, asks for the help of the command or subcommand it is given at, whatever else is wrong.
- Otherwise, the first problem is reported, followed by the usage of the command or subcommand it is in, with exit code 2.
- A command whose arguments are subcommands, given without one, with nothing else wrong, shows its full help in place of a problem and its usage, as git and cargo do. It is still an error, with exit code 2, since nothing ran, and its `problem` is `{ kind: 'missing-subcommand' }`. A required option of that command that is missing is reported first, as any other problem is.

## Completion

The completion follows Archon's contract. A shell's completion function runs the program with `__complete` and the words after the program's name, the last one being typed and possibly empty. The program prints `files` on one line when the shell should complete file names, or `words` and then one whole word per line.

Completion offers:

- on an empty word, the subcommands, leaving out hidden ones, or the values of the next positional argument, for each word of a repeating one, leaving out the values it already has,
- once the word starts with `-`, until `--` or the passed-on words, the options in their long form with `--help`, leaving out those already given; an option with a value is offered as `--name=`, except a path option,
- after an option with a value, or after `--name=`, that option's values,
- nothing after a word out of place, such as an unknown option or an option given twice, and nothing for the words that a command passes on, nor after the `--` that begins them.

An earlier value that cannot be read, such as `x` for a number, does not stop completion: its word still takes its place.

A program must not declare a command named `__complete`, because `read` takes that first word as the request.

## Errors

The exported functions check their arguments, including the whole declaration, and throw an `Error` for invalid input, also `read` and `complete` before they return a promise. The message names the part that does not fit, says what it must be and ends with the received value, as in `'command.options.kind.long' must be a non-empty string, got 3`. The promise of `read` or `complete` rejects when a suggestion source throws or rejects.

A problem with the words is not an exception. `parse` and `read` return it as an error with its exit code.

## API

### `read`

`read(program, words, width = 80)` reads a program's words and gives a promise of what to do:

- `{ outcome: 'parsed', values }`: run with the typed values.
- `{ outcome: 'help', text }`: print the help and end with exit code 0.
- `{ outcome: 'error', message, exitCode, problem? }`: print the error and end with the exit code. `problem` says what went wrong when that is the only thing wrong, and is left out for any other error, also when such a problem comes with another one. It is one of these, told apart by its `kind` (the type `ParseProblem`):
  - `{ kind: 'missing-subcommand' }`: a command that needs a subcommand was given none. The `message` is that command's whole help.
  - `{ kind: 'missing-positional', name }`: a required positional argument was not given, and `name` is its name as the command declares it, such as `'app'`. The `message` is the problem and the command's usage. When several are missing, it is the first one, which is also the one the message names. When the command's required passed-on words are missing too, `problem` is left out.

  A program that adds to its help or its error checks `problem` by `kind`, such as an epilogue that lists its apps when the missing positional is `app`:

  ```ts
  if (result.outcome === 'error') {
    const { problem } = result;
    const epilogue =
      problem?.kind === 'missing-positional' && problem.name === 'app' ? appList : '';
    console.error(result.message + epilogue);
    process.exitCode = result.exitCode;
  }
  ```

  `ParseProblem` may gain kinds; a program handles the kinds it knows.

- `{ outcome: 'completion', text }`: print the text, when the first word is `__complete`.

`width` is where the help, the usage and a long list of choices in an error wrap, such as the terminal's width.

```ts
await read(program, ['__complete', 'bu']);
// { outcome: 'completion', text: 'words\nbuild\n' }
```

### `parse`

`parse(program, words, width = 80)` reads a program's words as `read` does, without the completion request, and returns the result at once.

```ts
parse(program, ['build', '-r', 'app']);
// { outcome: 'parsed', values: { options: {}, subcommand: {
//   name: 'build', options: { release: true }, positionals: { target: 'app' } } } }
```

### `complete`

`complete(program, words)` gives a promise of the completion of a half-typed line: `{ kind: 'files' }` or `{ kind: 'words', words }`.

```ts
await complete(program, ['build', '--']);
// { kind: 'words', words: ['--release', '--help'] }
```

### `completionOutput`

`completionOutput(completion)` formats a completion as Archon's contract prints it.

```ts
completionOutput({ kind: 'words', words: ['app', 'cli'] });
// 'words\napp\ncli\n'
```

### `usage` and `help`

`usage(command, prefix, width = 80)` gives a command's usage line, and `help(command, prefix, width = 80)` its whole help. `prefix` is the words that name the command's parents, empty for the program itself.

```ts
usage(build, ['bin/dev']);
// 'Usage: bin/dev build [--release] [<target>]'
```

The usage writes every part in one style, as git does: `<name>` for a required value, `[<name>]` for an optional one, `<name>...` for a repeating one and `[<name>...]` when it is optional, and an option as `[--kind <kind>]`, or `--contact <contact>` when it is required. The words that a command passes on are written as a repeating value. After a repeating last positional argument they need `--`, as cargo shows it, so they are `[-- <arguments>...]`, or `-- <arguments>...` when they are required.

### `usageError` and `USAGE_EXIT_CODE`

`usageError(command, prefix, problem, width = 80)` gives a problem that the declaration cannot express, such as two options that exclude each other, in the form of `parse`'s errors. `USAGE_EXIT_CODE` is its exit code, 2.

```ts
usageError(build, ['bin/dev'], 'No target is built in release.');
// { message: 'No target is built in release.\nUsage: bin/dev build [--release] [<target>]', exitCode: 2 }
```

### Types

A declaration:

- `Command` is a command's or a program's declaration.
- `Option` is `FlagOption` or `ValueOption`, with the shared `OptionBase`.
- `Arguments` is `ArgumentsSubcommands` or `ArgumentsPositionals`, with the shared `ArgumentsBase` and its `kind`, an `ArgumentsKindName`.
- `Positional` is a positional argument, and `Rest` the words passed on.
- `ValueKind` is `ValueKindChoice`, `ValueKindList`, `ValueKindNumber`, `ValueKindNumbers`, `ValueKindText` or `ValueKindPath`, with the shared `ValueKindBase` and its `kind`, a `ValueKindName`. `ValueKindNumber` and `ValueKindNumbers` also have the fields of `NumberConstraints`.
- `SuggestionSource` is a text value's `suggestions` function, and `SuggestionContext` what it receives, with a `SuggestionContextParent` for each parent.

The results:

- `Values<TCommand>` is the typed values of a command's words, and `SubcommandValues<TCommand>` those of the subcommand given.
- `ParseResult<TCommand>` is what `parse` gives: `ParseResultParsed`, `ParseResultHelp` or `ParseResultError`, with the shared `ParseResultBase` and its `outcome`, a `ParseOutcome`.
- `ReadResult<TCommand>` is what `read` gives: a `ParseResult` or a `ReadResultCompletion`. `ReadResultCompletion` extends `ReadResultBase`, whose `outcome` is a `ReadOutcome`. The results of `parse` extend `ParseResultBase` instead, and their outcomes are among the `ReadOutcome`s.
- `ParseProblem` is the `problem` of a `ParseResultError`: `ParseProblemMissingSubcommand` or `ParseProblemMissingPositional`, with the shared `ParseProblemBase` and its `kind`, a `ParseProblemKind`.
- `UsageError` is an error with its exit code.
- `Completion` is `CompletionFiles` or `CompletionWords`, with the shared `CompletionBase` and its `kind`, a `CompletionKind`.

### Constant lists

Each closed set of kinds or outcomes is also a constant list of its values, from which its type is derived:

- `VALUE_KIND_NAMES` lists the `ValueKindName`s, such as `'choice'` and `'text'`.
- `ARGUMENTS_KIND_NAMES` lists the `ArgumentsKindName`s, `'subcommands'` and `'positionals'`.
- `PARSE_OUTCOMES` lists the `ParseOutcome`s, `'parsed'`, `'help'` and `'error'`.
- `PARSE_PROBLEM_KINDS` lists the `ParseProblemKind`s, `'missing-subcommand'` and `'missing-positional'`.
- `READ_OUTCOMES` lists the `ReadOutcome`s: those of `parse`, and `'completion'`.
- `COMPLETION_KINDS` lists the `CompletionKind`s, `'files'` and `'words'`.

## License

MIT. See [LICENSE](LICENSE).
