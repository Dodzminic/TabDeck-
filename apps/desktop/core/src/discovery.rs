//! Lets the tablet find this laptop on the Wi-Fi: an mDNS service and a UDP probe answer.
use crate::protocol::{MDNS_SERVICE, PROTOCOL_VERSION};
use tokio::net::UdpSocket;

/// What the tablet broadcasts to port 47801.
pub const PROBE: &[u8] = b"TABDECK?";

/// Answers each probe with `TABDECK!{"v":1,"name":..,"port":..}`. Anything else is ignored.
pub async fn answer_probes(sock: UdpSocket, name: impl Fn() -> String, port: u16) {
    let mut buf = [0u8; 64];
    loop {
        let Ok((n, from)) = sock.recv_from(&mut buf).await else {
            continue;
        };
        if &buf[..n] != PROBE {
            continue;
        }
        let body = serde_json::json!({"v": PROTOCOL_VERSION, "name": name(), "port": port});
        let _ = sock
            .send_to(format!("TABDECK!{body}").as_bytes(), from)
            .await;
    }
}

/// Advertises `_tabdeck._tcp.local.` on every network. Keep the returned daemon alive.
pub fn advertise_mdns(pc_name: &str, port: u16) -> Result<mdns_sd::ServiceDaemon, String> {
    let daemon = mdns_sd::ServiceDaemon::new().map_err(|e| e.to_string())?;
    let host: String = pc_name
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' {
                c
            } else {
                '-'
            }
        })
        .collect();
    let info = mdns_sd::ServiceInfo::new(
        MDNS_SERVICE,
        pc_name,
        &format!("tabdeck-{}.local.", host.to_lowercase()),
        "",
        port,
        &[("v", "1")][..],
    )
    .map_err(|e| e.to_string())?
    .enable_addr_auto();
    daemon.register(info).map_err(|e| e.to_string())?;
    Ok(daemon)
}
