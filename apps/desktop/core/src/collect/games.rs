//! Installed Steam and Epic games, and how to start them.
use super::vdf::{self, Vdf};
use crate::protocol::{Game, GameStore};
use chrono::DateTime;
use std::path::{Path, PathBuf};

/// Steam entries that are tools rather than games.
fn is_tool(name: &str, appid: &str) -> bool {
    const PREFIXES: [&str; 4] = [
        "Steamworks Common",
        "Proton ",
        "Steam Linux Runtime",
        "SteamVR",
    ];
    appid == "228980" || PREFIXES.iter().any(|p| name.starts_with(p))
}

fn read_vdf(path: &Path) -> Option<Vdf> {
    std::fs::read_to_string(path).ok().map(|t| vdf::parse(&t))
}

/// Games from every Steam library listed in `<root>/steamapps/libraryfolders.vdf`.
pub fn steam_games(root: &Path) -> Vec<Game> {
    let mut libs = vec![root.to_path_buf()];
    if let Some(v) = read_vdf(&root.join("steamapps/libraryfolders.vdf")) {
        if let Some(folders) = v.get("libraryfolders") {
            for (_, lib) in folders.entries() {
                if let Some(p) = lib.str("path") {
                    let p = PathBuf::from(p);
                    if !libs.contains(&p) {
                        libs.push(p);
                    }
                }
            }
        }
    }
    let mut out: Vec<Game> = vec![];
    for lib in libs {
        let Ok(dir) = std::fs::read_dir(lib.join("steamapps")) else {
            continue;
        };
        for f in dir.flatten() {
            let name = f.file_name().to_string_lossy().to_string();
            if !(name.starts_with("appmanifest_") && name.ends_with(".acf")) {
                continue;
            }
            let Some(v) = read_vdf(&f.path()) else {
                continue;
            };
            let Some(app) = v.get("AppState") else {
                continue;
            };
            let (Some(appid), Some(title)) = (app.str("appid"), app.str("name")) else {
                continue;
            };
            let installed = app
                .str("StateFlags")
                .and_then(|s| s.parse::<u32>().ok())
                .is_some_and(|f| f & 4 != 0 && f & 2 == 0);
            if !installed
                || is_tool(title, appid)
                || !appid.bytes().all(|b| b.is_ascii_digit())
                || out.iter().any(|g| g.id.ends_with(&format!(":{appid}")))
            {
                continue;
            }
            let last_played = app
                .str("LastPlayed")
                .and_then(|s| s.parse::<i64>().ok())
                .filter(|&t| t > 0)
                .and_then(|t| DateTime::from_timestamp(t, 0))
                .map(|d| d.to_rfc3339_opts(chrono::SecondsFormat::Secs, true));
            out.push(Game {
                id: format!("steam:{appid}"),
                name: title.to_string(),
                store: GameStore::Steam,
                cover_url: Some(format!(
                    "https://cdn.cloudflare.steamstatic.com/steam/apps/{appid}/library_600x900.jpg"
                )),
                last_played,
            });
        }
    }
    out
}

fn safe_part(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 128
        && s.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-' || b == b'.')
}

/// Installed Epic games from the launcher's `.item` manifests.
pub fn epic_games(manifests: &Path) -> Vec<Game> {
    let Ok(dir) = std::fs::read_dir(manifests) else {
        return vec![];
    };
    let mut out = vec![];
    for f in dir.flatten() {
        if f.path().extension().is_none_or(|e| e != "item") {
            continue;
        }
        let Ok(text) = std::fs::read_to_string(f.path()) else {
            continue;
        };
        let Ok(v) = serde_json::from_str::<serde_json::Value>(&text) else {
            continue;
        };
        let s = |k: &str| v.get(k).and_then(|x| x.as_str()).unwrap_or_default();
        if v.get("bIsIncompleteInstall")
            .and_then(|x| x.as_bool())
            .unwrap_or(false)
        {
            continue;
        }
        let is_game = v
            .get("AppCategories")
            .and_then(|c| c.as_array())
            .is_none_or(|c| c.iter().any(|x| x == "games"));
        let (ns, item, app, name) = (
            s("CatalogNamespace"),
            s("CatalogItemId"),
            s("AppName"),
            s("DisplayName"),
        );
        if !is_game || name.is_empty() || ![ns, item, app].iter().all(|p| safe_part(p)) {
            continue;
        }
        out.push(Game {
            id: format!("epic:{ns}:{item}:{app}"),
            name: name.to_string(),
            store: GameStore::Epic,
            cover_url: None,
            last_played: None,
        });
    }
    out
}

/// The URI that starts a game, built only from ids this module produced. Anything else is `None`.
pub fn launch_uri(id: &str) -> Option<String> {
    if let Some(appid) = id.strip_prefix("steam:") {
        return (!appid.is_empty()
            && appid.len() <= 12
            && appid.bytes().all(|b| b.is_ascii_digit()))
        .then(|| format!("steam://rungameid/{appid}"));
    }
    if let Some(rest) = id.strip_prefix("epic:") {
        let parts: Vec<&str> = rest.split(':').collect();
        if parts.len() == 3 && parts.iter().all(|p| safe_part(p)) {
            return Some(format!(
                "com.epicgames.launcher://apps/{}%3A{}%3A{}?action=launch&silent=true",
                parts[0], parts[1], parts[2]
            ));
        }
    }
    None
}

/// Where Steam is installed (Windows default, else the usual Linux places).
pub fn steam_root() -> Option<PathBuf> {
    let mut c = vec![];
    if let Some(p) = std::env::var_os("ProgramFiles(x86)") {
        c.push(PathBuf::from(p).join("Steam"));
    }
    c.push(PathBuf::from(r"C:\Program Files (x86)\Steam"));
    if let Some(h) = std::env::var_os("HOME") {
        c.push(PathBuf::from(&h).join(".steam/steam"));
        c.push(PathBuf::from(&h).join(".local/share/Steam"));
    }
    c.into_iter().find(|p| p.join("steamapps").is_dir())
}

pub fn epic_manifests_dir() -> PathBuf {
    let base = std::env::var_os("ProgramData")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(r"C:\ProgramData"));
    base.join(r"Epic\EpicGamesLauncher\Data\Manifests")
}

/// Every installed game, most recently played first, then by name.
pub fn all_games() -> Vec<Game> {
    let mut games = steam_root().map(|r| steam_games(&r)).unwrap_or_default();
    games.extend(epic_games(&epic_manifests_dir()));
    games.sort_by(|a, b| {
        b.last_played
            .cmp(&a.last_played)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    games
}
