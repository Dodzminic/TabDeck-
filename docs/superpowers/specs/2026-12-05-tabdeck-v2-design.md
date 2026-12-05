# TabDeck v2 — design

*Your own system, built from scratch. Mockups: https://claude.ai/artifact/BDXM4aoHPPYEuc6dmpCGr2*

## Intent

A Honor Pad 10 Pro tablet becomes a live desk display for a **Windows laptop**. It shows stats, Claude Code
activity, music, games and Stream Deck–style keys, and it should look like Apple's newest Liquid Glass UI pushed as far
as it goes: animated live wallpapers, glass widgets with smooth transitions, an iPhone-style StandBy clock, and
long-press editing of everything. It installs from a Vercel website (Windows `.exe` for the laptop, Android `.apk`
for the tablet), and one tap in the tablet app connects to the laptop over USB or Wi-Fi.

Why rebuild instead of forking PhoneBox: its design felt old and basic. TabDeck v2 is design-first, and every screen
is built for a tablet.

## Goals

1. **Liquid Glass UI**:
   - Frosted, refractive glass cards with specular edges over moving wallpapers.
   - Spring transitions on every widget, page and sheet.
   - Light and dark glass.
2. **Live wallpapers**: 7 original WebGL wallpapers in the style of the user's references, rendered live at the
   tablet's full resolution:
   - **Prism**: iridescent liquid blob
   - **Chrome**: rose-gold liquid metal
   - **Glass Pills**: dark glass capsules
   - **Eclipse**: two orbs with glowing rims, colour or mono
   - **Contour**: glowing line curves
   - **Tubes**: soft black ribbons
   - **Aurora**: colour blobs

   You can also use your own photos and videos. The website offers 4K (3840×2160) and phone-size stills of each.
3. **StandBy clock**:
   - Starts after 15 s / **30 s (default)** / 1 min / 5 min of no touches.
   - Shows a dimmed live wallpaper (or a photo, or black) with a big clock.
   - Clock styles: Bold, Classic, Rounded, Stacked, Pixel, Analog, Flip.
   - Up to 4 mini widgets: Claude, now playing, laptop stats, tablet battery.
   - Tap to wake. Red-tinted night mode. Burn-in protection: the clock shifts a few pixels every minute.
4. **Long-press editing, Apple style**:
   - **Home**: widgets wiggle. Drag to move, pick a size (S / M / L / XL), remove with "−", add with "+" from a
     glass widget gallery. Pages swipe sideways.
   - **StandBy**: long-press opens the customize screen. Pick clock style, thickness, colour, wallpaper, dim level,
     widget slots and idle time.
5. **Widgets**:
   - Clock & weather
   - Laptop stats: CPU, GPU, RAM, temperatures, network, disk, fans
   - Claude Code: current session, what it's working on, tokens, 5-hour block and reset time
   - Now playing, with controls
   - Deck keys
   - Games shelf
   - Calendar/date, timer, battery
6. **Deck (Stream Deck style)**:
   - Pages of 5×3 keys.
   - Actions: open app or URL, keyboard shortcut, media & volume, mute mic, lock PC, run script, launch game,
     open a Claude project.
   - Keys are edited on the tablet.
7. **Games**: Steam and Epic libraries are found automatically, with cover art. Add your own `.exe` shortcuts. Tap a
   cover to launch the game on the laptop.
8. **Themes in Settings**: Liquid Glass Dark, Liquid Glass Light, Live wallpaper themes, and **Pixel Arcade**, an
   8-bit power-saving theme. Accent colour, blur strength, motion level.
9. **Power saving**:
   - The Pixel Arcade theme switches on automatically below a battery level you choose.
   - In that mode: no blur, 10 fps wallpaper, mostly-black screen.
   - Dim at night.
10. **Auto-fit**: the grid adapts to any screen size and orientation:
    - 12 columns on a landscape tablet
    - 8 columns in portrait
    - 6 columns on phones
11. **One-tap connect**: the tablet tries USB first, then the last laptop it used, then searches Wi-Fi (mDNS). It
    reconnects by itself.
12. **Website on Vercel**:
    - Download buttons for Windows and Android that always point to the latest release
    - Features, setup steps, a wallpapers gallery with 4K downloads
    - A **live demo** of the tablet app with demo data

## Non-goals (v1)

- macOS or Linux laptop app. The code keeps that possible; Windows comes first.
- Play Store / Microsoft Store listings.
- Cloud accounts or syncing. Everything stays on the home network.
- Using Apple's own wallpapers, SF fonts or SF Symbols. Those are Apple's property; we make originals in the style.

## Anti-goals

- **Anything on the network can control the laptop.**
  - Keys only run actions saved on the laptop: the tablet sends a key id, never a command.
  - Pairing uses a code shown on the laptop.
- **It lags.**
  - Target 60 fps UI on the tablet, wallpaper 30 fps by default.
  - Everything pauses when off-screen. The laptop app uses under 2% CPU at idle.
- **Generic "AI-made" look**: stock gradients, emoji icons, default fonts.
- **Fake numbers.** A stat we can't read shows "—", never a made-up value.

## Constraints

