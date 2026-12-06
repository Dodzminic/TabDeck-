# First run on your laptop and tablet

A checklist for the first real test on the Windows laptop and the Honor Pad 10 Pro. Tick each line; anything that
doesn't match is worth reporting.

## Install

- [ ] **Laptop:** run `TabDeck-Setup-<version>.exe`. Windows SmartScreen may warn because the installer isn't
      code-signed yet: choose **More info → Run anyway**.
- [ ] Windows Firewall asks about TabDeck: allow it on **Private networks** (your home Wi-Fi). Without this the tablet
      can't reach the laptop over Wi-Fi.
- [ ] The TabDeck window opens and the tray icon appears. Closing the window keeps the tray icon.
- [ ] **Tablet:** open the website on the tablet, tap **Download for Android**, allow installs from the browser, install.

## Connect over Wi-Fi

- [ ] Both on the same Wi-Fi. Open TabDeck on the tablet: the pairing sheet appears within a few seconds.
- [ ] On the laptop, click **Show code**; type it on the tablet. The sheet closes and the pill shows **Wi-Fi · <PC name>**.
- [ ] If the pairing sheet never appears: tablet **Settings → Laptop → Connect by address**, type the address shown in
      the laptop window.
- [ ] Close and reopen the tablet app: it connects again without a code.

## Connect over USB (optional)

- [ ] On the tablet, turn on **Developer options → USB debugging** (MagicOS: Settings → About tablet → tap Build number
      7 times).
- [ ] In the laptop window, click **Set up USB** once (downloads Google's adb, about 7 MB).
- [ ] Plug in the cable and accept the "Allow USB debugging?" prompt on the tablet.
- [ ] Within a few seconds the laptop shows **Tablet plugged in** and the tablet pill shows **USB**.

## Check the data

- [ ] CPU, RAM, disk and network move every second. GPU shows for NVIDIA cards; temperatures may show "—" (Windows only
      reports them to some apps; that's expected for now).
- [ ] Play music in Spotify or a browser: the music widget shows it, and play/next work.
- [ ] Start Claude Code in a project: the Claude widget shows the project, **Working**, and tokens.
- [ ] Games: your Steam and Epic games appear; tapping one starts it.

## Deck keys

- [ ] On the tablet's Deck page, add a **Volume** key and a **Link** key: they work at once.
- [ ] Add an **App** key: the laptop window shows "1 to set up". Set the program there, press **Try it**, then tap the
      key on the tablet.

## Look and feel

- [ ] Leave the tablet alone for 30 seconds: StandBy appears. Long-press it to change the clock style.
- [ ] Rotate the tablet: the home grid switches between landscape and portrait.
- [ ] Settings → Battery: Pixel Arcade turns on below the battery threshold.
- [ ] If any wallpaper stutters, TabDeck lowers its quality by itself; you can also pick a lighter wallpaper.
