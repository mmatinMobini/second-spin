import { describe, expect, it } from 'vitest';
import {
  bumpVersion,
  compareVersions,
  inferBumpFromCommits,
  insertChangelogEntry,
  isBreakingCommit,
  isReleaseCommit,
  localDateStamp,
  parseConventionalCommit,
  parseGitHubSlug,
  parseVersion,
  releaseMessageFromCommits,
  releaseNotes,
} from './release-lib.ts';

const BASE_CHANGELOG = `# Changelog

All notable changes to Second Spin are documented here.

## [Unreleased]

## [1.0.0] — 2026-12-27

### Added
- First release
`;

describe('parseVersion', () => {
  it('parses plain X.Y.Z versions', () => {
    expect(parseVersion('1.2.3')).toEqual([1, 2, 3]);
    expect(parseVersion('0.0.10')).toEqual([0, 0, 10]);
    expect(parseVersion(' 12.34.56 ')).toEqual([12, 34, 56]);
  });

  it.each(['1.2', 'v1.2.3', '1.2.3-beta.1', '1.2.x', '01.2.3', '', 'latest'])(
    'rejects %j',
    (value) => {
      expect(() => parseVersion(value)).toThrow(/not a plain X\.Y\.Z version/);
    },
  );
});

describe('compareVersions', () => {
  it('orders versions numerically, not alphabetically', () => {
    expect(compareVersions('1.2.3', '1.2.3')).toBe(0);
    expect(compareVersions('1.2.3', '1.10.0')).toBe(-1);
    expect(compareVersions('2.0.0', '1.9.9')).toBe(1);
    expect(compareVersions('1.2.10', '1.2.9')).toBe(1);
  });
});

describe('bumpVersion', () => {
  it('bumps patch, minor and major following SemVer', () => {
    expect(bumpVersion('1.0.0', 'patch')).toBe('1.0.1');
    expect(bumpVersion('1.0.0', 'minor')).toBe('1.1.0');
    expect(bumpVersion('1.9.3', 'minor')).toBe('1.10.0');
    expect(bumpVersion('1.9.3', 'major')).toBe('2.0.0');
    expect(bumpVersion('0.4.2', 'minor')).toBe('0.5.0');
  });

  it('accepts an explicit higher version', () => {
    expect(bumpVersion('1.0.0', '2.5.0')).toBe('2.5.0');
    expect(bumpVersion('1.0.0', ' 1.0.1 ')).toBe('1.0.1');
  });

  it('rejects versions that do not move forward', () => {
    expect(() => bumpVersion('1.2.0', '1.2.0')).toThrow(/must be higher than the current version v1\.2\.0/);
    expect(() => bumpVersion('1.2.0', '1.1.9')).toThrow(/must be higher/);
    expect(() => bumpVersion('1.2.0', '0.9.0')).toThrow(/must be higher/);
  });

  it('explains unknown bump names', () => {
    expect(() => bumpVersion('1.0.0', 'huge')).toThrow(/Unknown bump "huge"/);
    expect(() => bumpVersion('1.0.0', 'v2.0.0')).toThrow(/Unknown bump/);
  });
});

describe('localDateStamp', () => {
  it('formats local dates as YYYY-MM-DD with zero padding', () => {
    expect(localDateStamp(new Date(2026, 0, 5, 9, 30))).toBe('2026-01-05');
    expect(localDateStamp(new Date(2026, 11, 27, 23, 59))).toBe('2026-12-27');
  });
});

