'use client';
import { useEffect, useRef, useState } from 'react';

/** The real tablet app with demo data, shown at tablet size and scaled to fit its frame. */
export function LiveTablet({ interactive = true, priority = false }: { interactive?: boolean; priority?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / 1280));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="device" aria-label="TabDeck running with demo data">
      <div className="device-screen" ref={box}>
        {scale > 0 && (
          <iframe
            title="TabDeck live demo"
            src="/demo-app/index.html?demo"
            loading={priority ? 'eager' : 'lazy'}
            style={{ transform: `scale(${scale})`, pointerEvents: interactive ? 'auto' : 'none' }}
          />
        )}
      </div>
    </div>
  );
}
