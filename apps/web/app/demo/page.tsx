import type { Metadata } from 'next';
import { LiveTablet } from '../LiveTablet';

export const metadata: Metadata = { title: 'Live demo', description: 'Try the TabDeck tablet app with demo data in your browser.' };

export default function Demo() {
  return (
    <section className="demo">
      <div className="demo-head">
        <h1>Live demo</h1>
        <p>This is the real tablet app running on demo data. Swipe between pages, long-press a widget to edit, or wait 30 seconds for StandBy.</p>
      </div>
      <LiveTablet priority />
    </section>
  );
}
