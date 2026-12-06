//! Runs everything the laptop does: the server, discovery, USB and the collectors that feed the tablet.
use crate::{
    collect::{claude::ClaudeWatcher, games, media, stats::StatsCollector},
    config::{self, Config},
    discovery, protocol,
    runner::SystemRunner,
    server::{self, Core},
    usb,
};
use std::{
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::net::{TcpListener, UdpSocket};

/// The computer's name, as shown on the tablet.
pub fn computer_name() -> String {
    std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .ok()
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "My laptop".into())
}

/// This computer's private IPv4 addresses, for typing into the tablet by hand.
pub fn local_addresses() -> Vec<String> {
    let Ok(nets) = sysinfo::Networks::new_with_refreshed_list() else {
        return vec![];
    };
    let mut out: Vec<String> = nets
        .values()
        .flat_map(|n| n.ip_networks().iter().map(|i| i.addr))
        .filter_map(|a| match a {
            std::net::IpAddr::V4(v) if v.is_private() => Some(v.to_string()),
            _ => None,
        })
        .collect();
    out.sort();
    out.dedup();
    out
}

#[derive(Default, Clone)]
pub struct HostStatus {
    pub usb_devices: Vec<String>,
    pub mdns: bool,
    pub listening: bool,
}

pub struct Host {
    pub core: Arc<Core>,
    pub status: Arc<Mutex<HostStatus>>,
}

/// Loads the saved config and starts everything on the current tokio runtime.
pub async fn start() -> Result<Host, String> {
    let path = config::default_path();
    let cfg = Config::load_or_new(&path, &computer_name());
    let core = Core::with_runner(cfg, Some(path), Arc::new(SystemRunner::default()));
    let status = Arc::new(Mutex::new(HostStatus::default()));

    let listener = TcpListener::bind(("0.0.0.0", protocol::PORT))
        .await
        .map_err(|e| format!("port {} is busy: {e}", protocol::PORT))?;
    tokio::spawn(server::serve(listener, core.clone()));
    status.lock().unwrap().listening = true;

    if let Ok(sock) = UdpSocket::bind(("0.0.0.0", protocol::DISCOVERY_PORT)).await {
        let c = core.clone();
        tokio::spawn(discovery::answer_probes(
            sock,
            move || c.pc_name(),
            protocol::PORT,
        ));
    }
    match discovery::advertise_mdns(&core.pc_name(), protocol::PORT) {
        Ok(daemon) => {
            status.lock().unwrap().mdns = true;
            // Keep the daemon alive for the life of the app.
            std::mem::forget(daemon);
        }
        Err(e) => eprintln!("tabdeck: mDNS unavailable: {e}"),
    }
    {
        let st = status.clone();
        tokio::spawn(usb::watch(protocol::PORT, move |d| {
            st.lock().unwrap().usb_devices = d.to_vec()
        }));
    }

    // Stats every second.
    {
        let c = core.clone();
        tokio::spawn(async move {
            let mut s = tokio::task::spawn_blocking(StatsCollector::new)
                .await
                .expect("stats collector");
            loop {
                tokio::time::sleep(Duration::from_secs(1)).await;
                let (back, stats) = tokio::task::spawn_blocking(move || {
                    let v = s.sample();
                    (s, v)
                })
                .await
                .expect("stats sample");
                s = back;
                c.publish_stats(stats);
            }
        });
    }
    // Claude Code every 2 seconds, media every second, games every 5 minutes (only sent when they change).
    {
        let c = core.clone();
        tokio::spawn(async move {
            let mut w = ClaudeWatcher::new(crate::collect::claude::default_dir());
            let mut last = None;
            loop {
                let (back, now) = tokio::task::spawn_blocking(move || {
                    let v = w.poll();
                    (w, v)
                })
                .await
                .expect("claude poll");
                w = back;
                if last.as_ref() != Some(&now) {
                    c.publish_claude(now.clone());
                    last = Some(now);
                }
                tokio::time::sleep(Duration::from_secs(2)).await;
            }
        });
    }
    {
        let c = core.clone();
        tokio::spawn(async move {
            let mut last = None;
            loop {
                let now = tokio::task::spawn_blocking(media::now_playing)
                    .await
                    .ok()
                    .flatten();
                if last.as_ref() != Some(&now) {
                    c.publish_media(now.clone());
                    last = Some(now);
                }
                tokio::time::sleep(Duration::from_secs(1)).await;
            }
        });
    }
    {
        let c = core.clone();
        tokio::spawn(async move {
            let mut last = None;
            loop {
                let now = tokio::task::spawn_blocking(games::all_games)
                    .await
                    .unwrap_or_default();
                if last.as_ref() != Some(&now) {
                    c.publish_games(now.clone());
                    last = Some(now);
                }
                tokio::time::sleep(Duration::from_secs(300)).await;
            }
        });
    }
    Ok(Host { core, status })
}
