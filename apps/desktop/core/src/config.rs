//! Saved laptop settings: `%APPDATA%\TabDeck\config.json` on Windows.
use crate::{actions::Action, protocol::DeckKey};
use rand::RngExt;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    io,
    path::{Path, PathBuf},
};

/// A deck key as the laptop stores it: what the tablet sees, plus the action that only the laptop knows.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct DeckKeyDef {
    #[serde(flatten)]
    pub key: DeckKey,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub action: Option<Action>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    pub pc_name: String,
    /// SHA-256 (hex) of each paired tablet's token. The tokens themselves are never stored.
    #[serde(default)]
    token_hashes: Vec<String>,
    #[serde(default)]
    pub deck: Vec<Vec<DeckKeyDef>>,
}

fn hash(token: &str) -> String {
    hex::encode(Sha256::digest(token.as_bytes()))
}

impl Config {
    pub fn new(pc_name: impl Into<String>) -> Self {
        Self {
            pc_name: pc_name.into(),
            token_hashes: vec![],
            deck: vec![],
        }
    }

    /// Creates a token for a newly paired tablet and remembers its hash.
    pub fn issue_token(&mut self) -> String {
        let bytes: [u8; 32] = rand::rng().random();
        let token = hex::encode(bytes);
        self.token_hashes.push(hash(&token));
        token
    }

    pub fn has_token(&self, token: &str) -> bool {
        !token.is_empty() && self.token_hashes.contains(&hash(token))
    }

    pub fn paired_count(&self) -> usize {
        self.token_hashes.len()
    }

    pub fn forget_tablets(&mut self) {
        self.token_hashes.clear();
    }

    /// The tablet's view of the deck (no actions).
    pub fn public_deck(&self) -> Vec<Vec<DeckKey>> {
        self.deck
            .iter()
            .map(|p| p.iter().map(|k| k.key.clone()).collect())
            .collect()
    }

    pub fn find_key(&self, id: &str) -> Option<&DeckKeyDef> {
        self.deck.iter().flatten().find(|k| k.key.id == id)
    }

    pub fn load(path: &Path) -> io::Result<Self> {
        serde_json::from_str(&std::fs::read_to_string(path)?).map_err(io::Error::other)
    }

    pub fn load_or_new(path: &Path, pc_name: &str) -> Self {
        Self::load(path).unwrap_or_else(|_| Self::new(pc_name))
    }

    /// Writes atomically (temp file, then rename) so a crash never leaves half a config.
    pub fn save(&self, path: &Path) -> io::Result<()> {
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        let tmp = path.with_extension("json.tmp");
        std::fs::write(
            &tmp,
            serde_json::to_vec_pretty(self).map_err(io::Error::other)?,
        )?;
        std::fs::rename(tmp, path)
    }
}

/// `%APPDATA%\TabDeck\config.json` on Windows, `~/.config/tabdeck/config.json` elsewhere.
pub fn default_path() -> PathBuf {
    if let Some(appdata) = std::env::var_os("APPDATA") {
        return PathBuf::from(appdata).join("TabDeck").join("config.json");
    }
    let base = std::env::var_os("XDG_CONFIG_HOME")
        .map(PathBuf::from)
        .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".config")))
        .unwrap_or_else(|| PathBuf::from("."));
    base.join("tabdeck").join("config.json")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tokens_are_random_and_stored_hashed() {
        let mut c = Config::new("PC");
        let a = c.issue_token();
        let b = c.issue_token();
        assert_ne!(a, b);
        assert_eq!(a.len(), 64);
        assert!(c.has_token(&a) && c.has_token(&b));
        assert!(!c.has_token("") && !c.has_token("x"));
        let json = serde_json::to_string(&c).unwrap();
        assert!(!json.contains(&a));
        c.forget_tablets();
        assert!(!c.has_token(&a));
    }

    #[test]
    fn save_and_load_round_trip() {
        let dir = tempfile::tempdir().unwrap();
        let p = dir.path().join("deep/config.json");
        let mut c = Config::new("PC");
        let t = c.issue_token();
        c.save(&p).unwrap();
        let back = Config::load(&p).unwrap();
        assert_eq!(back, c);
        assert!(back.has_token(&t));
        assert_eq!(
            Config::load_or_new(&dir.path().join("missing.json"), "NEW").pc_name,
            "NEW"
        );
    }
}