describe('insertChangelogEntry', () => {
  it('adds the new section right after [Unreleased]', () => {
    const result = insertChangelogEntry(BASE_CHANGELOG, {
      version: '1.1.0',
      date: '2027-01-02',
      message: 'Add saved searches',
    });
    expect(result).toBe(`# Changelog

All notable changes to Second Spin are documented here.

## [Unreleased]

## [1.1.0] — 2027-01-02

- Add saved searches

## [1.0.0] — 2026-12-27

### Added
- First release
`);
  });

  it('keeps pending notes inside [Unreleased]', () => {
    const changelog = BASE_CHANGELOG.replace('## [Unreleased]\n', '## [Unreleased]\n\n- Work in progress\n');
    const result = insertChangelogEntry(changelog, {
      version: '1.1.0',
      date: '2027-01-02',
      message: 'Ship it',
    });
    expect(result).toContain('## [Unreleased]\n\n- Work in progress\n\n## [1.1.0] — 2027-01-02\n\n- Ship it\n\n## [1.0.0]');
  });

  it('turns multi-line messages into tidy bullets', () => {
    const result = insertChangelogEntry(BASE_CHANGELOG, {
      version: '2.0.0',
      date: '2027-03-01',
      message: '- New hero layout\n* Reworked ring\n\nFaster showroom',
    });
    expect(result).toContain('## [2.0.0] — 2027-03-01\n\n- New hero layout\n- Reworked ring\n- Faster showroom\n\n## [1.0.0]');
  });

  it('falls back to a release bullet when there is no message', () => {
    const result = insertChangelogEntry(BASE_CHANGELOG, { version: '1.0.1', date: '2027-01-03', message: '   ' });
    expect(result).toContain('## [1.0.1] — 2027-01-03\n\n- Release v1.0.1\n\n## [1.0.0]');
  });

  it('handles CRLF files and changelogs with no [Unreleased] or releases', () => {
    const crlf = insertChangelogEntry(BASE_CHANGELOG.replace(/\n/g, '\r\n'), {
      version: '1.0.1',
      date: '2027-01-03',
      message: 'Fix windows',
    });
    expect(crlf).not.toContain('\r');
    expect(crlf).toContain('## [Unreleased]\n\n## [1.0.1] — 2027-01-03\n\n- Fix windows\n\n## [1.0.0]');

    const fresh = insertChangelogEntry('# Changelog\n\nIntro.\n', {
      version: '1.0.0',
      date: '2026-12-27',
      message: 'First release',
    });
    expect(fresh).toBe('# Changelog\n\nIntro.\n\n## [1.0.0] — 2026-12-27\n\n- First release\n');
  });
});

describe('parseGitHubSlug', () => {
  it.each([
    ['git@github.com:mmatinMobini/second-spin.git', 'mmatinMobini/second-spin'],
    ['git@github.com:mmatinMobini/second-spin', 'mmatinMobini/second-spin'],
    ['ssh://git@github.com/mmatinMobini/second-spin.git', 'mmatinMobini/second-spin'],
    ['https://github.com/mmatinMobini/second-spin.git', 'mmatinMobini/second-spin'],
    ['https://github.com/mmatinMobini/second-spin/', 'mmatinMobini/second-spin'],
  ])('reads %s', (url, slug) => {
    expect(parseGitHubSlug(url)).toBe(slug);
  });

  it.each(['https://gitlab.com/someone/thing.git', 'C:/repos/bare.git', ''])('ignores %j', (url) => {
    expect(parseGitHubSlug(url)).toBeNull();
  });
});

describe('releaseNotes', () => {
  it('builds markdown notes with bullets and a changelog link', () => {
    const notes = releaseNotes({
      version: '2.0.0',
      message: 'Fresh gallery redesign\nFaster 3D scenes',
      slug: 'mmatinMobini/second-spin',
    });
    expect(notes).toBe(`## Second Spin v2.0.0

- Fresh gallery redesign
- Faster 3D scenes

**Changelog:** https://github.com/mmatinMobini/second-spin/blob/main/CHANGELOG.md
`);
  });
});

describe('parseConventionalCommit', () => {
  it('reads type, scope, breaking marker and description', () => {
    expect(parseConventionalCommit('feat(demo): add browser demo')).toEqual({
      type: 'feat',
      scope: 'demo',
      breaking: false,
      description: 'add browser demo',
    });
    expect(parseConventionalCommit('fix: correct bag total')).toEqual({
      type: 'fix',
      scope: null,
      breaking: false,
      description: 'correct bag total',
    });
    expect(parseConventionalCommit('feat(api)!: drop v1 routes')).toEqual({
      type: 'feat',
      scope: 'api',
      breaking: true,
      description: 'drop v1 routes',
    });
  });

  it.each([
    'Merge branch "develop" into main',
    'Update README',
    'feat missing colon',
    'feat:',
    '',
  ])('returns null for %j', (subject) => {
    expect(parseConventionalCommit(subject)).toBeNull();
  });
});

