//! USB connection: when the tablet is plugged in with USB debugging on, `adb reverse` makes the laptop reachable from
//! the tablet at 127.0.0.1:47800. Needs Android platform-tools (adb) installed; without it USB is simply skipped.
use std::{collections::HashSet, path::PathBuf, process::Command, time::Duration};

/// Serials of devices that are connected and authorised.
pub fn parse_devices(out: &str) -> Vec<String> {
    out.lines()
        .skip_while(|l| !l.starts_with("List of devices"))
        .skip(1)
        .filter_map(|l| {
            let mut parts = l.split_whitespace();
            match (parts.next(), parts.next()) {
                (Some(serial), Some("device")) => Some(serial.to_string()),
                _ => None,
            }
        })
        .collect()
}

/// adb next to the app, in the Android SDK, or on PATH.
pub fn find_adb() -> Option<PathBuf> {
    let exe = if cfg!(windows) { "adb.exe" } else { "adb" };
    let mut c: Vec<PathBuf> = vec![];
    if let Ok(me) = std::env::current_exe() {
        if let Some(d) = me.parent() {
            c.push(d.join("platform-tools").join(exe));
        }
    }
    if let Some(t) = tools_dir() {
        c.push(t.join("platform-tools").join(exe));
    }
    if let Some(l) = std::env::var_os("LOCALAPPDATA") {
        c.push(
            PathBuf::from(l)
                .join(r"Android\Sdk\platform-tools")
                .join(exe),
        );
    }
    for var in ["ANDROID_HOME", "ANDROID_SDK_ROOT"] {
        if let Some(h) = std::env::var_os(var) {
            c.push(PathBuf::from(h).join("platform-tools").join(exe));
        }
    }
    if let Some(path) = std::env::var_os("PATH") {
        c.extend(std::env::split_paths(&path).map(|p| p.join(exe)));
    }
    c.into_iter().find(|p| p.is_file())
}

fn adb(adb: &PathBuf, args: &[&str]) -> Option<String> {
    let mut c = Command::new(adb);
    c.args(args);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    c.output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).into_owned())
}

/// Every few seconds, sets up `adb reverse` for newly plugged-in tablets. `on_change` gets the current USB serials.
pub async fn watch(port: u16, on_change: impl Fn(&[String]) + Send + 'static) {
    let mut done: HashSet<String> = HashSet::new();
    loop {
        if let Some(path) = tokio::task::spawn_blocking(find_adb).await.ok().flatten() {
            let p = path.clone();
            let devices = tokio::task::spawn_blocking(move || {
                adb(&p, &["devices"])
                    .map(|o| parse_devices(&o))
                    .unwrap_or_default()
            })
            .await
            .unwrap_or_default();
            let now: HashSet<String> = devices.iter().cloned().collect();
            for serial in now.difference(&done).cloned().collect::<Vec<_>>() {
                let p = path.clone();
                let spec = format!("tcp:{port}");
                let s = serial.clone();
                let ok = tokio::task::spawn_blocking(move || {
                    adb(&p, &["-s", &s, "reverse", &spec, &spec]).is_some()
                })
                .await
                .unwrap_or(false);
                if ok {
                    done.insert(serial);
                }
            }
            done.retain(|s| now.contains(s));
            on_change(&done.iter().cloned().collect::<Vec<_>>());
        }
        tokio::time::sleep(Duration::from_secs(3)).await;
    }
}

/// Where "Set up USB" puts Google's platform-tools: `%LOCALAPPDATA%\TabDeck\platform-tools`.
pub fn tools_dir() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA").map(|l| PathBuf::from(l).join("TabDeck"))
}

/// Downloads and unpacks Google's platform-tools (adb) for Windows. Only runs when the person asks for it.
#[cfg(windows)]
pub fn install_tools() -> Result<PathBuf, String> {
    use std::os::windows::process::CommandExt;
    const URL: &str = "https://dl.google.com/android/repository/platform-tools-latest-windows.zip";
    let dir = tools_dir().ok_or("no LOCALAPPDATA folder")?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let zip = dir.join("platform-tools.zip");
    // Paths are ours (LOCALAPPDATA), quoted for PowerShell; nothing here comes from the tablet.
    let q = |p: &std::path::Path| format!("'{}'", p.display().to_string().replace('\'', "''"));
    let script = format!(
        "$ProgressPreference='SilentlyContinue'; Invoke-WebRequest -UseBasicParsing -Uri '{URL}' -OutFile {zip}; Expand-Archive -Force -Path {zip} -DestinationPath {dir}; Remove-Item {zip}",
        zip = q(&zip),
        dir = q(&dir)
    );
    let out = Command::new("powershell.exe")
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy",
            "Bypass",
            "-Command",
            &script,
        ])
        .creation_flags(0x0800_0000)
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).trim().to_string());
    }
    let adb = dir.join("platform-tools").join("adb.exe");
    adb.is_file()
        .then_some(adb)
        .ok_or_else(|| "adb.exe wasn't in the download".into())
}

#[cfg(not(windows))]
pub fn install_tools() -> Result<PathBuf, String> {
    Err(
        "Install Android platform-tools with your package manager (for example: apt install adb)."
            .into(),
    )
}
