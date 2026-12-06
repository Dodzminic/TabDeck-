//! The tablet can only run keys the laptop has saved, and can never create app, hotkey or script actions.
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};
use tabdeck_core::{
    actions::{Action, Runner, VolumeOp},
    config::{Config, DeckKeyDef},
    protocol::{DeckKey, DeckKind, Game, GameStore},
    server::Core,
};

#[derive(Default)]
struct Recorder(Mutex<Vec<Action>>);
impl Runner for Recorder {
    fn run(&self, a: &Action) -> Result<(), String> {
        self.0.lock().unwrap().push(a.clone());
        Ok(())
    }
}

fn key(id: &str, kind: DeckKind, arg: Option<&str>) -> DeckKey {
    DeckKey {
        id: id.into(),
        label: id.into(),
        icon: "app".into(),
        color: "#8E7CFF".into(),
        kind,
        arg: arg.map(Into::into),
        image: None,
    }
}

/// A core with one paired tablet, its token, and a recorder of everything run.
fn setup(deck: Vec<Vec<DeckKeyDef>>) -> (Arc<Core>, String, Arc<Recorder>) {
    let mut c = Config::new("PC");
    let token = c.issue_token();
    c.deck = deck;
    let rec = Arc::new(Recorder::default());
    (Core::with_runner(c, None, rec.clone()), token, rec)
}

fn msg(core: &Core, token: &str, body: Value) -> Vec<Value> {
    let mut m = json!({"v":1,"token":token});
    m.as_object_mut()
        .unwrap()
        .extend(body.as_object().unwrap().clone());
    let mut authed = true;
    core.handle(&m.to_string(), &mut authed)
        .iter()
        .map(|b| serde_json::to_value(b).unwrap())
        .collect()
}

fn notepad() -> DeckKeyDef {
    DeckKeyDef {
        key: key("k1", DeckKind::App, None),
        action: Some(Action::App {
            path: r"C:\Windows\notepad.exe".into(),
            args: vec![],
        }),
    }
}

#[test]
fn unknown_key_runs_nothing() {
    let (core, token, rec) = setup(vec![vec![notepad()]]);
    let out = msg(&core, &token, json!({"t":"action.run","keyId":"nope"}));
    assert_eq!(out[0]["code"], "unknown_key");
    assert!(rec.0.lock().unwrap().is_empty());
}

#[test]
fn only_saved_actions_run() {
    let (core, token, rec) = setup(vec![vec![notepad()]]);
    assert!(msg(&core, &token, json!({"t":"action.run","keyId":"k1"})).is_empty());
    assert_eq!(
        rec.0.lock().unwrap().as_slice(),
        &[Action::App {
            path: r"C:\Windows\notepad.exe".into(),
            args: vec![]
        }]
    );
}

#[test]
fn deck_save_requires_token() {
    let (core, _token, rec) = setup(vec![vec![notepad()]]);
    let pages = json!([[{"id":"x","label":"x","icon":"x","color":"#fff","kind":"url","arg":"https://example.com"}]]);
    let out = msg(&core, "wrong", json!({"t":"deck.save","pages":pages}));
    assert_eq!(out[0]["code"], "unauthorized");
    assert_eq!(core.config().deck, vec![vec![notepad()]]);
    assert!(rec.0.lock().unwrap().is_empty());
}

