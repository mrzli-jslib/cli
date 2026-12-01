// The tests' declarations are written as const without satisfies Command, so
// that isolatedDeclarations can infer their exported types, and a list of
// other declarations names their types. Each use as a Command checks them.
// They are modeled on bin/dev's commands, with short descriptions and fewer
// choices.

export const verify = {
  name: 'verify',
  summary: 'Run the checks for the changed files.',
  description: 'Run the checks for the kind of change.',
  options: {
    kind: {
      long: 'kind',
      description: 'The kind of change.',
      value: { kind: 'choice', choices: ['markdown', 'tooling', 'code'] },
      placeholder: 'kind',
      required: false,
    },
    skipGpu: { long: 'skip-gpu', description: 'Leave out the GPU tests.' },
    full: { long: 'full', description: 'Also show the whole output.' },
  },
  arguments: { kind: 'positionals', positionals: [] },
} as const;

export const test = {
  name: 'test',
  summary: 'The tests, invisibly.',
  description: 'Run the tests.',
  options: {
    program: {
      long: 'program',
      description: 'Run one test program.',
      value: { kind: 'choice', choices: ['support-io-tests', 'controls-qt-tests'] },
      placeholder: 'name',
      required: false,
    },
    only: {
      long: 'only',
      description: 'Run the named parts.',
      value: { kind: 'list', choices: ['unit', 'quick', 'gpu'] },
      placeholder: 'part',
      required: false,
    },
    scales: {
      long: 'scales',
      description: 'Run quick and gpu at each display scale.',
      value: { kind: 'numbers' },
      placeholder: 'scale',
      required: false,
    },
    visible: { long: 'visible', description: 'Run gpu on the desktop.' },
    sanitize: { long: 'sanitize', description: 'Run on the sanitized build.' },
    full: { long: 'full', description: 'Also show the whole output.' },
  },
  arguments: {
    kind: 'positionals',
    positionals: [],
    rest: { placeholder: 'test arguments', description: 'Go to the test programs.' },
  },
} as const;

export const runApp = {
  name: 'app',
  summary: 'The application, on the desktop.',
  description: 'Build the application and open it.',
  options: {},
  arguments: {
    kind: 'positionals',
    positionals: [],
    rest: { placeholder: 'arguments', description: 'Go to the application.' },
  },
} as const;

export const runGallery = {
  name: 'gallery',
  summary: 'The gallery, on the desktop.',
  description: 'Build the gallery and open it.',
  options: {
    scale: {
      long: 'scale',
      description: 'The display scale.',
      value: { kind: 'number' },
      placeholder: 'scale',
      required: false,
    },
  },
  arguments: {
    kind: 'positionals',
    positionals: [],
    rest: { placeholder: 'arguments', description: 'Go to the gallery.' },
  },
} as const;

export const runCli = {
  name: 'cli',
  summary: 'trading-app-cli, in the terminal.',
  description: 'Build trading-app-cli and run it.',
  options: {},
  arguments: {
    kind: 'positionals',
    positionals: [],
    rest: {
      placeholder: 'arguments',
      description: 'Go to trading-app-cli: its command and options.',
    },
  },
} as const;

export const run = {
  name: 'run',
  summary: 'Build a program and run it.',
  description: 'Build the program and run it.',
  options: {},
  arguments: {
    kind: 'subcommands',
    placeholder: 'program',
    heading: 'Programs',
    commands: [runApp, runGallery, runCli] as readonly [
      typeof runApp,
      typeof runGallery,
      typeof runCli,
    ],
  },
} as const;

export const checkStart = {
  name: 'check-start',
  summary: 'Start a program invisibly.',
  description: 'Build the program and start it invisibly.',
  options: {},
  arguments: {
    kind: 'subcommands',
    placeholder: 'program',
    heading: 'Programs',
    commands: [
      {
        name: 'app',
        summary: 'The application.',
        description: '',
        options: {
          software: { long: 'software', description: "Use Mesa's software renderer." },
        },
        arguments: { kind: 'positionals', positionals: [] },
      },
      {
        name: 'gallery',
        summary: 'The gallery.',
        description: '',
        options: {
          software: { long: 'software', description: "Use Mesa's software renderer." },
        },
        arguments: { kind: 'positionals', positionals: [] },
      },
    ],
  },
} as const;

export const build = {
  name: 'build',
  summary: 'Build a target.',
  description: 'Build the app or another target.',
  options: {
    all: { long: 'all', description: 'Build every target.' },
    sanitize: { long: 'sanitize', description: 'Build with the sanitizers.' },
  },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'target',
        description: 'The target to build.',
        value: { kind: 'choice', choices: ['trading-desktop', 'trading-cli', 'support-io'] },
        required: false,
      },
    ],
  },
} as const;

