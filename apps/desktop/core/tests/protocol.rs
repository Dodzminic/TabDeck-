//! The Rust and TypeScript sides must agree on every message: both parse fixtures/protocol.json.
use serde_json::Value;
use tabdeck_core::protocol::{ClientMsg, ServerMsg};

fn fixtures() -> Value {
    let p = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../../fixtures/protocol.json"
    );
    serde_json::from_str(&std::fs::read_to_string(p).unwrap()).unwrap()
}

/// JSON (and JavaScript) has one number type, so 61 and 61.0 are the same value.
fn norm(v: &Value) -> Value {
    match v {
        Value::Number(n) => serde_json::json!(n.as_f64().unwrap()),
        Value::Array(a) => Value::Array(a.iter().map(norm).collect()),
        Value::Object(o) => Value::Object(o.iter().map(|(k, v)| (k.clone(), norm(v))).collect()),
        other => other.clone(),
    }
}

#[test]
fn protocol_round_trip_matches_ts() {
    let f = fixtures();
    for m in f["server"].as_array().unwrap() {
        let parsed: ServerMsg =
            serde_json::from_value(m.clone()).unwrap_or_else(|e| panic!("{m}: {e}"));
        assert_eq!(norm(&serde_json::to_value(&parsed).unwrap()), norm(m));
    }
    for m in f["client"].as_array().unwrap() {
        let parsed: ClientMsg =
            serde_json::from_value(m.clone()).unwrap_or_else(|e| panic!("{m}: {e}"));
        assert_eq!(norm(&serde_json::to_value(&parsed).unwrap()), norm(m));
    }
}

#[test]
fn rejects_unknown_versions_and_kinds() {
    let bad = [
        r#"{"v":2,"token":"a","t":"ping"}"#,
        r#"{"v":1,"token":"a","t":"shell","cmd":"rm"}"#,
        r##"{"v":1,"token":"a","t":"deck.save","pages":[[{"id":"k","label":"x","icon":"x","color":"#fff","kind":"nope"}]]}"##,
        r#"{"v":1,"token":"a","t":"media.control","cmd":"format"}"#,
        r#"{"v":1,"token":"","t":"pair","code":"1234567"}"#,
    ];
    for b in bad {
        assert!(ClientMsg::parse(b).is_none(), "{b}");
    }
}

#[test]
fn parse_accepts_fixture_messages() {
    for m in fixtures()["client"].as_array().unwrap() {
        assert!(ClientMsg::parse(&m.to_string()).is_some(), "{m}");
    }
}
