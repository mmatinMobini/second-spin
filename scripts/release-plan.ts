/**
 * Works out whether the current commit on main deserves an automatic release
 * and which SemVer bump it should get from the Conventional Commits since the
 * last version tag.
 *
 * Used by .github/workflows/release.yml and handy locally:
 *
 *   npm run release:plan                 # auto bump from commits since the last tag
 *   npm run release:plan -- --bump minor # force a bump
 *
 * When GITHUB_OUTPUT is set it writes `release`, `bump`, `current`, `next`,
 * `last_tag` and `message` outputs for the workflow; otherwise it prints them.
 */
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import {
  bumpVersion,
  inferBumpFromCommits,
  releaseMessageFromCommits,
  type BumpKind,
  type ReleaseCommit,
} from './release-lib.ts';

const HELP = `Usage: npm run release:plan -- [options]

Options:
  --bump <auto|patch|minor|major>  How to pick the bump (default: auto = Conventional Commits since the last vX.Y.Z tag).
  -m, --message <text>             Override the changelog / release note message.
  -h, --help                       Show this help.

Auto rules (highest wins):
  - a commit with type! or a "BREAKING CHANGE:" footer -> major
  - any "feat:" commit                                  -> minor
  - any other non-merge commit (fix, chore, docs, ...)  -> patch
  - only merge/release commits, or nothing since the tag -> no release
`;

interface GitResult {
  ok: boolean;
  stdout: string;
  stderr: string;
}

function git(args: string[]): GitResult {
  const result = spawnSync('git', args, { encoding: 'utf8' });
  return {
    ok: result.status === 0,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

function lastReleaseTag(): string | null {
  const result = git(['describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*']);
  const tag = result.stdout.trim();
  return result.ok && tag ? tag : null;
}

function commitsSince(tag: string | null): ReleaseCommit[] {
  const range = tag ? `${tag}..HEAD` : 'HEAD';
  // Record separator (\x1e) between commits, unit separator (\x1f) between subject and body.
  const result = git(['log', '--format=%s%x1f%b%x1e', range]);
  if (!result.ok) throw new Error(result.stderr.trim() || 'git log failed.');
  return result.stdout
    .split('\x1e')
    .map((record) => record.trim())
    .filter(Boolean)
    .map((record) => {
      const separator = record.indexOf('\x1f');
      if (separator < 0) return { subject: record, body: '' };
      return { subject: record.slice(0, separator).trim(), body: record.slice(separator + 1).trim() };
    });
}

function setOutputs(outputs: Record<string, string>): void {
  const target = process.env.GITHUB_OUTPUT;
  if (!target) return;
  for (const [key, value] of Object.entries(outputs)) {
    const delimiter = `second_spin_${randomUUID().replace(/-/g, '')}`;
    appendFileSync(target, `${key}<<${delimiter}\n${value}\n${delimiter}\n`, 'utf8');
  }
}

function main(): void {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      bump: { type: 'string', default: 'auto' },
      message: { type: 'string', short: 'm', default: '' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });

  if (values.help) {
    console.log(HELP);
    return;
  }

  const bumpInput = (values.bump ?? 'auto').trim().toLowerCase();
  if (!['auto', 'patch', 'minor', 'major'].includes(bumpInput)) {
    throw new Error(`Unknown bump "${values.bump}". Use auto, patch, minor or major.`);
  }

  const topLevel = git(['rev-parse', '--show-toplevel']);
  if (!topLevel.ok) throw new Error('Run this from inside the Second Spin git repository.');
  const root = topLevel.stdout.trim();
  process.chdir(root);

  const packagePath = path.join(root, 'package.json');
  const current = (JSON.parse(readFileSync(packagePath, 'utf8')) as { version?: string }).version;
  if (!current) throw new Error('package.json has no "version" field.');

  const tag = lastReleaseTag();
  const commits = commitsSince(tag);
  const bump: BumpKind | null = bumpInput === 'auto' ? inferBumpFromCommits(commits) : (bumpInput as BumpKind);
  const release = bump !== null;
  const next = bump ? bumpVersion(current, bump) : '';
  const suppliedMessage = (values.message ?? '').trim();
  const message = release ? suppliedMessage || releaseMessageFromCommits(commits) || `Release v${next}` : '';

  const outputs: Record<string, string> = {
    release: release ? 'true' : 'false',
    bump: bump ?? '',
    current,
    next,
    last_tag: tag ?? '',
    message,
  };
  setOutputs(outputs);

  if (!release) {
    console.log(`[release-plan] Nothing to release: no releasable commits since ${tag ?? 'the first commit'}.`);
  } else {
    console.log(`[release-plan] Next release: ${current} -> ${next} (${bump} bump, changes since ${tag ?? 'the first commit'})`);
    for (const line of message.split('\n')) console.log(`  - ${line}`);
  }
  if (!process.env.GITHUB_OUTPUT) {
    for (const [key, value] of Object.entries(outputs)) {
      console.log(`${key}=${key === 'message' ? JSON.stringify(value) : value}`);
    }
  }
}

try {
  main();
} catch (error) {
  console.error(`[release-plan] Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
