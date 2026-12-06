import Link from 'next/link';
import { REPO } from '../lib/releases';

export function Nav() {
  return (
    <header className="nav-wrap">
      <nav className="nav glass" aria-label="Main">
        <Link href="/" className="brand"><img src="/icon.svg" alt="" width={28} height={28} />TabDeck</Link>
        <div className="nav-links">
          <Link href="/#features">Features</Link>
          <Link href="/#setup">Setup</Link>
          <Link href="/wallpapers">Wallpapers</Link>
          <Link href="/demo">Live demo</Link>
          <a href={`https://github.com/${REPO}`}>GitHub</a>
        </div>
        <Link href="/#download" className="nav-cta">Download</Link>
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <span>TabDeck · made by Dodzminic · MIT licence</span>
      <span>Your stats stay on your own network. No account needed.</span>
    </footer>
  );
}

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <span className="blob b1" />
      <span className="blob b2" />
      <span className="blob b3" />
    </div>
  );
}
