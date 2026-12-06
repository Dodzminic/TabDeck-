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
cargo test --manifest-path apps/desktop/Cargo.toml -p tabdeck-core
pnpm --filter @tabdeck/desktop tauri dev      # the Windows tray app
cargo run --manifest-path apps/desktop/Cargo.toml --bin tabdeck-host   # the laptop side without the tray
```

## Release

Push a tag such as `v2.0.0`. The Release workflow builds `TabDeck-<version>.apk` and `TabDeck-Setup-<version>.exe` and
publishes them with `SHA256SUMS.txt`; the website's download buttons pick them up within 10 minutes.

To sign the APK with your own key, add the repository secrets `TABDECK_KEYSTORE_BASE64`, `TABDECK_KEYSTORE_PASSWORD`
and `TABDECK_KEY_ALIAS`. Without them the APK is signed with a debug key (fine for your own tablet, but Android won't
let a differently signed build update it later).

## Website on Vercel

Import the repository in Vercel and set **Root Directory** to `apps/web`. `apps/web/vercel.json` holds the rest.

## Security

- A tablet pairs once with a 6-digit code shown on the laptop (2 minutes, 5 tries). The laptop keeps only a hash of
  each tablet's token.
- The tablet runs keys **by id only**. Apps, shortcuts and scripts are set on the laptop; scripts run without a shell.
- Everything stays on your network. Discovery uses mDNS and a UDP probe on port 47801; the app uses port 47800.

First time on a real tablet: see `docs/DEVICE-CHECKLIST.md`.

Design and plan: `docs/superpowers/specs/2026-12-05-tabdeck-v2-design.md`, `docs/superpowers/plans/2026-12-05-tabdeck-v2.md`.

MIT © Dodzminic
