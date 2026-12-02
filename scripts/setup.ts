// Copied from the mrzli-jslib meta repository by .meta/bin/dev libs sync.
// Edit it there, not in this library.
//
// bun run setup [<bun install options>] sets up a clone or a Git worktree of
// the library. It links the owner folder, the folder that holds the
// @mrzli-jslib/* libraries, at .links/mrzli-jslib, and then runs bun install
// with the options given, such as --frozen-lockfile. package.json links
// another library as link:.links/mrzli-jslib/<name>, and Bun resolves that path
// before it runs any lifecycle script, so the link must be there first. Git
// ignores the link.
//
// It runs before anything is installed, so it uses only Bun, Git and Node's
// built-in modules. Its main part runs only when Bun runs the script, and it
// alone reads the process's arguments and the script's location. The meta
// repository's tools import findOwnerFolder and linkOwnerFolder, which take
// the effects they use, to link the owner folder for themselves. The meta
// repository type-checks, lints and tests the script, because a library has
// no types for Bun and Node.

import { lstat, mkdir, readFile, readlink, rm, symlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';

// The owner folder's link, relative to the folder of the package that has it.
export const ownerLink = '.links/mrzli-jslib';

// The fields of package.json that hold dependencies.
const dependencyFields = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
] as const;

// Runs a program in a folder, without a shell, with its standard error output
// on the terminal, and returns its standard output, or undefined when it
// failed.
export type RunCaptured = (
  cwd: string,
  argv: readonly [string, ...string[]],
) => Promise<string | undefined>;

// What linkOwnerFolder uses of the outside world.
export interface LinkEffects {
  // Whether anything is at a path, a symbolic link counting as itself.
  readonly pathExists: (path: string) => Promise<boolean>;
  // The target of the symbolic link at a path, or undefined when the path is
  // missing or is not a symbolic link.
  readonly readLink: (path: string) => Promise<string | undefined>;
  // Makes a path a symbolic link to a target, with the folders it needs,
  // replacing a symbolic link that is there.
  readonly replaceLink: (path: string, target: string) => Promise<void>;
}

// The kinds of what findOwnerFolder gives.
const OWNER_FOLDER_KINDS = ['found', 'problem'] as const;
type OwnerFolderKind = (typeof OWNER_FOLDER_KINDS)[number];

// The owner folder that findOwnerFolder found, or why it found none.
interface OwnerFolderBase {
  readonly kind: OwnerFolderKind;
}

interface OwnerFolderFound extends OwnerFolderBase {
  readonly kind: 'found';
  readonly path: string;
}

interface OwnerFolderProblem extends OwnerFolderBase {
  readonly kind: 'problem';
  readonly message: string;
}

export type OwnerFolder = OwnerFolderFound | OwnerFolderProblem;

// The kinds of what linkOwnerFolder did.
const LINK_OUTCOME_KINDS = ['linked', 'kept', 'problem'] as const;
type LinkOutcomeKind = (typeof LINK_OUTCOME_KINDS)[number];

// What linkOwnerFolder did: it made the link, kept a link that was right, or
// changed nothing because of a problem.
interface LinkOutcomeBase {
  readonly kind: LinkOutcomeKind;
}

interface LinkOutcomeLinked extends LinkOutcomeBase {
  readonly kind: 'linked';
}

interface LinkOutcomeKept extends LinkOutcomeBase {
  readonly kind: 'kept';
}

interface LinkOutcomeProblem extends LinkOutcomeBase {
  readonly kind: 'problem';
  readonly message: string;
}

export type LinkOutcome = LinkOutcomeLinked | LinkOutcomeKept | LinkOutcomeProblem;

if (import.meta.main === true) {
  // This script is in scripts/, so the library's folder is its parent. The ban
  // on reading process.argv is for library code, and this is the entry point.
  // oxlint-disable-next-line no-restricted-properties
  process.exitCode = await setUp(dirname(import.meta.dir), process.argv.slice(2));
}

// The owner folder of the checkout that holds a folder. Git's common folder
// is the main checkout's .git, also in a worktree, so the main checkout is
// its parent, and the owner folder the main checkout's parent.
export async function findOwnerFolder(
  folder: string,
  runCaptured: RunCaptured,
): Promise<OwnerFolder> {
  const common = await runCaptured(folder, [
    'git',
    'rev-parse',
    '--path-format=absolute',
    '--git-common-dir',
  ]);
  return common === undefined
    ? {
        kind: 'problem',
        message: `could not find the main checkout of ${folder} with git rev-parse`,
      }
    : { kind: 'found', path: dirname(dirname(common.trim())) };
}

