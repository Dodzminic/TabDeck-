//! What deck keys do. Actions are stored on the laptop; the tablet can only pick a key by id, and may set a target
//! only for the safe kinds (a web link, a media or volume button, one of the laptop's own games, a Claude project).
use crate::protocol::{DeckKind, MediaCmd};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum MediaKey {
    PlayPause,
    Next,
    Prev,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum VolumeOp {
    Up,
    Down,
    Mute,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum Action {
    /// Starts a program. `args` are passed one by one, never through a shell.
    App {
        path: String,
        #[serde(default)]
        args: Vec<String>,
    },
    Url {
        url: String,
    },
    /// Key names, e.g. ["ctrl", "shift", "m"].
    Hotkey {
        keys: Vec<String>,
    },
    Media {
        key: MediaKey,
    },
    Volume {
        op: VolumeOp,
    },
    Mic,
    Lock,
    /// Runs a program with an argument list. No shell, no string interpolation.
    Script {
        program: String,
        #[serde(default)]
        args: Vec<String>,
    },
    Game {
        id: String,
    },
    /// Opens Claude Code in one of the laptop's known projects.
    Claude {
        project: Option<String>,
    },
}

/// The tablet sent a target the laptop won't accept for that kind of key.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct BadArg;

/// Kinds whose target the tablet may choose (the laptop still checks it).
pub fn tablet_may_set(kind: DeckKind) -> bool {
    matches!(
        kind,
        DeckKind::Url
            | DeckKind::Media
            | DeckKind::Volume
            | DeckKind::Game
            | DeckKind::Claude
            | DeckKind::Mic
            | DeckKind::Lock
    )
}

/// Builds the action for a safe kind from the tablet's `arg`. `Err` means the arg is not acceptable;
/// `Ok(None)` means this kind is configured on the laptop only.
pub fn from_tablet(
    kind: DeckKind,
    arg: Option<&str>,
    known_game: impl Fn(&str) -> bool,
) -> Result<Option<Action>, BadArg> {
    let arg = arg.map(str::trim).filter(|a| !a.is_empty());
    Ok(Some(match kind {
        DeckKind::Url => {
            let url = arg.ok_or(BadArg)?;
            let lower = url.to_ascii_lowercase();
            let ok = (lower.starts_with("https://") || lower.starts_with("http://"))
                && url.len() <= 2048
                && !url.chars().any(|c| c.is_whitespace() || c.is_control());
            if !ok {
                return Err(BadArg);
            }
            Action::Url {
                url: url.to_string(),
            }
        }
        DeckKind::Media => Action::Media {
            key: match arg.unwrap_or("play") {
                "play" | "pause" => MediaKey::PlayPause,
                "next" => MediaKey::Next,
                "prev" => MediaKey::Prev,
                _ => return Err(BadArg),
            },
        },
        DeckKind::Volume => Action::Volume {
            op: match arg.unwrap_or("up") {
                "up" => VolumeOp::Up,
                "down" => VolumeOp::Down,
                "mute" => VolumeOp::Mute,
                _ => return Err(BadArg),
            },
        },
        DeckKind::Game => {
            let id = arg.ok_or(BadArg)?;
            if !known_game(id) {
                return Err(BadArg);
            }
            Action::Game { id: id.to_string() }
        }
        DeckKind::Claude => {
            if let Some(p) = arg {
                let ok = p.chars().count() <= 64
                    && p.chars().all(|c| c.is_alphanumeric() || " ._-".contains(c))
                    && p != "."
                    && p != "..";
                if !ok {
                    return Err(BadArg);
                }
            }
            Action::Claude {
                project: arg.map(str::to_string),
            }
        }
        DeckKind::Mic => Action::Mic,
        DeckKind::Lock => Action::Lock,
        DeckKind::App | DeckKind::Hotkey | DeckKind::Script => return Ok(None),
    }))
}

/// The kind of key an action belongs to.
pub fn kind_of(a: &Action) -> DeckKind {
    match a {
        Action::App { .. } => DeckKind::App,
        Action::Url { .. } => DeckKind::Url,
        Action::Hotkey { .. } => DeckKind::Hotkey,
        Action::Media { .. } => DeckKind::Media,
        Action::Volume { .. } => DeckKind::Volume,
        Action::Mic => DeckKind::Mic,
        Action::Lock => DeckKind::Lock,
        Action::Script { .. } => DeckKind::Script,
        Action::Game { .. } => DeckKind::Game,
        Action::Claude { .. } => DeckKind::Claude,
    }
}

pub fn media_key(cmd: MediaCmd) -> MediaKey {
    match cmd {
        MediaCmd::Play | MediaCmd::Pause => MediaKey::PlayPause,
        MediaCmd::Next => MediaKey::Next,
        MediaCmd::Prev => MediaKey::Prev,
    }
}

/// Carries out actions on this computer. The Windows implementation lives in the desktop app.
pub trait Runner: Send + Sync {
    fn run(&self, action: &Action) -> Result<(), String>;
}

/// Does nothing; used in tests and on systems without a runner.
pub struct NoRunner;
impl Runner for NoRunner {
    fn run(&self, _: &Action) -> Result<(), String> {
        Ok(())
    }
}
