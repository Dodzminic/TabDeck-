# TabDeck — design

*Named TabDeck (tablet + Steam Deck vibes). A personal fork of [PhoneBox](https://github.com/ersinkoc/phonebox) (MIT).*

## Intent

A desk panel for my Mac that runs on my **Honor Pad 10 Pro** tablet. It has everything PhoneBox does:
PC stats, AI coding sessions, music, touch controls, automation, the layout editor. It also has to be better
in the ways I care about:

- **Liquid Glass look:** frosted, see-through, glossy cards, in the style of Apple's newest UI
- **Fits the tablet automatically:** the layout uses the whole screen in landscape or portrait, with no stretched phone layout
- **Easy widget editing:** add, move, resize and remove widgets
- **Safe:** I run code I (or Claude) have checked, not someone else's downloads
- **Easy to install:** an APK download page on Vercel, then plug in and go

## Goals

1. Every PhoneBox feature keeps working on the tablet against a Mac.
2. A Liquid Glass theme that looks good on every widget, with light and dark versions.
3. Layouts sized for the tablet by default, in landscape and portrait.
4. Widget editing that feels good, iPad home-screen style.
5. Builds come only from my own repo; nothing runs from upstream unless I choose to pull it in.
6. A Vercel page with a "Download for tablet" button and setup steps.

## Non-goals (for now)

- Publishing to the Play Store or AppGallery
- A fully rewritten tablet app (approach B). The fork keeps this possible later.
- Windows/Linux polish. Upstream still supports them, but I only test on the Mac.
- iOS. Upstream has an experimental iOS app; I'm ignoring it.

## Anti-goals (failure even if it "works")

- Something on my network or the internet can control my Mac.
- An update silently installs code from the original author.
- The glass is just a blurry grey box, or it's so heavy the tablet stutters.
- Using Apple's actual assets (SF Pro font, SF Symbols, wallpapers). We copy the **style**, not Apple's files.

## Constraints

- **Host:** macOS. The agent is .NET 10 and already supports macOS. The tablet needs `adb` (Homebrew `android-platform-tools`) for USB.
- **Tablet:** Honor Pad 10 Pro, Android-based (MagicOS). The display is a WebView, so glass effects rely on CSS
  `backdrop-filter`, which is GPU-heavy on a mid-range tablet.
- **License:** MIT. Keep upstream's LICENSE and copyright notice and credit PhoneBox in the README.
- **Vercel** hosts only static pages. It cannot see the Mac's data; that always comes from the agent over USB/Wi-Fi.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A ✅ picked** | **Fork PhoneBox; reskin, re-fit for tablet, trim, harden** | All features on day one; effort goes into what makes it better. The base code (C#, Kotlin, JS) is upstream's. |
| B | Keep upstream's PC agent, write a brand-new tablet app | Fully custom look, but 151 widgets have to be rebuilt one by one |
| C | Everything from scratch | Fully mine, but months before reaching parity; "all features" is unrealistic |

**Why A:** the user wants all the features plus a better experience. A delivers the features right away and
spends the effort on the look, the fit, editing and safety. B is still possible later.

## What already exists upstream (so we build on it, not around it)

- **Display** = HTML/JS widgets in `android/app/src/main/assets/www`, shown in a full-screen WebView.
- **Themes** = CSS files that restyle everything (`theme-instrument.css`, `theme-terminal.css`, loaded from `index.html`).
- **Grid** = `grid.js`, a 12×6 grid. There is already an opt-in "More rows on a tablet" setting that adds rows on wide/short
  screens. Widgets scale to their cell via container-query units (`cq-units.js`).
- **Editor** = a browser page served by the agent at `http://127.0.0.1:8765` (Pages, templates, drag/resize, live preview).
  Each paired device can have its own layout.
- **Self-update** = `UpdateService.cs` checks `Updates.Repo` (default `"ersinkoc/phonebox"` in `Config.cs`) for releases.
- **Networking** = the agent listens on loopback only by default. Wi-Fi/LAN (`IPAddress.Any`, HTTPS + pairing) is opt-in.
- **Android app id** = `net.oxog.phonebox.deskpanel`.

## The design, phase by phase

### Phase 0 — Fork & make it ours
- Fork into the user's GitHub. Rename the display name, icon and app id (e.g. `io.github.dodzminic.tabdeck`) so it can't collide
  with or be "updated" by upstream's APK.
- Point `Updates.Repo` default to the fork, so self-update only ever pulls our releases.
- README: what this is, credit to PhoneBox, Mac + tablet setup.

### Phase 1 — Security check & trim
- Read through the agent for anything that sends data out, listens on the network, runs commands or reads files.
  Write up the results in `docs/SECURITY-REVIEW.md` in plain language.
- **Feature trimming happens by config, not deletion**, so merging upstream fixes stays easy: Wi-Fi/LAN off, and
  integrations the user doesn't use stay off until switched on. Code that upstream ships and we never want (if any turns up
  in the review) is removed outright.
