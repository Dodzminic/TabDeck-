//! Carries out deck actions on this computer. `plan` decides exactly what will happen (and is unit tested);
//! `SystemRunner` performs it. Programs are always started with an argument list, never through a shell.
use crate::{
    actions::{Action, MediaKey, Runner, VolumeOp},
    collect::{claude, games},
};
use enigo::{Direction, Enigo, Key, Keyboard, Settings};
use std::{path::PathBuf, process::Command, sync::Mutex};

#[derive(Debug, Clone, PartialEq)]
pub enum Step {
    /// Start a program with these arguments (no shell).
    Spawn {
        program: String,
        args: Vec<String>,
        cwd: Option<PathBuf>,
    },
    /// Open a link or launcher URI with the default handler.
    Open(String),
    /// Hold the modifiers, tap the last key, release.
    Keys(Vec<Key>),
    ToggleMic,
    Lock,
}

/// Parses a key name such as "ctrl", "shift", "f5", "a", "space".
pub fn key_named(name: &str) -> Option<Key> {
    let n = name.trim().to_lowercase();
    Some(match n.as_str() {
        "ctrl" | "control" => Key::Control,
        "shift" => Key::Shift,
        "alt" => Key::Alt,
        "win" | "meta" | "super" | "cmd" => Key::Meta,
        "space" => Key::Space,
        "enter" | "return" => Key::Return,
        "tab" => Key::Tab,
        "esc" | "escape" => Key::Escape,
        "backspace" => Key::Backspace,
        "delete" | "del" => Key::Delete,
        "up" => Key::UpArrow,
        "down" => Key::DownArrow,
        "left" => Key::LeftArrow,
        "right" => Key::RightArrow,
        "home" => Key::Home,
        "end" => Key::End,
        "pageup" => Key::PageUp,
        "pagedown" => Key::PageDown,
        "printscreen" | "prtsc" => Key::PrintScr,
        "f1" => Key::F1,
        "f2" => Key::F2,
        "f3" => Key::F3,
        "f4" => Key::F4,
        "f5" => Key::F5,
        "f6" => Key::F6,
        "f7" => Key::F7,
        "f8" => Key::F8,
        "f9" => Key::F9,
        "f10" => Key::F10,
        "f11" => Key::F11,
        "f12" => Key::F12,
        s if s.chars().count() == 1 => Key::Unicode(s.chars().next()?),
        _ => return None,
    })
}

/// Finds the folder of a Claude Code project by its folder name, from the session logs.
fn claude_project_dir(name: &str) -> Option<PathBuf> {
    claude::project_dirs(&claude::default_dir())
        .into_iter()
        .find(|p| p.file_name().is_some_and(|f| f.to_string_lossy() == name))
}

fn home() -> Option<PathBuf> {
    std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(PathBuf::from)
}

/// What an action will do. `Err` explains why it can't run.
pub fn plan(action: &Action) -> Result<Vec<Step>, String> {
    Ok(match action {
        Action::App { path, args } => {
            if path.trim().is_empty() {
                return Err("no program set".into());
            }
            let is_program = [".exe", ".com", ".bat", ".cmd"]
                .iter()
                .any(|e| path.to_lowercase().ends_with(e))
                || !path.contains('.');
            if is_program {
                vec![Step::Spawn {
                    program: path.clone(),
                    args: args.clone(),
                    cwd: None,
                }]
            } else {
                // Shortcuts, documents and store apps open with their default handler.
                vec![Step::Open(path.clone())]
            }
        }
        Action::Url { url } => {
            let l = url.to_ascii_lowercase();
            if !(l.starts_with("https://") || l.starts_with("http://")) {
                return Err("only http and https links can be opened".into());
            }
            vec![Step::Open(url.clone())]
        }
        Action::Hotkey { keys } => {
            let parsed: Option<Vec<Key>> = keys.iter().map(|k| key_named(k)).collect();
            match parsed {
                Some(k) if !k.is_empty() => vec![Step::Keys(k)],
                _ => return Err(format!("unknown key in {keys:?}")),
            }
        }
        Action::Media { key } => vec![Step::Keys(vec![match key {
            MediaKey::PlayPause => Key::MediaPlayPause,
            MediaKey::Next => Key::MediaNextTrack,
            MediaKey::Prev => Key::MediaPrevTrack,
        }])],
        Action::Volume { op } => vec![Step::Keys(vec![match op {
            VolumeOp::Up => Key::VolumeUp,
            VolumeOp::Down => Key::VolumeDown,
            VolumeOp::Mute => Key::VolumeMute,
        }])],
        Action::Mic => vec![Step::ToggleMic],
        Action::Lock => vec![Step::Lock],
        Action::Script { program, args } => {
            if program.trim().is_empty() {
                return Err("no program set".into());
            }
            vec![Step::Spawn {
                program: program.clone(),
                args: args.clone(),
                cwd: None,
            }]
        }
        Action::Game { id } => vec![Step::Open(games::launch_uri(id).ok_or("unknown game")?)],
        Action::Claude { project } => {
            let dir = match project {
                Some(p) => claude_project_dir(p)
                    .ok_or_else(|| format!("no Claude Code project named {p}"))?,
                None => home().ok_or("no home folder")?,
            };
            if cfg!(windows) {
                vec![Step::Spawn {
                    program: "wt.exe".into(),
                    args: vec!["-d".into(), dir.display().to_string(), "claude".into()],
                    cwd: Some(dir),
                }]
            } else {
                vec![Step::Spawn {
                    program: "claude".into(),
                    args: vec![],
                    cwd: Some(dir),
                }]
            }
        }
    })
}