export const integrate = {
  name: 'integrate',
  summary: "Bring a helper's branch onto this one.",
  description: 'Rebase, verify, fast-forward and clean up.',
  options: {
    noBuild: { long: 'no-build', description: 'Leave out the builds.' },
  },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'branch',
        description: 'The branch to bring in.',
        value: {
          kind: 'text',
          suggestions: (): Promise<readonly string[]> =>
            Promise.resolve(['master', 'feature-a', 'feature-b']),
        },
        required: true,
      },
    ],
  },
} as const;

// Made up, for the kinds no command of bin/dev has together: a path option,
// a required option and a path argument.
export const copy = {
  name: 'copy',
  summary: 'Copy a file.',
  description: 'Copy the file to the folder.',
  options: {
    file: {
      long: 'file',
      description: 'The file to copy.',
      value: { kind: 'path' },
      placeholder: 'path',
      required: false,
    },
    contact: {
      long: 'contact',
      description: 'Who to tell.',
      value: { kind: 'text' },
      placeholder: 'contact',
      required: true,
    },
  },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'folder',
        description: 'Where to copy it.',
        value: { kind: 'path' },
        required: false,
      },
    ],
  },
} as const;

// Made up, for a positional argument followed by passed-on words.
export const exec = {
  name: 'exec',
  summary: 'Run a program in an environment.',
  description: 'Run the program with the environment set up.',
  options: {
    verbose: { long: 'verbose', description: 'Show what is set up.' },
    user: {
      long: 'user',
      description: 'The user to run as.',
      value: { kind: 'text' },
      placeholder: 'user',
      required: false,
    },
  },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'environment',
        description: 'The environment.',
        value: { kind: 'choice', choices: ['dev', 'prod'] },
        required: true,
      },
    ],
    rest: { placeholder: 'program', description: 'The program and its arguments.' },
  },
} as const;

// Made up, for an optional positional argument followed by passed-on words.
export const pytest = {
  name: 'pytest',
  summary: 'Run the tests.',
  description: 'Run the tests of a target, or of every unit.',
  options: {},
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'target',
        description: 'The unit to test.',
        value: { kind: 'choice', choices: ['core', 'cli'] },
        required: false,
      },
      {
        name: 'speed',
        description: 'Which tests to run.',
        value: { kind: 'choice', choices: ['fast', 'slow'] },
        required: false,
      },
    ],
    rest: { placeholder: 'pytest options', description: 'The options of pytest.' },
  },
} as const;

// Made up, for an optional repeating positional argument followed by
// passed-on words.
export const unitTest = {
  name: 'unit-test',
  summary: 'Run the tests of units.',
  description: 'Run the tests of the units, or of every unit.',
  options: { full: { long: 'full', description: 'Also show the whole output.' } },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'unit',
        description: 'A unit to test.',
        value: { kind: 'choice', choices: ['core', 'cli', 'web'] },
        required: false,
        repeating: true,
      },
    ],
    rest: { placeholder: 'pytest options', description: 'The options of pytest.' },
  },
} as const;

// Made up, for a required repeating positional argument with suggestions
// after another positional argument.
export const push = {
  name: 'push',
  summary: 'Push branches.',
  description: 'Push the branches to the remote.',
  options: { force: { long: 'force', description: 'Overwrite the branches there.' } },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'remote',
        description: 'The remote.',
        value: { kind: 'choice', choices: ['origin', 'upstream'] },
        required: true,
      },
      {
        name: 'branch',
        description: 'A branch to push.',
        value: {
          kind: 'text',
          suggestions: (): Promise<readonly string[]> =>
            Promise.resolve(['master', 'feature-a', 'feature-b']),
        },
        required: true,
        repeating: true,
      },
    ],
  },
} as const;

// Made up, for passed-on words that are required.
export const each = {
  name: 'each',
  summary: 'Run a command in each library.',
  description: 'Run the command in each library.',
  options: {
    only: {
      long: 'only',
      description: 'Only in these libraries.',
      value: { kind: 'text' },
      placeholder: 'names',
      required: false,
    },
  },
  arguments: {
    kind: 'positionals',
    positionals: [],
    rest: { placeholder: 'command', description: 'The command to run.', required: true },
  },
} as const;

// A command only for programs to call, which the help and the completion
// leave out.
export const hiddenCommand = {
  name: 'secret',
  summary: 'Not listed.',
  description: '',
  hidden: true,
  options: {},
  arguments: { kind: 'positionals', positionals: [] },
} as const;

export const devCommand = {
  name: 'bin/dev',
  summary: "The project's commands.",
  description: '',
  epilogue: 'bin/dev <command> --help describes a command.',
  options: {},
  arguments: {
    kind: 'subcommands',
    placeholder: 'command',
    heading: 'Commands',
    commands: [verify, test, run, checkStart, build, integrate, copy, hiddenCommand] as readonly [
      typeof verify,
      typeof test,
      typeof run,
      typeof checkStart,
      typeof build,
      typeof integrate,
      typeof copy,
      typeof hiddenCommand,
    ],
  },
} as const;
