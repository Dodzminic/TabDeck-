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

fn deck_save_with_image(image: &str) -> String {
    serde_json::json!({ "v": 1, "token": "t", "t": "deck.save", "pages": [[
        { "id": "k1", "label": "Mic", "icon": "mic", "color": "#fff", "kind": "mic", "image": image }
    ]] })
    .to_string()
}

#[test]
fn keys_may_carry_a_small_raster_picture() {
    let png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    let m = ClientMsg::parse(&deck_save_with_image(png)).expect("png accepted");
    let back = serde_json::to_value(&m).unwrap();
    assert_eq!(
        back["pages"][0][0]["image"], png,
        "the picture is kept, not dropped"
    );
    for ok in [
        "data:image/webp;base64,UklGRg==",
        "data:image/jpeg;base64,/9j/4AAQ",
    ] {
        assert!(
            ClientMsg::parse(&deck_save_with_image(ok)).is_some(),
            "{ok}"
        );
    }
}

#[test]
fn key_pictures_must_be_safe_and_small() {
    for bad in [
        "data:image/svg+xml;base64,PHN2Zz4=", // SVG can carry script
        "data:text/html;base64,PGgxPg==",
        "https://example.com/a.png",      // no remote fetches
        "data:image/png;base64,<script>", // not base64
        "data:image/png,iVBOR",           // not base64-encoded
    ] {
        assert!(
            ClientMsg::parse(&deck_save_with_image(bad)).is_none(),
            "{bad}"
        );
    }
    let huge = format!("data:image/png;base64,{}", "A".repeat(40_000));
    assert!(
        ClientMsg::parse(&deck_save_with_image(&huge)).is_none(),
        "too big"
    );
}

#[test]
fn a_deck_full_of_pictures_stays_under_the_message_limit() {
    let img = format!("data:image/webp;base64,{}", "A".repeat(20_000));
    let keys: Vec<_> = (0..40)
        .map(|i| serde_json::json!({ "id": format!("k{i}"), "label": "x", "icon": "app", "color": "#fff", "kind": "media", "image": img }))
        .collect();
    let msg =
        serde_json::json!({ "v": 1, "token": "t", "t": "deck.save", "pages": [keys] }).to_string();
    assert!(
        ClientMsg::parse(&msg).is_none(),
        "40 × 20 KB pictures is more than a deck may hold"
    );
}
