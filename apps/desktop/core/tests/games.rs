use std::path::{Path, PathBuf};
use tabdeck_core::{
    collect::games::{epic_games, launch_uri, steam_games},
    protocol::GameStore,
};

fn fixtures() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures")
}

/// Copies the Steam fixtures into a temp dir and fills in the library paths.
fn steam_setup() -> (tempfile::TempDir, PathBuf) {
    let tmp = tempfile::tempdir().unwrap();
    let root = tmp.path().join("Steam");
    let lib2 = tmp.path().join("Library2");
    for (from, to) in [("steam", &root), ("steam2", &lib2)] {
        let src = fixtures().join(from).join("steamapps");
        std::fs::create_dir_all(to.join("steamapps")).unwrap();
        for f in std::fs::read_dir(src).unwrap() {
            let f = f.unwrap();
            std::fs::copy(f.path(), to.join("steamapps").join(f.file_name())).unwrap();
        }
    }
    let vdf = root.join("steamapps/libraryfolders.vdf");
    let esc = |p: &Path| p.display().to_string().replace('\\', "\\\\");
    let text = std::fs::read_to_string(&vdf)
        .unwrap()
        .replace("STEAM_ROOT", &esc(&root))
        .replace("STEAM2", &esc(&lib2));
    std::fs::write(&vdf, text).unwrap();
    (tmp, root)
}

#[test]
fn steam_parses_libraryfolders_and_manifests() {
    let (_tmp, root) = steam_setup();
    let mut games = steam_games(&root);
    games.sort_by(|a, b| a.id.cmp(&b.id));
    let names: Vec<_> = games.iter().map(|g| g.name.as_str()).collect();
    assert_eq!(names, ["Neon Courier", "Night Arena \"Classic\""]);
    assert_eq!(games[1].id, "steam:570");
    assert_eq!(games[1].store, GameStore::Steam);
    assert_eq!(
        games[1].last_played.as_deref(),
        Some("2025-12-05T15:53:20Z")
    );
    assert_eq!(games[0].last_played, None);
    assert!(games[1].cover_url.as_deref().unwrap().contains("/570/"));
}

#[test]
fn steam_missing_is_empty() {
    assert!(steam_games(Path::new("/definitely/not/here")).is_empty());
}

#[test]
fn epic_parses_manifests() {
    let games = epic_games(&fixtures().join("epic"));
    assert_eq!(games.len(), 1);
    assert_eq!(games[0].name, "Sky Garden");
    assert_eq!(games[0].id, "epic:abc123:def456:SkyGardenApp");
    assert_eq!(games[0].store, GameStore::Epic);
}

#[test]
fn launch_uris_are_built_only_from_safe_ids() {
    assert_eq!(
        launch_uri("steam:570").as_deref(),
        Some("steam://rungameid/570")
    );
    assert_eq!(
        launch_uri("epic:abc123:def456:SkyGardenApp").as_deref(),
        Some("com.epicgames.launcher://apps/abc123%3Adef456%3ASkyGardenApp?action=launch&silent=true")
    );
    for bad in [
        "steam:57a",
        "steam:",
        "epic:a:b",
        "epic:a:b:c d",
        "epic:a:b:c&x=1",
        "custom:calc",
        "steam:570/../x",
    ] {
        assert_eq!(launch_uri(bad), None, "{bad}");
    }
}
