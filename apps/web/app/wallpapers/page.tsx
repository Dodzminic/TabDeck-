import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Wallpapers', description: 'TabDeck’s eight original wallpapers as 4K and phone stills.' };

const WALLS = [
  ['prism', 'Prism'], ['chrome', 'Chrome'], ['glass-pills', 'Glass Pills'], ['eclipse', 'Eclipse'],
  ['eclipse-mono', 'Mono Eclipse'], ['contour', 'Contour'], ['tubes', 'Tubes'], ['aurora', 'Aurora'],
] as const;

export default function Wallpapers() {
  return (
    <section className="section page-top">
      <h1 className="page-title">Wallpapers</h1>
      <p className="lede narrow">They move in the app. Here are stills for your desktop and phone, free to use.</p>
      <div className="wall-grid">
        {WALLS.map(([id, name]) => (
          <figure key={id} className="wall glass">
            <img src={`/wallpapers/${id}-thumb.webp`} alt={`${name} wallpaper`} loading="lazy" />
            <figcaption>
              <b>{name}</b>
              <span className="wall-links">
                <a href={`/wallpapers/${id}-3840x2160.jpg`} download>4K desktop</a>
                <a href={`/wallpapers/${id}-2160x3840.jpg`} download>Phone</a>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