describe('isReleaseCommit', () => {
  it('recognises release commits in any case', () => {
    expect(isReleaseCommit('chore(release): v1.2.0')).toBe(true);
    expect(isReleaseCommit('Chore(Release): v2.0.0')).toBe(true);
    expect(isReleaseCommit('feat: release notes page')).toBe(false);
  });
});

describe('isBreakingCommit', () => {
  it('detects the ! marker and BREAKING CHANGE footers', () => {
    expect(isBreakingCommit({ subject: 'feat!: new checkout' })).toBe(true);
    expect(isBreakingCommit({ subject: 'refactor(api): tidy', body: 'BREAKING CHANGE: order ids are now strings' })).toBe(
      true,
    );
    expect(isBreakingCommit({ subject: 'chore: tidy', body: 'Details.\n\nBREAKING-CHANGE: old routes removed' })).toBe(
      true,
    );
    expect(isBreakingCommit({ subject: 'fix: small bug', body: 'No breaking changes here.' })).toBe(false);
    expect(isBreakingCommit({ subject: 'docs: mention breaking change', body: 'BREAKING CHANGE: not really' })).toBe(
      true,
    );
  });
});

describe('inferBumpFromCommits', () => {
  it('picks the highest bump across all commits since the last tag', () => {
    expect(inferBumpFromCommits([{ subject: 'fix: correct total' }, { subject: 'feat(demo): add demo mode' }])).toBe(
      'minor',
    );
    expect(
      inferBumpFromCommits([
        { subject: 'feat(demo): add demo mode' },
        { subject: 'fix: correct total' },
        { subject: 'chore: tidy scripts' },
      ]),
    ).toBe('minor');
    expect(inferBumpFromCommits([{ subject: 'fix: correct total' }, { subject: 'docs: update readme' }])).toBe('patch');
  });

  it('lets a breaking change win over features and fixes', () => {
    expect(
      inferBumpFromCommits([
        { subject: 'feat: new showroom' },
        { subject: 'refactor(core)!: replace listing ids' },
        { subject: 'fix: typo' },
      ]),
    ).toBe('major');
    expect(
      inferBumpFromCommits([
        { subject: 'feat: new showroom' },
        { subject: 'chore: cleanup', body: 'BREAKING CHANGE: data format changed' },
      ]),
    ).toBe('major');
  });

  it('treats non-conventional commits as patches', () => {
    expect(inferBumpFromCommits([{ subject: 'Update README' }])).toBe('patch');
    expect(inferBumpFromCommits([{ subject: 'chore: bump deps' }])).toBe('patch');
  });

  it('ignores merges, release commits and empty ranges', () => {
    expect(inferBumpFromCommits([])).toBeNull();
    expect(
      inferBumpFromCommits([
        { subject: "Merge branch 'develop' into main" },
        { subject: 'chore(release): v1.1.0' },
      ]),
    ).toBeNull();
    expect(
      inferBumpFromCommits([
        { subject: 'chore(release): v1.1.0' },
        { subject: "Merge branch 'develop' into main" },
        { subject: 'feat: auto releases' },
      ]),
    ).toBe('minor');
  });
});

describe('releaseMessageFromCommits', () => {
  it('turns conventional commits into tidy, deduplicated bullets', () => {
    const message = releaseMessageFromCommits([
      { subject: 'feat(demo): add browser-only demo mode' },
      { subject: 'fix: keep bag in sync' },
      { subject: 'fix: keep bag in sync' },
      { subject: "Merge branch 'develop' into main" },
      { subject: 'chore(release): v1.1.0' },
      { subject: 'Update README' },
    ]);
    expect(message).toBe(
      ['Add browser-only demo mode', 'Keep bag in sync', 'Update README'].join('\n'),
    );
  });

  it('flags breaking changes and returns an empty string when nothing qualifies', () => {
    expect(
      releaseMessageFromCommits([
        { subject: 'feat(api)!: remove legacy routes' },
        { subject: 'chore: migrate', body: 'BREAKING CHANGE: new schema' },
      ]),
    ).toBe('**Breaking:** Remove legacy routes\n**Breaking:** Migrate');
    expect(releaseMessageFromCommits([{ subject: 'chore(release): v1.2.0' }])).toBe('');
  });
});
