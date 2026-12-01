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
// built-in modules. It is the entry point, so it alone reads the process's
// arguments and its own location. The meta repository type-checks and tests
// it, because a library has no types for Bun and Node.

import { lstat, mkdir, readFile, readlink, rm, symlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';

// The owner folder's link, relative to the library's folder.
const ownerLink = '.links/mrzli-jslib';

const dependencyFields = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
] as const;

// This script is in scripts/, so the library's folder is its parent. The ban
// on reading process.argv is for library code, and this is the entry point.
// oxlint-disable-next-line no-restricted-properties
process.exitCode = await setUp(dirname(import.meta.dir), process.argv.slice(2));

// Links the owner folder and installs, and returns the exit code.
async function setUp(libraryFolder: string, installOptions: readonly string[]): Promise<number> {
  let problem: string | undefined;
  try {
    problem = await linkOwnerFolder(libraryFolder);
  } catch (error) {
    problem = error instanceof Error ? error.message : String(error);
  }
  if (problem !== undefined) {
    console.error(`setup: ${problem}`);
    return 1;
  }
  return run(libraryFolder, ['bun', 'install', ...installOptions]);
}

// Makes .links/mrzli-jslib a symbolic link to the owner folder, after checking
// that each library that package.json links through it is there. A missing,
// wrong or dangling link is replaced, and anything else at its path is left.
// Returns what went wrong, or undefined.
async function linkOwnerFolder(libraryFolder: string): Promise<string | undefined> {
  const manifestPath = join(libraryFolder, 'package.json');
  const libraries = linkedLibraries(await readFile(manifestPath, 'utf8'));
  if (libraries === undefined) {
    return `${manifestPath} is not a JSON object`;
  }
  const ownerFolder = await ownerFolderOf(libraryFolder);
  if (ownerFolder === undefined) {
    return `could not find the main checkout of ${libraryFolder} with git rev-parse`;
  }
  for (const library of libraries) {
    if (!(await exists(join(ownerFolder, library)))) {
      return (
        `the library ${library}, which package.json links, is missing in the owner ` +
        `folder ${ownerFolder}; clone it there first`
      );
    }
  }
  const linkPath = join(libraryFolder, ownerLink);
  const present = await exists(linkPath);
  if (present && !(await lstat(linkPath)).isSymbolicLink()) {
    return `${linkPath} is not a symbolic link; remove it, so that it can link the owner folder`;
  }
  if (present && (await readlink(linkPath)) === ownerFolder) {
    return undefined;
  }
  if (present) {
    await rm(linkPath);
  }
  await mkdir(dirname(linkPath), { recursive: true });
  await symlink(ownerFolder, linkPath);
  console.log(`setup: linked ${ownerLink} to ${ownerFolder}`);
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

// The owner folder of a checkout, or undefined when Git cannot say. Git's
// common folder is the main checkout's .git, also in a worktree, so the main
// checkout is its parent, and the owner folder the main checkout's parent.
async function ownerFolderOf(libraryFolder: string): Promise<string | undefined> {
  const git = Bun.spawn(['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'], {
    cwd: libraryFolder,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const output = await new Response(git.stdout).text();
  return (await git.exited) === 0 ? dirname(dirname(output.trim())) : undefined;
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
