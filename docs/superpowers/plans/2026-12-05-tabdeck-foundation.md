# TabDeck Foundation Implementation Plan (Plan 1 of 5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn a fork of PhoneBox into "TabDeck": its own app identity, updates only from the fork, a written security review, and GitHub Actions that build a signed APK and macOS agent, then install it on the Honor tablet over USB.

**Architecture:** Fork `ersinkoc/phonebox` into `Dodzminic/TabDeck-`. Change only the Android **applicationId**; the Kotlin `namespace` and package folders stay `net.oxog.phonebox.deskpanel` so upstream merges stay easy. The agent finds the app by package name, so its constants move to the new id. Self-update reads `Updates.Repo`, so its default moves to the fork. CI keeps upstream's build/test jobs and drops Windows/winget/Scoop/SignPath/iOS.

**Tech Stack:** .NET 10 agent (xUnit tests in `agent/PhoneBox.Agent.Tests`), Android Kotlin + WebView (Gradle, `testDebugUnitTest`), GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-05-tabdeck-design.md` (Phases 0, 1, 2, 7)

**Later plans:** 2 Liquid Glass theme · 3 tablet auto-fit · 4 on-tablet editing · 5 Vercel download page.

## Global Constraints

- Fork: `https://github.com/Dodzminic/TabDeck-`; work on branch `tabdeck/foundation`, merged to `main` when green.
- New Android applicationId: `io.github.dodzminic.tabdeck`. Kotlin `namespace` stays `net.oxog.phonebox.deskpanel`.
- App display name: `TabDeck` (placeholder; one string to change later).
- `Updates.Repo` default: `Dodzminic/TabDeck-`.
- LAN/Wi-Fi stays **off** by default (`LanConfig.Enabled == false`).
- Keep upstream `LICENSE` and copyright line untouched; README credits PhoneBox.
- macOS targets: `osx-arm64` and `osx-x64`. Android minSdk stays 21.
- No secrets in the repo or in chat. Keystore and macOS cert go into GitHub secrets, added by the user.

## Review Focus

1. **Upstream PhoneBox also installed on the tablet.** With two different ids, the agent must only launch, wake and update `io.github.dodzminic.tabdeck` (Task 2 test: activity/package constants never contain `net.oxog.phonebox.deskpanel/`).
2. **The fork has no releases yet.** The update check must report "no update" and not error-spam or fall back to upstream (Task 3 test: blank `Repo` normalizes to the fork, not upstream).
3. **The `.MainActivity` shorthand breaks after renaming.** `pkg/.MainActivity` resolves to `io.github.dodzminic.tabdeck.MainActivity`, which doesn't exist. It must be the full class name (Task 2 test).
4. **A lost or changed APK signing key** means Android refuses updates. The README must tell the user to back up the keystore (Task 5 step).
5. **adb missing on the Mac.** The setup docs must say `brew install android-platform-tools` before USB (Task 6).

---

### Task 0: Fork and get access (user + Claude)

- [x] **Step 1 (user):** Forked as `https://github.com/Dodzminic/TabDeck-`.
- [x] **Step 2 (Claude):** `add_repo` owner `Dodzminic`, repo `TabDeck-`, access `push`; cloned into `/home/user/tabdeck-`; branch `tabdeck/foundation`.
- [ ] **Step 3:** Move the spec and this plan into the clone under `docs/superpowers/` and commit:

```bash
git add docs/superpowers && git commit -m "docs: TabDeck design and foundation plan"
```

### Task 1: Security review (read-only)

**Files:** Create `docs/SECURITY-REVIEW.md`

- [ ] **Step 1:** Read every agent file that (a) opens outbound connections (all `https?://` hosts in `agent/PhoneBox.Agent/*.cs`), (b) listens (`Program.cs` `Listen` calls, `Lan.cs`, `UsbLink.cs`), (c) runs processes (`Process.Start`, `Run(`), (d) reads/writes files outside its config dir, (e) sends input (keys/macros/app launch, permission approvals). Do the same for the Android app's `AndroidManifest.xml` permissions and `BridgeActivity`/clipboard/notification listeners.
- [ ] **Step 2:** Write `docs/SECURITY-REVIEW.md` in plain English: a table of host → which feature → when it's contacted → how to turn it off; what can control the Mac and how it's protected; verdict; anything to remove. **Anything that looks like hidden data collection or a backdoor is reported to the user before continuing. Nothing is removed without their OK.**
- [ ] **Step 3:** Commit `docs: security review of the agent and app`.

### Task 2: New app identity

