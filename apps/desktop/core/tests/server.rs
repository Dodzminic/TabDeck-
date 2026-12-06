//! End-to-end tests of the laptop server over a real WebSocket on a random local port.
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::{sync::Arc, time::Duration};
use tabdeck_core::{
    config::Config,
    protocol::Stats,
    server::{serve, Core},
};
use tokio::{net::TcpListener, time::timeout};
use tokio_tungstenite::{connect_async, tungstenite::Message, MaybeTlsStream, WebSocketStream};

type Ws = WebSocketStream<MaybeTlsStream<tokio::net::TcpStream>>;

async fn start() -> (Arc<Core>, String, tempfile::TempDir) {
    let dir = tempfile::tempdir().unwrap();
    let core = Core::new(Config::new("TEST-PC"), Some(dir.path().join("config.json")));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let url = format!("ws://{}", listener.local_addr().unwrap());
    tokio::spawn(serve(listener, core.clone()));
    (core, url, dir)
}

async fn client(url: &str) -> Ws {
    connect_async(url).await.unwrap().0
}

async fn send(ws: &mut Ws, v: Value) {
    ws.send(Message::text(v.to_string())).await.unwrap();
}

/// Next JSON message, or None if nothing arrives within `ms`.
async fn recv(ws: &mut Ws, ms: u64) -> Option<Value> {
    loop {
        match timeout(Duration::from_millis(ms), ws.next()).await {
            Ok(Some(Ok(Message::Text(t)))) => return Some(serde_json::from_str(&t).unwrap()),
            Ok(Some(Ok(_))) => continue,
            _ => return None,
        }
    }
}

/// Reads messages until one of type `t` arrives.
async fn until(ws: &mut Ws, t: &str) -> Value {
    loop {
        let m = recv(ws, 2000)
            .await
            .unwrap_or_else(|| panic!("no '{t}' message"));
        if m["t"] == t {
            return m;
        }
    }
}

async fn paired(core: &Core, url: &str) -> (Ws, String) {
    let mut ws = client(url).await;
    let code = core.start_pairing();
    send(&mut ws, json!({"v":1,"token":"","t":"pair","code":code})).await;
    let m = until(&mut ws, "paired").await;
    (ws, m["token"].as_str().unwrap().to_string())
}

#[tokio::test]
async fn rejects_without_token() {
    let (_core, url, _d) = start().await;
    let mut ws = client(&url).await;
    send(&mut ws, json!({"v":1,"token":"nope","t":"ping"})).await;
    assert_eq!(
        recv(&mut ws, 2000).await.unwrap(),
        json!({"v":1,"t":"error","code":"unauthorized"})
    );
    send(
        &mut ws,
        json!({"v":1,"token":"","t":"action.run","keyId":"k1"}),
    )
    .await;
    assert_eq!(recv(&mut ws, 2000).await.unwrap()["code"], "unauthorized");
    // Nothing else (no hello, no stats) is ever sent to an unpaired tablet.
    assert_eq!(recv(&mut ws, 300).await, None);
}

#[tokio::test]
async fn pair_with_correct_code_issues_token() {
    let (core, url, dir) = start().await;
    let mut ws = client(&url).await;
    let code = core.start_pairing();
    assert!(code.len() == 6 && code.chars().all(|c| c.is_ascii_digit()));
    send(&mut ws, json!({"v":1,"token":"","t":"pair","code":"000000".replace('0', if code.starts_with('1') { "2" } else { "1" })})).await;
    assert_eq!(recv(&mut ws, 2000).await.unwrap()["code"], "unauthorized");
    send(&mut ws, json!({"v":1,"token":"","t":"pair","code":code})).await;
    let m = until(&mut ws, "paired").await;
    assert_eq!(m["pcName"], "TEST-PC");
    let token = m["token"].as_str().unwrap().to_string();
    assert!(token.len() >= 32);
    // The token works on a fresh connection, and the code cannot be used twice.
    let mut ws2 = client(&url).await;
    send(&mut ws2, json!({"v":1,"token":token,"t":"ping"})).await;
    assert_eq!(until(&mut ws2, "hello").await["pcName"], "TEST-PC");
    until(&mut ws2, "pong").await;
    let mut ws3 = client(&url).await;
    send(&mut ws3, json!({"v":1,"token":"","t":"pair","code":code})).await;
    assert_eq!(recv(&mut ws3, 2000).await.unwrap()["code"], "unauthorized");
    // Saved to disk, but never as the plain token.
    let saved = std::fs::read_to_string(dir.path().join("config.json")).unwrap();
    assert!(!saved.contains(&token));
    let reloaded = Config::load(&dir.path().join("config.json")).unwrap();
    assert!(reloaded.has_token(&token));
}

