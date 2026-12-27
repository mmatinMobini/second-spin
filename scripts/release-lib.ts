/**
 * Pure helpers behind `scripts/release.ts`. Kept free of I/O so they can be
 * unit-tested with Vitest.
 */

const PLAIN_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/** Parses a plain `MAJOR.MINOR.PATCH` version into its three numbers. */
export function parseVersion(version: string): [number, number, number] {
  const match = PLAIN_VERSION.exec(version.trim());
  if (!match) {
    throw new Error(`"${version}" is not a plain X.Y.Z version (for example 1.2.0).`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Returns -1, 0 or 1 depending on whether `a` is lower than, equal to or higher than `b`. */
export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] > right[index] ? 1 : -1;
  }
  return 0;
}

/**
 * Works out the next version from the current one.
 * `bump` is `patch`, `minor`, `major` or an explicit `X.Y.Z` that must be higher.
 */
export function bumpVersion(current: string, bump: string): string {
  const [major, minor, patch] = parseVersion(current);
  const requested = bump.trim();

  if (requested === 'major') return `${major + 1}.0.0`;
  if (requested === 'minor') return `${major}.${minor + 1}.0`;
  if (requested === 'patch') return `${major}.${minor}.${patch + 1}`;

  let explicit: string;
  try {
    explicit = parseVersion(requested).join('.');
  } catch {
    throw new Error(`Unknown bump "${bump}". Use patch, minor, major or an explicit X.Y.Z version.`);
  }
  if (compareVersions(explicit, current) <= 0) {
    throw new Error(`v${explicit} must be higher than the current version v${current}.`);
  }
  return explicit;
}

/** `YYYY-MM-DD` in the machine's local time zone. */
export function localDateStamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function bulletLines(message: string): string[] {
  return message
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `- ${line.replace(/^[-*]\s+/, '')}`);
}

export interface ChangelogEntry {
  version: string;
  date: string;
  message: string;
}

/**
 * Adds a new `## [version] — date` section right after the `[Unreleased]`
 * block (or at the top of the release history when there is no such block).
 */
export function insertChangelogEntry(changelog: string, entry: ChangelogEntry): string {
  const bullets = bulletLines(entry.message);
  const section = [
    `## [${entry.version}] — ${entry.date}`,
    '',
    ...(bullets.length > 0 ? bullets : [`- Release v${entry.version}`]),
    '',
  ];

  const source = changelog.replace(/\r\n/g, '\n').split('\n');
  const firstRelease = source.findIndex((line) => /^## \[(?!Unreleased\])/i.test(line));
  const insertAt = firstRelease >= 0 ? firstRelease : source.length;

  const head = source.slice(0, insertAt);
  while (head.length > 0 && head[head.length - 1].trim() === '') head.pop();
  const tail = source.slice(insertAt);

  const merged = [...head, '', ...section, ...tail].join('\n');
  return `${merged.replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;
}

/** Extracts `owner/repo` from a GitHub SSH or HTTPS remote URL. */
export function parseGitHubSlug(remoteUrl: string): string | null {
  const trimmed = remoteUrl.trim();
  const patterns = [
    /^git@github\.com:(?<owner>[\w.-]+)\/(?<repo>[\w.-]+?)(?:\.git)?$/,
    /^ssh:\/\/git@github\.com\/(?<owner>[\w.-]+)\/(?<repo>[\w.-]+?)(?:\.git)?$/,
    /^https:\/\/github\.com\/(?<owner>[\w.-]+)\/(?<repo>[\w.-]+?)(?:\.git)?\/?$/,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(trimmed);
    if (match?.groups?.owner && match.groups.repo) {
      return `${match.groups.owner}/${match.groups.repo}`;
    }
  }
  return null;
}

/** Markdown body for the GitHub Release created for a version. */
export function releaseNotes(options: { version: string; message: string; slug: string }): string {
  const bullets = bulletLines(options.message);
  return [
    `## Second Spin v${options.version}`,
    '',
    ...(bullets.length > 0 ? bullets : [`- Release v${options.version}`]),
    '',
    `**Changelog:** https://github.com/${options.slug}/blob/main/CHANGELOG.md`,
    '',
  ].join('\n');
}
