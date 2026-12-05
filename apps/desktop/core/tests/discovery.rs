use std::time::Duration;
use tabdeck_core::discovery::{answer_probes, PROBE};
use tokio::net::UdpSocket;

#[tokio::test]
async fn answers_udp_probe_with_name_and_port() {
    let server = UdpSocket::bind("127.0.0.1:0").await.unwrap();
    let addr = server.local_addr().unwrap();
    tokio::spawn(answer_probes(server, || "DESK-PC".to_string(), 47800));
    let c = UdpSocket::bind("127.0.0.1:0").await.unwrap();
    c.send_to(b"hello?", addr).await.unwrap();
    c.send_to(PROBE, addr).await.unwrap();
    let mut buf = [0u8; 512];
    let (n, from) = tokio::time::timeout(Duration::from_secs(2), c.recv_from(&mut buf))
        .await
        .unwrap()
        .unwrap();
    assert_eq!(from, addr);
    let text = std::str::from_utf8(&buf[..n]).unwrap();
    let json: serde_json::Value =
        serde_json::from_str(text.strip_prefix("TABDECK!").unwrap()).unwrap();
    assert_eq!(
        json,
        serde_json::json!({"v":1,"name":"DESK-PC","port":47800})
    );
    // Only the probe gets an answer.
    assert!(
        tokio::time::timeout(Duration::from_millis(300), c.recv_from(&mut buf))
            .await
            .is_err()
    );
}