- **Tablet**: Honor Pad 10 Pro on Android/MagicOS, 2560×1600 screen. Needs WebView 110+ for WebGL2 and
  `backdrop-filter`.
- **Laptop**: Windows 10/11 x64.
- **USB** needs Android USB debugging turned on once (an Android rule). Wi-Fi needs no setup beyond pairing.
- **Hosting and builds**:
  - Vercel hosts only the website and the demo.
  - Builds run on GitHub Actions (Windows runner for the `.exe`, Ubuntu for the `.apk`).
- **Unsigned builds**:
  - The Windows build shows a SmartScreen warning until we have a code-signing certificate.
  - The APK is signed with our own key.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A ✅** | **Web UI everywhere**: React tablet app wrapped as an APK with Capacitor; Tauri (Rust) Windows tray app; Next.js site on Vercel | Glass, shaders and animations are easiest in web tech; one UI codebase also powers the live demo. A bit heavier than native. |
| B | Our UI on top of PhoneBox's agent | Real data sooner, but we'd keep its engine and settings model, the part the user found old |
| C | Native Kotlin + Windows C# | Best raw performance; glass, shaders and the demo are much harder, slower to build |

Picked: A (recommended; confirmed when the user gives the go signal).

## Architecture

```
tabdeck/ (pnpm monorepo)
  packages/protocol    TypeScript types + JSON schemas for every message (Rust mirrors them with serde)
  packages/ui          Liquid Glass design system: Glass, Sheet, Button, Toggle, Slider, Icon set, motion presets
  packages/wallpapers  WebGL2 shader wallpapers + renderer (resolution, fps cap, pause, static fallback)
  apps/tablet          React + Vite app: Home, Deck, Games, Stats, Settings, StandBy, editors. Capacitor → APK
  apps/desktop         Tauri v2 tray app (Rust): collectors, actions, WebSocket server, pairing, USB helper
  apps/web             Next.js site for Vercel: download, features, setup, wallpapers, /demo (tablet app + mock data)
```

**Data flow**
1. The desktop app runs a WebSocket server on port **47800**, on LAN and loopback.
2. The tablet connects with a pairing token.
3. The desktop pushes messages:
   - `stats` every 1 s
   - `claude` when something changes (polled every 2 s)
   - `media` when something changes
   - `games` on request
4. The tablet sends `action.run {keyId}`, `layout.save`, `games.launch {id}` and `media.control`.
5. The demo and the tests use a **mock transport** that sends the same messages.

**Connecting** (`connect()` on the tablet, in this order):
1. `ws://127.0.0.1:47800`. This works over USB, because the desktop runs `adb reverse` whenever it sees the tablet.
2. The last host that worked.
3. mDNS service `_tabdeck._tcp`.
4. A UDP broadcast on port 47801 as a fallback.

On first pairing, the laptop shows a 6-digit code that you type on the tablet once. After that a token is stored on
both sides.

**Where the laptop's data comes from** (Windows):

| Data | Source |
|---|---|
| CPU, RAM, network, disk | Rust `sysinfo` |
| NVIDIA GPU | NVML |
| Temperatures and fans | Bundled LibreHardwareMonitor sidecar (MPL-2.0); shows "—" if it's unavailable |
| Now playing | Windows media controls (GSMTC) via the `windows` crate; includes artwork and play/pause/next |
| Volume and mic mute | Core Audio |
| Claude Code | Reads `%USERPROFILE%\.claude\projects\**\*.jsonl`: newest session, its project, last prompt, model, token use, "working" if written in the last 30 s, current 5-hour block and its reset time |
| Steam games | `libraryfolders.vdf` + `appmanifest_*.acf`, with art from Steam's CDN; launched with `steam://rungameid/<id>` |
| Epic games | Launcher manifests in `%ProgramData%\Epic\EpicGamesLauncher\Data\Manifests` |

## Design system (Liquid Glass)

**Glass**
- `backdrop-filter: blur(var(--blur)) saturate(180%)`
- 10–14% white tint
- 1 px bright top edge plus a soft inner rim
- A specular highlight that follows the tablet's tilt (DeviceOrientation), toned down when reduce-motion is on

**Shape and type**
- Corners: 28 px cards, 22 px keys, pill tab bar
- Typography: **Inter** (open font), with a tight display weight for clocks. **Press Start 2P** for Pixel Arcade.

**Motion and icons**
- Motion: springs (stiffness 380, damping 30). Widgets scale 0.96 on press. Sheets slide with a rubber band.
  Pages use a parallax swipe.
- Icons: our own 2 px stroke icon set (SVG), never emoji.

## What's decided vs left to the builder

**Decided:**
- Stack (A)
- Port 47800 and the connect order
- Key ids only over the wire
- Default idle time 30 s
- The clock styles and wallpaper list above
- Inter font
- Monorepo layout
- Website pages

**Left to the builder:**
- Exact shader maths and colours
- The widget gallery's order
- Spring constants after testing on the device

## Open (needs the user)

- **Vercel account**: the user imports the repo in Vercel once.
- **Android signing key**: made once and kept safe.
- **Laptop and tablet**: needed for the real-device check.
