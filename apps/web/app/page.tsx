import Link from 'next/link';
import { latestDownloads } from '../lib/releases';
import { Icon, type IconName } from './icons';
import { LiveTablet } from './LiveTablet';

export const revalidate = 600;

const FEATURES: { title: string; text: string; icon: IconName; bg: string }[] = [
  { title: 'Live laptop stats', text: 'CPU, GPU, memory, temperatures, network and disk, updated every second.', icon: 'pulse', bg: 'linear-gradient(145deg,#60a5fa,#2563eb)' },
  { title: 'Claude Code at a glance', text: 'See what Claude is working on, today’s tokens, and when your 5-hour window resets.', icon: 'spark', bg: 'linear-gradient(145deg,#f0a07e,#c2603d)' },
  { title: 'Stream Deck–style keys', text: 'Open apps, press shortcuts, control music and volume, mute your mic — one tap each.', icon: 'grid', bg: 'linear-gradient(145deg,#2dd4bf,#0f9488)' },
  { title: 'One-tap games', text: 'Your Steam and Epic games on a shelf. Tap a cover and it starts on your laptop.', icon: 'play', bg: 'linear-gradient(145deg,#a78bfa,#7c3aed)' },
  { title: 'Themes that move', text: 'Liquid Glass, eight live wallpapers, StandBy clocks, and a Pixel Arcade mode that saves battery.', icon: 'palette', bg: 'linear-gradient(145deg,#f472b6,#db2777)' },
  { title: 'Edit everything', text: 'Long-press to move, resize or remove widgets, and to restyle the StandBy clock.', icon: 'edit', bg: 'linear-gradient(145deg,#fbbf24,#d97706)' },
];

const STEPS = [
  { title: 'Install on your laptop', text: 'Run the Windows installer. TabDeck waits quietly in the system tray.', icon: 'laptop' as const },
  { title: 'Install on your tablet', text: 'Open this page on the tablet, tap Download for Android, then allow the install.', icon: 'tablet' as const },
  { title: 'Tap Connect', text: 'Plug in with USB or stay on the same Wi-Fi. Type the 6-digit code from the laptop once — that’s it.', icon: 'wifi' as const },
];

export default async function Home() {
  const d = await latestDownloads();
  const v = d.version ? `v${d.version}` : 'latest';
  return (
    <>
      <section className="hero" id="download">
        <div className="hero-text">
          <h1>Your laptop, live on your tablet.</h1>
          <p className="lede">Stats, Claude Code, music, games and Stream Deck–style keys, in a Liquid Glass design. Plug in with USB or connect over Wi-Fi with one tap.</p>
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
        </div>
        <div className="hero-device">
          <LiveTablet priority />
          <Link href="/demo" className="try">Try the live demo full size <Icon name="arrow" size={16} /></Link>
        </div>
      </section>

      <section className="section" id="features">
        <h2>Everything at a glance</h2>
        <div className="features">
          {FEATURES.map((f) => (
            <article key={f.title} className="feature glass">
              <span className="f-icon" style={{ background: f.bg }}><Icon name={f.icon} /></span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section walls">
        <div className="walls-head">
          <h2>Eight live wallpapers</h2>
          <Link href="/wallpapers" className="try">Download them in 4K <Icon name="arrow" size={16} /></Link>
        </div>
        <div className="wall-strip">
          {['prism', 'chrome', 'glass-pills', 'eclipse', 'eclipse-mono', 'contour', 'tubes', 'aurora'].map((id) => (
            <Link key={id} href="/wallpapers" className="wall-thumb" aria-label={`Wallpaper ${id}`}>
              <img src={`/wallpapers/${id}-thumb.webp`} alt="" loading="lazy" />
            </Link>
          ))}
        </div>
      </section>

      <section className="section" id="setup">
        <h2>Set up in three steps</h2>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="step glass">
              <span className="step-n">{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
        <div className="safety glass">
          <span className="f-icon" style={{ background: 'linear-gradient(145deg,#34d399,#059669)' }}><Icon name="lock" /></span>
          <div>
            <h3>Your laptop stays yours</h3>
            <p>The tablet can only press keys you set up on the laptop — it can’t run anything else. A tablet must pair once with a code shown on your laptop, and everything stays on your home network.</p>
          </div>
        </div>
      </section>
    </>
  );
}
