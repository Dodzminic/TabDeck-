'use client';
import { useEffect, useState } from 'react';
import { latestDownloads, type Downloads as D } from '../lib/releases';
import { Icon } from './icons';

/** Download buttons. Start with the links from build time, then pick up any newer release. */
export function Downloads({ initial }: { initial: D }) {
  const [d, setD] = useState(initial);
  useEffect(() => { latestDownloads().then((n) => { if (n.version) setD(n); }); }, []);
  const v = d.version ? `v${d.version}` : 'latest';
  return (
    <>
      <div className="downloads">
        <a className="dl glass dl-primary" href={d.windows}>
          <span className="dl-icon"><Icon name="laptop" /></span>
          <span><b>Download for Windows</b><small>For your laptop · {v} · .exe</small></span>
        </a>
        <a className="dl glass" href={d.android}>
          <span className="dl-icon"><Icon name="tablet" /></span>
          <span><b>Download for Android</b><small>For your tablet · {v} · .apk</small></span>
        </a>
      </div>
      <p className="fine">Free · Windows 10 and 11 · Android 8+ tablets · <a href={d.notes}>What’s new</a></p>
    </>
  );
}