#[tokio::test]
async fn pair_code_expires() {
    let (core, url, _d) = start().await;
    let code = core.start_pairing_for(Duration::from_millis(80));
    tokio::time::sleep(Duration::from_millis(200)).await;
    let mut ws = client(&url).await;
    send(&mut ws, json!({"v":1,"token":"","t":"pair","code":code})).await;
    assert_eq!(recv(&mut ws, 2000).await.unwrap()["code"], "unauthorized");
}

#[tokio::test]
async fn pair_code_dies_after_five_wrong_tries() {
    let (core, url, _d) = start().await;
    let code = core.start_pairing();
    let wrong = if code == "999999" { "999998" } else { "999999" };
    let mut ws = client(&url).await;
    for _ in 0..5 {
        send(&mut ws, json!({"v":1,"token":"","t":"pair","code":wrong})).await;
        assert_eq!(recv(&mut ws, 2000).await.unwrap()["code"], "unauthorized");
    }
    send(&mut ws, json!({"v":1,"token":"","t":"pair","code":code})).await;
    assert_eq!(recv(&mut ws, 2000).await.unwrap()["code"], "unauthorized");
}

#[tokio::test]
async fn broadcasts_stats_to_authed_clients() {
    let (core, url, _d) = start().await;
    let (mut authed, token) = paired(&core, &url).await;
    send(&mut authed, json!({"v":1,"token":token,"t":"ping"})).await;
    until(&mut authed, "pong").await;
    let mut stranger = client(&url).await;
    let stats = Stats {
        cpu: Some(42.0),
        ram: Some(63.0),
        ..Stats::default()
    };
    core.publish_stats(stats);
    let m = until(&mut authed, "stats").await;
    assert_eq!(m["stats"]["cpu"], 42.0);
    assert_eq!(m["stats"]["gpu"], Value::Null);
    assert_eq!(recv(&mut stranger, 300).await, None);
    // A tablet that connects later gets the latest values straight away.
    let mut late = client(&url).await;
    send(&mut late, json!({"v":1,"token":token,"t":"ping"})).await;
    assert_eq!(until(&mut late, "stats").await["stats"]["ram"], 63.0);
}

#[tokio::test]
async fn forgotten_tokens_stop_working() {
    let (core, url, _d) = start().await;
    let (_ws, token) = paired(&core, &url).await;
    core.forget_all_tablets();
    let mut ws = client(&url).await;
    send(&mut ws, json!({"v":1,"token":token,"t":"ping"})).await;
    assert_eq!(recv(&mut ws, 2000).await.unwrap()["code"], "unauthorized");
}

#[tokio::test]
async fn malformed_messages_get_bad_request() {
    let (_core, url, _d) = start().await;
    let mut ws = client(&url).await;
    ws.send(Message::text("not json")).await.unwrap();
    assert_eq!(recv(&mut ws, 2000).await.unwrap()["code"], "bad_request");
    send(
        &mut ws,
        json!({"v":1,"token":"","t":"pair","code":"12ab56"}),
    )
    .await;
    assert_eq!(recv(&mut ws, 2000).await.unwrap()["code"], "bad_request");
}

#[tokio::test]
async fn counts_connected_tablets() {
    let (core, url, _d) = start().await;
    assert_eq!(core.connected(), 0);
    let (ws, token) = paired(&core, &url).await;
    let mut other = client(&url).await;
    send(&mut other, json!({"v":1,"token":token,"t":"ping"})).await;
    until(&mut other, "pong").await;
    assert_eq!(core.connected(), 2);
    drop(ws);
    drop(other);
    for _ in 0..50 {
        if core.connected() == 0 {
            break;
        }
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
    assert_eq!(core.connected(), 0);
}