**Files:**
- Modify: `android/app/build.gradle.kts:17` (`applicationId`)
- Modify: `android/app/src/main/res/values/strings.xml` (`app_name` → `TabDeck`; leave translated `values-*/strings.xml` names as they are until Plan 2)
- Modify: `agent/PhoneBox.Agent/UsbLink.cs:28`, `AdbReverse.cs:15-16,817`, `UpdateService.cs:923`
- Modify: `setup.sh`, `scripts/install.sh`, `scripts/uninstall.sh` (package-name strings only)
- Test: `agent/PhoneBox.Agent.Tests/AppIdentityTests.cs` (new); update the old id in `AdbWakeTests.cs`, `AdbReverseTests.cs`, `UsbLinkTests.cs`, `UpdateChecksumTests.cs`

**Interfaces:**
- Produces: `UsbLink.Package == "io.github.dodzminic.tabdeck"`; `AdbReverse.PanelActivity == UsbLink.Package + "/net.oxog.phonebox.deskpanel.MainActivity"`; `HomeAlias` likewise `…/net.oxog.phonebox.deskpanel.HomeAlias`. Every other agent use of the package string goes through `UsbLink.Package`.

- [ ] **Step 1: Write failing tests** in `AppIdentityTests.cs`:

```csharp
[Fact] public void PackageIsTheForksId() => Assert.Equal("io.github.dodzminic.tabdeck", UsbLink.Package);
[Fact] public void PanelActivityUsesFullClassName() =>
    Assert.Equal("io.github.dodzminic.tabdeck/net.oxog.phonebox.deskpanel.MainActivity", AdbReverse.PanelActivity);
[Fact] public void NoAgentConstantPointsAtUpstreamApp() =>
    Assert.DoesNotContain("net.oxog.phonebox.deskpanel/", AdbReverse.PanelActivity);
```

- [ ] **Step 2:** Run `dotnet test agent/PhoneBox.Agent.Tests --filter AppIdentityTests` → FAIL (old id).
- [ ] **Step 3:** Change the constants. Replace the literals at `AdbReverse.cs:817` and `UpdateService.cs:923` with `UsbLink.Package`. Make `HomeAlias` private and use the full class name. Set `applicationId = "io.github.dodzminic.tabdeck"` and keep `namespace`. Swap the old id for the new one in the four existing test files and the shell scripts.
- [ ] **Step 4:** `dotnet test agent/PhoneBox.Agent.Tests` → all PASS. `cd android && ./gradlew testDebugUnitTest lintDebug` → PASS. If the Android SDK isn't available locally, CI in Task 5 is the check. If a Kotlin test hard-codes the old applicationId, update it.
- [ ] **Step 5:** `grep -rn 'net\.oxog\.phonebox\.deskpanel' agent setup.sh scripts android/app/build.gradle.kts` → only `namespace` and full-class-name suffixes remain.
- [ ] **Step 6:** Commit `feat: TabDeck app identity (io.github.dodzminic.tabdeck)`.

### Task 3: Updates only from the fork; LAN off by default

**Files:**
- Modify: `agent/PhoneBox.Agent/Config.cs:456,1291`
- Modify: `setup.sh` and `scripts/install.sh` (the repo they download from → `Dodzminic/TabDeck-`)
- Test: `agent/PhoneBox.Agent.Tests/ForkDefaultsTests.cs` (new)

**Interfaces:**
- Produces: `new UpdateConfig().Repo == "Dodzminic/TabDeck-"` (`AgentConfig.Updates` is an `UpdateConfig`); the normalizer at `:1291` writes the same value.

- [ ] **Step 1: Failing tests:**

```csharp
[Fact] public void UpdatesComeFromTheFork() => Assert.Equal("Dodzminic/TabDeck-", new AgentConfig().Updates.Repo);
[Fact] public void BlankRepoFallsBackToTheForkNotUpstream() { /* load config JSON with "updates":{"repo":""} via the same loader ConfigTests uses */ Assert.Equal("Dodzminic/TabDeck-", cfg.Updates.Repo); }
[Fact] public void WifiIsOffByDefault() => Assert.False(new AgentConfig().Lan.Enabled);
```

(`AgentConfig.Updates` and `AgentConfig.Lan` are the real property names; load JSON the way `ConfigTests.cs` does.)

- [ ] **Step 2:** Run the filter → the first two FAIL, the third PASSes already (it pins the default).
- [ ] **Step 3:** Change both `"ersinkoc/phonebox"` defaults. Leave `GitHubStars`/test sample repos and `settings.html` links to upstream docs alone; they are data, not update sources. Point the download repo in the setup scripts at the fork.
- [ ] **Step 4:** `dotnet test agent/PhoneBox.Agent.Tests` → all PASS.
- [ ] **Step 5:** Commit `feat: self-update and installer use the TabDeck fork`.