/// Runs actions for real.
pub struct SystemRunner {
    keys: Mutex<Option<Enigo>>,
}

impl Default for SystemRunner {
    fn default() -> Self {
        Self {
            keys: Mutex::new(None),
        }
    }
}

impl SystemRunner {
    fn press(&self, keys: &[Key]) -> Result<(), String> {
        let mut guard = self.keys.lock().map_err(|_| "keyboard busy")?;
        if guard.is_none() {
            *guard = Some(Enigo::new(&Settings::default()).map_err(|e| e.to_string())?);
        }
        let en = guard.as_mut().ok_or("no keyboard")?;
        let (last, mods) = keys.split_last().ok_or("no keys")?;
        for m in mods {
            en.key(*m, Direction::Press).map_err(|e| e.to_string())?;
        }
        let r = en.key(*last, Direction::Click).map_err(|e| e.to_string());
        for m in mods.iter().rev() {
            let _ = en.key(*m, Direction::Release);
        }
        r
    }

    fn step(&self, s: &Step) -> Result<(), String> {
        match s {
            Step::Spawn { program, args, cwd } => {
                let mut c = Command::new(program);
                c.args(args);
                if let Some(d) = cwd {
                    c.current_dir(d);
                }
                #[cfg(windows)]
                {
                    use std::os::windows::process::CommandExt;
                    const DETACHED_PROCESS: u32 = 0x0000_0008;
                    c.creation_flags(DETACHED_PROCESS);
                }
                c.spawn().map(|_| ()).map_err(|e| format!("{program}: {e}"))
            }
            Step::Open(target) => open::that_detached(target).map_err(|e| e.to_string()),
            Step::Keys(k) => self.press(k),
            Step::ToggleMic => platform::toggle_mic(),
            Step::Lock => platform::lock(),
        }
    }
}

impl Runner for SystemRunner {
    fn run(&self, action: &Action) -> Result<(), String> {
        for s in plan(action)? {
            self.step(&s)?;
        }
        Ok(())
    }
}

#[cfg(windows)]
mod platform {
    use windows::Win32::{
        Media::Audio::{
            eCapture, eCommunications, Endpoints::IAudioEndpointVolume, IMMDeviceEnumerator,
            MMDeviceEnumerator,
        },
        System::{
            Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED},
            Shutdown::LockWorkStation,
        },
    };

    pub fn lock() -> Result<(), String> {
        unsafe { LockWorkStation() }.map_err(|e| e.to_string())
    }

    /// Mutes or unmutes the default microphone.
    pub fn toggle_mic() -> Result<(), String> {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let en: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| e.to_string())?;
            let dev = en
                .GetDefaultAudioEndpoint(eCapture, eCommunications)
                .map_err(|e| e.to_string())?;
            let vol: IAudioEndpointVolume =
                dev.Activate(CLSCTX_ALL, None).map_err(|e| e.to_string())?;
            let muted = vol.GetMute().map_err(|e| e.to_string())?.as_bool();
            vol.SetMute(!muted, std::ptr::null())
                .map_err(|e| e.to_string())
        }
    }
}

#[cfg(not(windows))]
mod platform {
    pub fn lock() -> Result<(), String> {
        Err("locking is only available on Windows".into())
    }
    pub fn toggle_mic() -> Result<(), String> {
        Err("microphone mute is only available on Windows".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scripts_keep_arguments_separate() {
        let a = Action::Script {
            program: r"C:\Tools\backup.exe".into(),
            args: vec!["--to".into(), "D:\\a b; del *".into()],
        };
        assert_eq!(
            plan(&a).unwrap(),
            vec![Step::Spawn {
                program: r"C:\Tools\backup.exe".into(),
                args: vec!["--to".into(), "D:\\a b; del *".into()],
                cwd: None
            }]
        );
    }

    #[test]
    fn hotkeys_parse_names() {
        let a = Action::Hotkey {
            keys: vec!["Ctrl".into(), "shift".into(), "m".into()],
        };
        assert_eq!(
            plan(&a).unwrap(),
            vec![Step::Keys(vec![
                Key::Control,
                Key::Shift,
                Key::Unicode('m')
            ])]
        );
        assert!(plan(&Action::Hotkey {
            keys: vec!["ctrl".into(), "nonsense".into()]
        })
        .is_err());
        assert!(plan(&Action::Hotkey { keys: vec![] }).is_err());
    }

    #[test]
    fn links_and_games_open_only_safe_targets() {
        assert_eq!(
            plan(&Action::Url {
                url: "https://example.com".into()
            })
            .unwrap(),
            vec![Step::Open("https://example.com".into())]
        );
        assert!(plan(&Action::Url {
            url: "file:///C:/x.exe".into()
        })
        .is_err());
        assert_eq!(
            plan(&Action::Game {
                id: "steam:570".into()
            })
            .unwrap(),
            vec![Step::Open("steam://rungameid/570".into())]
        );
        assert!(plan(&Action::Game {
            id: "steam:5 70".into()
        })
        .is_err());
    }

    #[test]
    fn apps_spawn_programs_and_open_shortcuts() {
        let exe = Action::App {
            path: r"C:\Program Files\App\app.exe".into(),
            args: vec!["--x".into()],
        };
        assert!(
            matches!(&plan(&exe).unwrap()[0], Step::Spawn { args, .. } if args == &vec!["--x".to_string()])
        );
        let lnk = Action::App {
            path: r"C:\Users\me\Desktop\Game.lnk".into(),
            args: vec![],
        };
        assert_eq!(
            plan(&lnk).unwrap(),
            vec![Step::Open(r"C:\Users\me\Desktop\Game.lnk".into())]
        );
    }
}
