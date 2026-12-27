/**
 * Cuts a release of Second Spin:
 *
 *   npm run release:patch -- -m "Fix a bug"
 *   npm run release:minor -- -m "Add a feature"
 *   npm run release:major -- -m "Redesign"
 *   npm run release -- 2.1.0 -m "Explicit version"
 *
 * It checks the code, bumps package.json + package-lock.json, adds a CHANGELOG
 * entry, commits, tags vX.Y.Z, pushes the current branch and tag, and opens a
 * GitHub Release for the tag. Run `npm run release -- --help` for the flags.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import {
  bumpVersion,
  insertChangelogEntry,
  localDateStamp,
  parseGitHubSlug,
  releaseNotes,
} from './release-lib.ts';

const HELP = `Usage: npm run release -- <patch|minor|major|X.Y.Z> [options]
       npm run release:patch|minor|major [-- options]

Options:
  -m, --message <text>   Changelog bullet(s) and release note body.
                         Multi-line text or lines starting with "-" are kept as list items.
  --skip-checks          Skip lint, tests and build (faster, use with care).
  --no-push              Commit and tag locally; do not push or create a GitHub Release.
  --dry-run              Print what would happen and exit without touching anything.
  -h, --help             Show this help.

What a release does:
  1. Requires a clean working tree and a checked-out branch.
  2. Runs: npm run lint, npm test, npm run build (unless --skip-checks).
  3. Bumps package.json and package-lock.json, inserts a CHANGELOG.md section.
  4. Commits "chore(release): vX.Y.Z" and creates an annotated tag vX.Y.Z.
  5. Pushes the current branch and the tag atomically to origin.
  6. Creates a GitHub Release for the tag (when origin is github.com and gh is signed in).
     If the push fails, the local commit and tag are rolled back so you can simply retry.
`;

interface RunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
}

function run(command: string, args: string[], options: { capture?: boolean } = {}): RunResult {
  const capture = options.capture ?? false;
  const result = spawnSync(command, args, {
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
  });
  return {
    ok: result.status === 0,
    stdout: (result.stdout ?? '').trim(),
    stderr: (result.stderr ?? '').trim(),
  };
}

/**
 * Runs npm with fixed, shell-safe arguments. On Windows npm is a .cmd shim, so
 * it is invoked through cmd.exe rather than spawning the shim directly.
 */
function npmRun(args: string[], options: { capture?: boolean } = {}): RunResult {
  if (process.platform === 'win32') {
    const comspec = process.env.ComSpec ?? 'cmd.exe';
    return run(comspec, ['/d', '/s', '/c', `npm ${args.join(' ')}`], options);
  }
  return run('npm', args, options);
}

function git(args: string[]): RunResult {
  return run('git', args, { capture: true });
}

