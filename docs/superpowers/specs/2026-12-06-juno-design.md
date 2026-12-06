# Juno — voice assistant for the TabDeck tablet

Status: draft for approval · 2026-12-06

## Why

The owner wants a voice assistant on their Android tablet (Honor Pad) for use at home: mostly at the desk next to
the laptop and in bed. It should feel like a calm, minimal, beautiful companion rather than a dashboard, with its
own character — the owner's mascot, "Juno" — that is alive on screen: idling, reacting and showing emotions, with
smooth motion and sound. It controls music, the laptop (through TabDeck) and gives everyday help.

## Goals

- Say **"Hey Juno"** while the Juno screen is open; Juno wakes, listens, acts, answers out loud and on screen.
- Control music on the tablet in **any player** (Spotify, YouTube Music, …): play, pause, next, previous, volume,
  "what's playing".
- Control the **laptop** through the existing TabDeck connection: laptop media, and any saved deck key by name
  ("Hey Juno, open Spotify" runs the deck key labelled Spotify), plus laptop stats ("how hot is my laptop?").
- **Everyday help:** time and date, weather, timers, alarms, reminders, quick questions and small talk.
- Works **without the laptop**; laptop commands say the laptop isn't connected.
- Basics work **without internet**: wake word, play/pause/next/previous/volume, timers, time.
- A **night mode** for the bedside: dim, warm, quiet.
- The mascot is the interface: idle animation, emotions, and sound effects, all smooth.

## Non-goals

- Smart-home control (the owner has no smart devices).
- Listening when the Juno screen isn't open, or in the background. No always-on service.
- Starting a specific Spotify song/playlist by API (Spotify's control API needs Premium). "Play X on Spotify"
  opens Spotify's search for X; Juno says so honestly.
- Accounts, cloud sync, or a server of our own.

## Anti-goals (it fails even if it "works")

- It listens or records without a visible sign. The mic state must always be obvious and one tap to mute.
- It runs anything on the laptop that wasn't saved there. The tablet still only sends key ids; Juno can only pick
  from deck keys that exist. The AI never gets a "run this command" tool.
- The API key ends up in the repo, the APK, logs or the chat. It lives only on the tablet.
- It feels like a chatbot window. Juno is a character on a calm screen, not a message list.
- Fake answers: if Juno doesn't know or can't reach something, it says so (sad face), never invents data.
- Janky motion. Animations run at 60 fps on the Honor tablet or they get simplified.

## Constraints

- Lives in the **TabDeck tablet app** (approach A below), with its **own launcher icon "Juno"** that opens straight
  into the Juno screen. Same Capacitor app, same signing key, same laptop pairing.
- Juno's screen has **its own design**: no TabDeck tab bar, top bar or widgets.
- Original art only: the owner's mascot and emotion sheet; our own sounds; no Apple/Amazon names, fonts or sounds.
  "Alexa", "Siri" and similar names are never used.
- Language: English first (the owner writes in English/Taglish; Tagalog understanding comes free from Gemini, but
  the wake phrase is English).
- Google **Gemini API free tier** with the owner's own key. Free-tier requests may be used by Google to improve its
  products; Settings says this plainly.

## Approaches considered

- **A. Inside TabDeck, own launcher icon (chosen).** Reuses the laptop connection, pairing, settings storage, signing
  and the native plugin setup; one install. Juno still looks like its own app. Risk: a TabDeck bug can affect Juno —
  acceptable, they ship and get tested together.
- B. Separate app. Needs its own laptop pairing; two apps would fight over the mic and the connection.
- C. Native Kotlin app. Best audio handling, but none of TabDeck's design or connection code is reused.

## How it works

### Voice pipeline

1. **Wake word (on the tablet, offline):** a small offline speech model restricted to the phrase "hey juno" (Vosk
   with a grammar), running in a native Android plugin while the Juno screen is visible. Sensitivity setting.
   The model (~40 MB) is downloaded once on first use and kept on the tablet, so the APK stays small.
   *Builder's call:* if accuracy or battery is poor on the device, swap the engine (e.g. Picovoice Porcupine with a
   custom "Hey Juno" model, which needs a free Picovoice account) behind the same plugin interface.
2. **Command (speech to text):** Android's built-in speech recognizer, started right after the wake word, with the
   partial transcript shown live under Juno. Ends on silence; tap Juno to talk without the wake word.
3. **Understanding:**
   - First a **local parser** for the basics (play/pause/next/previous/volume/mute, timers, time) — instant,
     offline, and saves free-tier quota.
   - Everything else goes to **Gemini** (a current Flash model) with **function calling**. Tools:
     `media_control`, `media_now_playing`, `set_volume`, `laptop_media`, `run_deck_key(name)` (matches existing
     deck keys only), `laptop_stats`, `set_timer`, `set_alarm`, `add_reminder`, `get_weather`, `get_time`,
     `open_spotify_search(query)`, `set_emotion(emotion)`. Short spoken answers (one or two sentences).
