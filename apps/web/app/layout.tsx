import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import './globals.css';
import { Backdrop, Footer, Nav } from './Chrome';

export const metadata: Metadata = {
  title: { default: 'TabDeck — your laptop, live on your tablet', template: '%s · TabDeck' },
  description: 'Stats, Claude Code, music, games and Stream Deck–style keys on your Android tablet, in a Liquid Glass design. Free for Windows and Android.',
  icons: { icon: '/icon.svg' },
};
export const viewport: Viewport = { themeColor: '#070b1d', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Backdrop />
        <Nav />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
