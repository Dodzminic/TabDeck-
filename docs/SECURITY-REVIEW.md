# TabDeck security review

A read-through of the PhoneBox code that TabDeck is forked from (upstream commit `d3e803c`), done before running it.
It covers the Mac program ("agent") and the Android app.

## Verdict

**Nothing suspicious found.** There's no telemetry, analytics, crash reporting or hidden "phone home". Every outside connection
belongs to a feature you switch on yourself, and the AI-tool hooks are installed only when you click the button in settings.
Three places pointed at the original author's GitHub. Two are fixed in TabDeck and one is planned (see the bottom).

The real risk is **by design**: the agent can press keys, run commands, open apps and answer AI permission prompts. Anything
that can talk to it can do those things, so how it's reached is what matters.

## Who can talk to the agent

| Door | Open by default? | Protection |
|---|---|---|
| `127.0.0.1:8765` (settings page) | Yes, **this Mac only** | Loopback only; browser origin/`Sec-Fetch-Site` checks against web pages (`RequestGate.cs`) |
| USB tunnel to the tablet | Yes, loopback + adb | HTTPS with a pinned certificate and a key checked per request (`UsbLink.cs`) |
| Wi-Fi / Tailscale (`IPAddress.Any`) | **No** (`Lan.Enabled` is off) | Pairing code + check code, pinned TLS, per-device key |

**Rules:** never put a proxy or port-forward in front of port 8765, keep Wi-Fi off unless you need it, and only allow USB
debugging for your own Mac.

## Outbound connections (each only when you use that feature)

| Host | Feature |
|---|---|
| `api.github.com`, `github.com` | Update check and download (**now the TabDeck repo**), GitHub Stars widget |
| `api.anthropic.com` | Claude quota widget (uses your own Claude login) |
| `cli-chat-proxy.grok.com`, `auth.x.ai` | Grok quota |
| `ollama.com` | Ollama balance |
| `api.spotify.com`, `accounts.spotify.com` | Spotify control |
| `discord.com`, `cdn.discordapp.com` | Discord widget |
| `slack.com` | Slack mentions |
| `api.steampowered.com`, `store.steampowered.com`, `shared.steamstatic.com` | Steam library / game covers |
| `lrclib.net` | Song lyrics |
| `opml.radiotime.com`, `de1.api.radio-browser.info` | Internet radio search and logos |
| `qt.gtimg.cn`, `proxy.finance.qq.com`, `*.eastmoney.com` | Stocks and stock-forum widgets |
| Addresses you type in | Calendars, feeds, cameras, Home Assistant, MQTT, printers, webhooks |

## What can act on the Mac

- **Shortcuts / command widgets / macros / key presses** (`Shortcuts.cs`, `CommandRunner.cs`): these run only what you
  configured in settings.
- **AI permission prompts** (`ClaudeHook.cs`, `CodexHook.cs`, `CursorHook.cs`, `PiHook.cs`, `WorkBuddyHook.cs`): these add a hook
  entry to that tool's settings file **only when you press "install" in settings**, and remove it again with the switch.
  No answer from the tablet means the terminal asks as usual.
- **Clipboard, dictation, microphone**: opt-in widgets.
- **Self-update** (`UpdateService.cs`): installs new releases of the repo in `Updates.Repo`, checked against SHA-256
  checksums. **TabDeck points it at `Dodzminic/TabDeck-`.**

## Android app permissions

Internet, network state, vibrate, foreground service, notifications, start at boot, set alarm. The **contacts** and
**microphone** permissions are asked for only when you use the caller-name or phone-mic features.

## Upstream references and what TabDeck does about them

| Where | What | TabDeck |
|---|---|---|
| `Config.cs` `Updates.Repo` | Updates came from the original author | **Fixed:** `Dodzminic/TabDeck-` |
| `Program.cs` Wi-Fi pairing APK link | The Wi-Fi pairing screen linked to upstream's APK | **Fixed:** links to TabDeck releases |
| `Pairing.cs` QR link `ersinkoc.github.io/phonebox/pair/#…` | The pairing details sit after `#`, which isn't sent to servers, and the TabDeck app reads them directly. But if you scan the QR with the **camera app** instead of TabDeck, the original author's web page opens, and that page could read them. | **Planned (Plan 5):** move to the TabDeck Vercel page. Until then, scan pairing codes **inside the TabDeck app**. Wi-Fi is off by default anyway. |