4. **Answer:** Android text-to-speech (the device's voice, chosen in Settings) plus the text on screen; Juno "talks"
   with a gentle bob while speaking.

### Device features (native plugin "Juno" on Android)

- Wake-word start/stop and events; speech recognition; text-to-speech.
- **Media control of any player:** `MediaSessionManager` through a notification-listener service. Needs the owner to
  grant "notification access" once; Juno explains why on first use.
- Alarms via Android's alarm clock (so they ring even if Juno is closed); timers in the app with their own sound;
  reminders as local notifications.
- Weather from Open-Meteo (already used by TabDeck's weather widget, no key).
- Laptop via the existing TabDeck session: `media.control`, `action.run` by key id, live stats. No protocol change.

### Privacy and the key

- The Gemini key is entered in **Juno → Settings** on the tablet and stored there only (Android encrypted storage).
  It is never committed, bundled, logged or sent anywhere but Google's API. A "Test key" button checks it.
- Only the recognised text of a command goes to Gemini — never audio.
- Mic indicator always visible; one-tap mute; mic stops whenever the screen is off or another TabDeck page is open.

## The design

### Feel

Minimal and calm. One character on a soft, deep background, lots of space, one line of text. Information appears
only when asked, as a single glass card beside Juno that slides away after a few seconds.

### Screen (landscape, 1280×800)

```
┌──────────────────────────────────────────────────────────────┐
│ 9:41  ·  Sun 6 Dec  ·  28° partly cloudy          ● laptop  ⚙ │  ← quiet glance line
│                                                              │
│                                                              │
│                      ╭─────────────╮      ┌──────────────┐   │
│                      │   (mascot)  │      │ Timer 25:00  │   │  ← card only when needed
│                      │    ●   ●    │      │ ▁▁▁▁▁▁▁▁▁░░  │   │
│                      ╰─────────────╯      └──────────────┘   │
│                                                              │
│               "pause the music on my laptop"                 │  ← live transcript / answer
│                                                              │
│                         ◉ listening                          │  ← mic state, tap to mute
└──────────────────────────────────────────────────────────────┘
```

- Portrait works too: Juno centred, card below.
- The "Juno" launcher icon is the owner's mascot (black on white), as a second launcher entry of the same app.
- Day: deep ink background with a slow, soft colour drift; Juno white with a black outline (the owner's art).
- **Night mode** (scheduled, e.g. 22:00–07:00, or automatic in the dark): near-black, warm dim tint, Juno sleepy
  with "zz" when idle, quieter voice and sounds, no bright cards.
- Tapping Juno: talk without the wake word (and a little reaction). Long-press: settings.
- A small "back to TabDeck" control in the glance line.

### Juno, the character

Built from the owner's art: the body/hair silhouette is turned into a vector shape; eyes, mouths and the little
marks (!!, ?, sparkle, zz, hearts, anger mark) are drawn as separate vector parts so they can animate.

| State | Look (from the emotion sheet) | When |
|---|---|---|
| Idle | round eyes | default |
| Listening | eyes wide + "!!" + small hop | wake word heard |
| Thinking | eyes look up + "?" | waiting for Gemini |
| Happy | ^ ^ | action done |
| Wink | ; + sparkle | jokes, fun facts, "good job" |
| Love | heart eyes + hearts | "thank you", "I love you" |
| Sad | teary eyes | errors, no internet, can't help |
| Angry (playful) | angry eyes + anger mark | mic muted while you talk to it, being told off |
| Sleepy | closed eyes + zz | night idle, long idle |
| Surprised / whistle | small o mouth | idle variety, timer done |

Idle life: breathing (slight squash and stretch), hair sway, random blinks every 3–6 s, eyes drifting to look
around, and now and then a small idle emotion (wink, whistle). Transitions are springy and short (150–400 ms);
everything respects "reduce motion".

### Sounds

Original, synthesised in the app (no third-party audio): wake chime (two soft rising notes), listening end
(soft pop), done (bright blip), error (two low notes), timer/alarm (gentle marimba loop), and tiny squeaks when
you tap Juno. A sound volume setting; quieter at night; all can be turned off.

## Settings (Juno)

Gemini key + test · wake-word sensitivity · voice (TTS) · sounds volume / off · night mode schedule · weather
place (shared with TabDeck) · notification access for music control · mic permission status.

## Testing

- Unit: the local command parser, Gemini tool routing (fake model responses), deck-key matching by name, emotion
  state machine, night-mode schedule.
- E2E (browser build with fake plugins): wake → listen → transcript → answer → card; laptop offline; no key; mic
  muted.
- On the device, with `docs/DEVICE-CHECKLIST.md` extended for Juno: wake word from the bed and from the desk,
  music control in Spotify and YouTube Music, alarms when the app is closed, 60 fps idle.

## Left to the builder

Exact Gemini model name at build time (latest free-tier Flash), plugin library choices for speech/TTS, sound
design details, card styles, and the wake-word engine swap if Vosk disappoints on the device.