/** Writes `version` into package.json or package-lock.json, keeping their 2-space JSON layout. */
function setJsonVersion(filePath: string, version: string): void {
  const data = JSON.parse(readFileSync(filePath, 'utf8')) as {
    version?: string;
    packages?: Record<string, { version?: string }>;
  };
  data.version = version;
  if (data.packages?.['']) data.packages[''].version = version;
  writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function fail(message: string): never {
  console.error(`\n[release] Error: ${message}`);
  process.exit(1);
}

function main(): void {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      message: { type: 'string', short: 'm' },
      'skip-checks': { type: 'boolean', default: false },
      'no-push': { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });

  if (values.help) {
    console.log(HELP);
    return;
  }
  if (positionals.length === 0) {
    console.log(HELP);
    process.exit(1);
  }
  if (positionals.length > 1) {
    fail(`Expected one bump argument (patch, minor, major or X.Y.Z), got: ${positionals.join(' ')}`);
  }

  // 1. Repository state -----------------------------------------------------
  const inside = git(['rev-parse', '--is-inside-work-tree']);
  if (!inside.ok || inside.stdout !== 'true') {
    fail('Run this from inside the Second Spin git repository.');
  }
  const root = git(['rev-parse', '--show-toplevel']).stdout;
  process.chdir(root);

  const branchResult = git(['symbolic-ref', '--short', '-q', 'HEAD']);
  if (!branchResult.ok) {
    fail('HEAD is detached. Check out a branch (for example main or develop) and try again.');
  }
  const branch = branchResult.stdout;

  const status = git(['status', '--porcelain']).stdout;
  if (status !== '') {
    fail(`The working tree has uncommitted changes. Commit or stash them first:\n${status}`);
  }

  // 2. Work out the next version --------------------------------------------
  const packagePath = path.join(root, 'package.json');
  const currentVersion = (JSON.parse(readFileSync(packagePath, 'utf8')) as { version?: string }).version;
  if (!currentVersion) fail('package.json has no "version" field.');

  let nextVersion: string;
  try {
    nextVersion = bumpVersion(currentVersion, positionals[0]);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
  const tag = `v${nextVersion}`;
  const message = (values.message ?? '').trim() || `Release ${tag}`;

  if (git(['rev-parse', '-q', '--verify', `refs/tags/${tag}`]).ok) {
    fail(`Tag ${tag} already exists. Pick a higher version.`);
  }

  const remote = git(['remote', 'get-url', 'origin']);
  const slug = remote.ok ? parseGitHubSlug(remote.stdout) : null;
  const shouldPush = !values['no-push'] && remote.ok;
  if (!values['no-push'] && !remote.ok) {
    console.log('[release] No "origin" remote is configured — the release will be kept local.');
  }

  console.log(`[release] Second Spin ${currentVersion} -> ${nextVersion} on branch ${branch}`);
  console.log(`[release] Tag ${tag} · ${message.replace(/\s*\n\s*/g, ' ')}`);
  if (values['dry-run']) {
    console.log('[release] Dry run — nothing was changed.');
    return;
  }

  // 3. Checks ----------------------------------------------------------------
  if (values['skip-checks']) {
    console.log('[release] Skipping checks (--skip-checks).');
  } else {
    const checks: Array<[string, string[]]> = [
      ['npm run lint', ['run', 'lint']],
      ['npm test', ['test']],
      ['npm run build', ['run', 'build']],
    ];
    for (const [label, args] of checks) {
      console.log(`\n[release] Checking: ${label}`);
      if (!npmRun(args).ok) {
        fail(`"${label}" failed — nothing was changed. Fix it and run the release again.`);
      }
    }
  }

  // 4. Bump package.json + package-lock.json, update the changelog ------------
  console.log(`\n[release] Bumping version to ${nextVersion}`);
  setJsonVersion(packagePath, nextVersion);
  const lockPath = path.join(root, 'package-lock.json');
  if (existsSync(lockPath)) setJsonVersion(lockPath, nextVersion);

  const changelogPath = path.join(root, 'CHANGELOG.md');
  const changelogExisted = existsSync(changelogPath);
  const changelog = changelogExisted
    ? readFileSync(changelogPath, 'utf8')
    : '# Changelog\n\nAll notable changes to Second Spin are documented here.\n';
  writeFileSync(
    changelogPath,
    insertChangelogEntry(changelog, { version: nextVersion, date: localDateStamp(new Date()), message }),
    'utf8',
  );

  const trackedFiles = ['package.json', 'package-lock.json'];
  const releaseFiles = [...trackedFiles, 'CHANGELOG.md'];

  /** Undoes the version bump and changelog edit before anything was committed. */
  const restoreWorkingTree = (): void => {
    git(['reset', '-q', 'HEAD', '--', ...releaseFiles]);
    git(['checkout', '--', ...trackedFiles]);
    if (!changelogExisted) rmSync(changelogPath, { force: true });
  };

  /** Undoes the release commit + tag (the tree was clean before the release started). */
  const rollbackReleaseCommit = (): void => {
    git(['tag', '-d', tag]);
    git(['reset', '--hard', 'HEAD~1']);
    if (!changelogExisted) rmSync(changelogPath, { force: true });
  };

  // 5. Commit + tag -----------------------------------------------------------
  if (!git(['add', '--', ...releaseFiles]).ok) {
    restoreWorkingTree();
    fail('Could not stage the release files.');
  }
  const commit = git(['commit', '-m', `chore(release): ${tag}`]);
  if (!commit.ok) {
    restoreWorkingTree();
    fail(`git commit failed — the version bump was rolled back.\n${commit.stderr || commit.stdout}`);
  }
  if (!git(['tag', '-a', tag, '-m', `Second Spin ${tag}`]).ok) {
    rollbackReleaseCommit();
    fail('git tag failed — the release commit was rolled back.');
  }

  // 6. Push -------------------------------------------------------------------
  if (!shouldPush) {
    console.log(`\n[release] Committed and tagged ${tag} locally. Publish it later with:`);
    console.log(`  git push origin ${branch} refs/tags/${tag}`);
    return;
  }

  console.log(`\n[release] Pushing ${branch} and ${tag} to origin`);
  const pushResult = run('git', ['push', '--atomic', 'origin', `HEAD:refs/heads/${branch}`, `refs/tags/${tag}`], {
    capture: true,
  });
  if (!pushResult.ok) {
    rollbackReleaseCommit();
    fail(
      `Pushing failed — the local release was rolled back.\n${pushResult.stderr || pushResult.stdout}\n` +
        'Check the remote and try again.',
    );
  }

  // 7. GitHub Release ---------------------------------------------------------
  let releaseUrl = '';
  if (slug) {
    console.log('[release] Creating GitHub Release');
    const gh = run(
      'gh',
      ['release', 'create', tag, '--title', `Second Spin ${tag}`, '--notes', releaseNotes({ version: nextVersion, message, slug })],
      { capture: true },
    );
    if (gh.ok) {
      releaseUrl = gh.stdout.split(/\r?\n/).filter(Boolean).pop() ?? '';
    } else {
      console.log(
        `[release] Tag ${tag} is pushed, but the GitHub Release could not be created ` +
          `(${gh.stderr || gh.stdout || 'gh failed'}).\n` +
          `  Create it at https://github.com/${slug}/releases/new?tag=${tag}`,
      );
    }
  }

  console.log(`\n[release] Done — Second Spin ${tag} is released from ${branch}.`);
  if (releaseUrl) console.log(`[release] Release: ${releaseUrl}`);
  if (branch === 'main') {
    console.log('[release] Keep develop in sync: git switch develop && git merge --no-ff main && git push origin develop');
  }
}

try {
  main();
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
