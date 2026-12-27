import { describe, expect, it } from 'vitest';
import {
  bumpVersion,
  compareVersions,
  insertChangelogEntry,
  localDateStamp,
  parseGitHubSlug,
  parseVersion,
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
