# TabDeck

Your laptop, live on your tablet. TabDeck turns an Android tablet into a Liquid Glass desk display for a Windows
laptop: live stats, Claude Code activity, now playing, a games shelf and Stream Deck–style keys, over USB or Wi-Fi.

| Part | Where |
|---|---|
| Tablet app (Android APK, React + Capacitor) | `apps/tablet` |
| Laptop app (Windows tray, Tauri + Rust) | `apps/desktop` |
| Website + live demo (Next.js on Vercel) | `apps/web` |
| Shared packages | `packages/protocol`, `packages/ui`, `packages/wallpapers` |

## Develop

```bash
pnpm install
pnpm dev:tablet      # tablet app with demo data at http://localhost:5173
pnpm test            # all TypeScript tests
cargo test --manifest-path apps/desktop/core/Cargo.toml
```

Design and plan: `docs/superpowers/specs/2026-12-05-tabdeck-v2-design.md`, `docs/superpowers/plans/2026-12-05-tabdeck-v2.md`.

MIT © Dodzminic
