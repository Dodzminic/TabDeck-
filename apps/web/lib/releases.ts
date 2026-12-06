/** Download links for the latest GitHub release: read at build time, then refreshed in the visitor's browser. */
export const REPO = 'Dodzminic/TabDeck-';
export const RELEASES_PAGE = `https://github.com/${REPO}/releases/latest`;

type Asset = { name: string; browser_download_url: string };
export type Release = { tag_name: string; html_url: string; assets: Asset[] };
export type Downloads = { version: string | null; windows: string; android: string; notes: string };

const fromGitHub = (a: Asset) => a.browser_download_url.startsWith(`https://github.com/${REPO}/releases/download/`);

export function pickDownloads(r: Release | null): Downloads {
  if (!r) return { version: null, windows: RELEASES_PAGE, android: RELEASES_PAGE, notes: RELEASES_PAGE };
  const find = (ext: string) => r.assets.find((a) => a.name.toLowerCase().endsWith(ext) && fromGitHub(a))?.browser_download_url;
  return {
    version: r.tag_name.replace(/^v/, ''),
    windows: find('.exe') ?? RELEASES_PAGE,
    android: find('.apk') ?? RELEASES_PAGE,
    notes: r.html_url || RELEASES_PAGE,
  };
}

export async function latestDownloads(): Promise<Downloads> {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'force-cache',
    });
    return pickDownloads(res.ok ? ((await res.json()) as Release) : null);
  } catch {
    return pickDownloads(null);
  }
}