- Note where upstream is risky by design (keypress/macro/app-launch/permission approval) and keep LAN off by default.

### Phase 2 — Build pipeline
- GitHub Actions on the fork builds the **APK** and the **macOS agent** (arm64 + x64) on each release tag.
- A **signing key** for the APK, stored as a GitHub secret, so new versions install over old ones without uninstalling.
- Releases go to the fork's GitHub Releases. Turn off upstream workflows we don't need (winget, scoop, Windows signing).

### Phase 3 — Fit the tablet automatically
- Turn upstream's "More rows on a tablet" **on by default** for tablet-sized screens.
- Add more **columns** on big screens too, so tablet pages get a denser grid (e.g. 16×10 in landscape), not bigger copies of phone cells.
  Exact counts are tuned on the real device.
- Landscape and portrait each get their own layout. Rotating switches between them.
- Templates get tablet versions so the first launch already looks right.

### Phase 4 — Liquid Glass theme
- A new `theme-glass.css` alongside the existing themes, selectable in Settings, and the **default** in our fork.
- Look: translucent cards with background blur + saturation, a thin bright edge highlight (specular rim), soft depth
  shadow, large continuous rounded corners, vivid wallpaper behind everything (glass needs something to refract).
  Light and dark modes; accent colour picker.
- Our own wallpapers and an open font (e.g. Inter); no Apple assets.
- **Performance guard:** an automatic "lighter glass" mode (less blur, fewer layers) if the frame rate drops, plus a manual
  toggle. Respect reduce-motion.
- Restyle the browser editor to match, so it doesn't look like a different app.

### Phase 5 — Better widget editing
- Keep and polish the existing browser editor on the Mac (drag, resize, templates, live preview).
- Add an **on-tablet edit mode**: long-press → widgets wiggle, drag to move, corner handle to resize, "−" to remove,
  "+" opens a glass widget picker. Changes save to the agent like the browser editor does.

### Phase 6 — Vercel download page
- A small static site: hero shot, **Download for tablet** button linking to the latest APK on the fork's GitHub Releases,
  plus Mac agent downloads, setup steps (USB debugging, `brew install android-platform-tools`, Wi-Fi pairing) and a
  safety note. No data from the Mac goes through it.

### Phase 7 — Mac + tablet setup & real-device test
- Install `android-platform-tools`, run the agent, enable USB debugging on the Honor, install, check every page.
- Tune grid sizes and glass strength on the actual tablet.

## Order and first milestone

Phases go in order 0 → 7. **First milestone:** our own APK + Mac agent built from the fork, running on the tablet over
USB, with the glass theme on. Everything after that is improving.

## Left to the builder

- Exact grid column/row counts, blur values, colours (tuned on device)
- How the on-tablet editor talks to the agent (reuse the existing settings/layout API)
- How upstream changes get merged in later (manual, reviewed)
- App name, icon, package id: placeholders until the user picks