### Task 4: Trim CI to Android + macOS

**Files:** Modify `.github/workflows/build.yml`, `.github/workflows/release.yml`. Delete `ios.yml`, `sign-test.yml`, `setup.yml`, `pages.yml` (the Vercel page replaces pages in Plan 5). Keep `artifact-contract.yml` only if `build.yml` needs it; otherwise delete it.

- [ ] **Step 1:** `build.yml`: keep the APK job, the UI-test job and the agent job with matrix `osx-arm64` + `osx-x64` on `macos-latest`. Drop the Windows/Linux matrix entries and the Windows installer steps.
- [ ] **Step 2:** `release.yml`: keep `checks`, `version`, `apk` (same secret names `PHONEBOX_KEYSTORE_BASE64`, `PHONEBOX_STORE_PASSWORD`, `PHONEBOX_KEY_ALIAS`, `PHONEBOX_KEY_PASSWORD`), `agent` (osx-arm64 + osx-x64, macOS signing with `MACOS_SIGNING_P12_BASE64`/`MACOS_SIGNING_P12_PASSWORD`, app + dmg) and `publish` (checksums, notes, create release). Remove SignPath, Windows installer, and the "Update the Scoop bucket and the winget manifests" step. Rename assets from `PhoneBox-*` to `TabDeck-*` only if `tools/check-release.py` is updated to match; otherwise keep the names.
- [ ] **Step 3:** Check locally with `python3 -c "import yaml,sys;[yaml.safe_load(open(f)) for f in sys.argv[1:]]" .github/workflows/*.yml` → no error.
- [ ] **Step 4:** Push the branch: `git push -u origin tabdeck/foundation`. Expected: the **build** workflow on the fork goes green (APK job, UI tests, both macOS agent jobs). Fix and re-push until green.
- [ ] **Step 5:** Commit `ci: build only Android and macOS for TabDeck`.

### Task 5: Signing keys (user, with guidance) and first release

- [ ] **Step 1 (user, on the Mac):** Create the APK key and **back it up**. If it's lost, the tablet can't install updates without uninstalling first.

```bash
keytool -genkeypair -v -keystore tabdeck.keystore -alias tabdeck -keyalg RSA -keysize 4096 -validity 10000
```

```bash
base64 -i tabdeck.keystore | pbcopy
```

Then go to GitHub → fork → Settings → Secrets and variables → Actions and add `PHONEBOX_KEYSTORE_BASE64` (paste), `PHONEBOX_STORE_PASSWORD`, `PHONEBOX_KEY_ALIAS` (`tabdeck`) and `PHONEBOX_KEY_PASSWORD`.
- [ ] **Step 2 (user):** Run `bash tools/make-macos-signing-cert.sh --out ~/tabdeck-cert` in the fork checkout on the Mac and add `MACOS_SIGNING_P12_BASE64` (base64 of the .p12) and `MACOS_SIGNING_P12_PASSWORD`. A stable certificate keeps macOS's Accessibility permission across updates.
- [ ] **Step 3:** Merge `tabdeck/foundation` → `main` (ask the user first). Then Actions → **release** → Run workflow (draft on).
- [ ] **Step 4:** Expected: a draft release on the fork with `*.apk`, the macOS arm64 and x64 agent zip/dmg, and checksums. The user publishes the draft.

### Task 6: README + Mac/tablet setup, then real-device check

**Files:** Modify `README.md` (top section). Keep the upstream docs below a "Based on PhoneBox" heading, or link to them.

- [ ] **Step 1:** README top: what TabDeck is; "Based on [PhoneBox](https://github.com/ersinkoc/phonebox) by Ersin Koç, MIT"; Mac setup (`brew install android-platform-tools`, download the agent from the fork's Releases, open `http://127.0.0.1:8765`); Honor tablet USB steps (Build number ×7, USB debugging, data cable, Allow); "back up tabdeck.keystore"; Wi-Fi is off by default and should only be used on a home network.
- [ ] **Step 2:** Commit `docs: TabDeck README and Mac + tablet setup`.
- [ ] **Step 3 (user + Claude, real device):** Follow the README on the Mac with the tablet plugged in. Pass when: the agent opens settings, the tablet shows the **TabDeck** app, the panel loads with live Mac stats, and the update check in settings shows the fork, not upstream. Report anything that fails back into this plan before Plan 2 starts.