#[test]
fn tablet_cannot_create_or_change_laptop_only_actions() {
    let (core, token, rec) = setup(vec![vec![notepad()]]);
    // Keeps k1's saved action (ignoring the arg), and a new script key gets no action at all.
    let pages = json!([[
        {"id":"k1","label":"Edited","icon":"app","color":"#fff","kind":"app","arg":"C:\\evil.exe"},
        {"id":"k2","label":"Sneaky","icon":"terminal","color":"#fff","kind":"script","arg":"powershell -c whoami"},
        {"id":"k3","label":"Louder","icon":"volume","color":"#fff","kind":"volume","arg":"up"}
    ]]);
    msg(&core, &token, json!({"t":"deck.save","pages":pages}));
    let deck = core.config().deck;
    assert_eq!(deck[0][0].key.label, "Edited");
    assert_eq!(deck[0][0].action, notepad().action);
    assert_eq!(deck[0][0].key.arg, None);
    assert_eq!(deck[0][1].action, None);
    assert_eq!(deck[0][2].action, Some(Action::Volume { op: VolumeOp::Up }));
    msg(&core, &token, json!({"t":"action.run","keyId":"k2"}));
    assert!(rec.0.lock().unwrap().is_empty());
}

#[test]
fn bad_args_for_safe_kinds_are_refused() {
    let (core, token, _rec) = setup(vec![vec![notepad()]]);
    for (kind, arg) in [
        ("url", "file:///C:/Windows/System32/cmd.exe"),
        ("url", "javascript:alert(1)"),
        ("volume", "max"),
        ("game", "steam:999"),
        ("claude", "..\\..\\Windows"),
    ] {
        let pages =
            json!([[{"id":"z","label":"z","icon":"z","color":"#fff","kind":kind,"arg":arg}]]);
        let out = msg(&core, &token, json!({"t":"deck.save","pages":pages}));
        assert_eq!(out[0]["code"], "bad_request", "{kind} {arg}");
    }
    assert_eq!(core.config().deck, vec![vec![notepad()]]);
}

#[test]
fn games_launch_only_known_games() {
    let (core, token, rec) = setup(vec![]);
    core.publish_games(vec![Game {
        id: "steam:570".into(),
        name: "A game".into(),
        store: GameStore::Steam,
        cover_url: None,
        last_played: None,
    }]);
    assert_eq!(
        msg(&core, &token, json!({"t":"games.launch","id":"steam:1"}))[0]["code"],
        "unknown_key"
    );
    assert!(msg(&core, &token, json!({"t":"games.launch","id":"steam:570"})).is_empty());
    assert_eq!(
        rec.0.lock().unwrap().as_slice(),
        &[Action::Game {
            id: "steam:570".into()
        }]
    );
}

#[test]
fn script_action_never_uses_shell_interpolation() {
    // Scripts are stored as a program plus an argument list, so there is no command string to inject into.
    let a: Action = serde_json::from_value(
        json!({"type":"script","program":"C:\\Tools\\backup.exe","args":["--to","D:\\a b; del *"]}),
    )
    .unwrap();
    assert_eq!(
        a,
        Action::Script {
            program: r"C:\Tools\backup.exe".into(),
            args: vec!["--to".into(), r"D:\a b; del *".into()]
        }
    );
    assert!(serde_json::from_value::<Action>(
        json!({"type":"script","command":"backup.exe --to D:\\"})
    )
    .is_err());
}

#[test]
fn laptop_sets_actions_only_of_the_matching_kind() {
    let (core, token, rec) = setup(vec![vec![DeckKeyDef {
        key: key("k9", DeckKind::Script, None),
        action: None,
    }]]);
    let script = Action::Script {
        program: r"C:\Tools\backup.exe".into(),
        args: vec!["--now".into()],
    };
    assert!(core
        .set_key_action(
            "k9",
            Some(Action::Url {
                url: "https://example.com".into()
            })
        )
        .is_err());
    assert!(core
        .set_key_action("missing", Some(script.clone()))
        .is_err());
    core.set_key_action("k9", Some(script.clone())).unwrap();
    msg(&core, &token, json!({"t":"action.run","keyId":"k9"}));
    assert_eq!(rec.0.lock().unwrap().as_slice(), &[script]);
    // The tablet still sees only the key, never the program.
    let deck = msg(&core, &token, json!({"t":"games.list"}));
    assert!(!serde_json::to_string(&deck).unwrap().contains("backup"));
}