// Makes .links/mrzli-jslib in a package's folder a symbolic link to the owner
// folder, after checking that the owner folder and each library that the
// package's package.json text links through the link are there. A missing,
// wrong or dangling link is replaced, and anything else at its path is left.
export async function linkOwnerFolder(
  packageFolder: string,
  manifestText: string,
  ownerFolder: string,
  effects: LinkEffects,
): Promise<LinkOutcome> {
  const manifestPath = join(packageFolder, 'package.json');
  const libraries = linkedLibraries(manifestText);
  if (libraries === undefined) {
    return { kind: 'problem', message: `${manifestPath} is not a JSON object` };
  }
  if (!(await effects.pathExists(ownerFolder))) {
    return { kind: 'problem', message: `the owner folder ${ownerFolder} is missing` };
  }
  for (const library of libraries) {
    if (!(await effects.pathExists(join(ownerFolder, library)))) {
      return {
        kind: 'problem',
        message:
          `the library ${library}, which package.json links, is missing in the owner ` +
          `folder ${ownerFolder}; clone it there first`,
      };
    }
  }
  const linkPath = join(packageFolder, ownerLink);
  const target = await effects.readLink(linkPath);
  if (target === ownerFolder) {
    return { kind: 'kept' };
  }
  if (target === undefined && (await effects.pathExists(linkPath))) {
    return {
      kind: 'problem',
      message: `${linkPath} is not a symbolic link; remove it, so that it can link the owner folder`,
    };
  }
  await effects.replaceLink(linkPath, ownerFolder);
  return { kind: 'linked' };
}

// Links the owner folder and installs, and returns the exit code.
async function setUp(libraryFolder: string, installOptions: readonly string[]): Promise<number> {
  let problem: string | undefined;
  try {
    problem = await linkLibrary(libraryFolder);
  } catch (error) {
    problem = error instanceof Error ? error.message : String(error);
  }
  if (problem !== undefined) {
    console.error(`setup: ${problem}`);
    return 1;
  }
  return run(libraryFolder, ['bun', 'install', ...installOptions]);
}

// Finds the owner folder and links it in the library's folder, and returns
// what went wrong, or undefined.
async function linkLibrary(libraryFolder: string): Promise<string | undefined> {
  const manifestText = await readFile(join(libraryFolder, 'package.json'), 'utf8');
  const ownerFolder = await findOwnerFolder(libraryFolder, runCapturedProgram);
  if (ownerFolder.kind === 'problem') {
    return ownerFolder.message;
  }
  const outcome = await linkOwnerFolder(libraryFolder, manifestText, ownerFolder.path, {
    pathExists: exists,
    readLink: readLinkTarget,
    replaceLink,
  });
  if (outcome.kind === 'problem') {
    return outcome.message;
  }
  if (outcome.kind === 'linked') {
    console.log(`setup: linked ${ownerLink} to ${ownerFolder.path}`);
  }
  return undefined;
}

// The names of the libraries that a package.json text links through the owner
// folder's link, in any of its dependency fields, or undefined when the text
// is not a JSON object.
function linkedLibraries(manifestText: string): string[] | undefined {
  let manifest: unknown;
  try {
    manifest = JSON.parse(manifestText);
  } catch {
    return undefined;
  }
  if (!isRecord(manifest)) {
    return undefined;
  }
  const prefix = `link:${ownerLink}/`;
  return dependencyFields.flatMap((field) => {
    const dependencies = manifest[field];
    return isRecord(dependencies)
      ? Object.values(dependencies)
          .filter((spec): spec is string => typeof spec === 'string' && spec.startsWith(prefix))
          .map((spec) => spec.slice(prefix.length))
      : [];
  });
}

// Runs a program as RunCaptured says.
async function runCapturedProgram(
  cwd: string,
  argv: readonly [string, ...string[]],
): Promise<string | undefined> {
  const child = Bun.spawn([...argv], { cwd, stdio: ['ignore', 'pipe', 'inherit'] });
  const output = await new Response(child.stdout).text();
  return (await child.exited) === 0 ? output : undefined;
}

// Whether anything is at a path, a symbolic link counting as itself.
async function exists(path: string): Promise<boolean> {
  try {
    await lstat(path);
    return true;
  } catch (error) {
    if (isRecord(error) && error['code'] === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

// The target of the symbolic link at a path, or undefined when the path is
// missing or is not a symbolic link.
async function readLinkTarget(path: string): Promise<string | undefined> {
  try {
    return await readlink(path);
  } catch (error) {
    if (isRecord(error) && (error['code'] === 'ENOENT' || error['code'] === 'EINVAL')) {
      return undefined;
    }
    throw error;
  }
}

// Makes a path a symbolic link to a target, with the folders it needs,
// replacing a symbolic link that is there. It removes nothing else.
async function replaceLink(path: string, target: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  if ((await readLinkTarget(path)) !== undefined) {
    await rm(path);
  }
  await symlink(target, path);
}

// Runs a program with its output on the terminal, and returns its exit code,
// or 1 when a signal ended it.
async function run(cwd: string, argv: readonly string[]): Promise<number> {
  const child = Bun.spawn([...argv], { cwd, stdio: ['inherit', 'inherit', 'inherit'] });
  const status = await child.exited;
  return child.signalCode === null ? status : 1;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
