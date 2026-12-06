import { describe, expect, it } from 'vitest';
import { pickDownloads, RELEASES_PAGE } from '../lib/releases';

const asset = (name: string) => ({ name, browser_download_url: `https://github.com/Dodzminic/TabDeck-/releases/download/v2.1.0/${name}` });

describe('pickDownloads', () => {
  it('picksExeAndApkFromLatestRelease', () => {
    const d = pickDownloads({
      tag_name: 'v2.1.0',
      html_url: 'https://github.com/Dodzminic/TabDeck-/releases/tag/v2.1.0',
      assets: [asset('SHA256SUMS.txt'), asset('TabDeck-Setup-2.1.0.exe'), asset('TabDeck-2.1.0.apk')],
    });
    expect(d.version).toBe('2.1.0');
    expect(d.windows).toBe(asset('TabDeck-Setup-2.1.0.exe').browser_download_url);
    expect(d.android).toBe(asset('TabDeck-2.1.0.apk').browser_download_url);
    expect(d.notes).toBe('https://github.com/Dodzminic/TabDeck-/releases/tag/v2.1.0');
  });

  it('fallsBackToReleasesPageWhenMissing', () => {
    expect(pickDownloads(null)).toEqual({ version: null, windows: RELEASES_PAGE, android: RELEASES_PAGE, notes: RELEASES_PAGE });
    const onlyApk = pickDownloads({ tag_name: 'v2.0.0', html_url: 'x', assets: [asset('TabDeck-2.0.0.apk')] });
    expect(onlyApk.windows).toBe(RELEASES_PAGE);
    expect(onlyApk.android).toContain('.apk');
  });

  it('ignores assets from other hosts', () => {
    const d = pickDownloads({ tag_name: 'v2.0.0', html_url: 'x', assets: [{ name: 'TabDeck.exe', browser_download_url: 'https://evil.example/TabDeck.exe' }] });
    expect(d.windows).toBe(RELEASES_PAGE);
  });
});
