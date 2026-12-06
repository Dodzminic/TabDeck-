//! TabDeck for Windows: lives in the tray, serves the tablet and lets you pair tablets and set up keys.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use tabdeck_core::{
    actions::Action,
    config::DeckKeyDef,
    host::{self, Host},
    protocol::PORT,
    usb,
};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

struct App {
    host: Host,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Status {
    pc_name: String,
    port: u16,
    addresses: Vec<String>,
    adb: bool,
    usb_devices: Vec<String>,
    mdns: bool,
    paired: usize,
    connected: usize,
    code: Option<String>,
    seconds_left: u64,
    version: &'static str,
}

#[tauri::command]
fn status(app: State<App>) -> Status {
    let core = &app.host.core;
    let st = app
        .host
        .status
        .lock()
        .map(|s| s.clone())
        .unwrap_or_default();
    let code = core.pairing_code();
    Status {
        pc_name: core.pc_name(),
        port: PORT,
        addresses: host::local_addresses(),
        adb: usb::find_adb().is_some(),
        usb_devices: st.usb_devices,
        mdns: st.mdns,
        paired: core.paired_count(),
        connected: core.connected(),
        seconds_left: code.as_ref().map(|(_, d)| d.as_secs()).unwrap_or(0),
        code: code.map(|(c, _)| c),
        version: env!("CARGO_PKG_VERSION"),
    }
}

#[tauri::command]
fn start_pairing(app: State<App>) -> String {
    app.host.core.start_pairing()
}

#[tauri::command]
fn cancel_pairing(app: State<App>) {
    app.host.core.cancel_pairing();
}

#[tauri::command]
fn forget_tablets(app: State<App>) {
    app.host.core.forget_all_tablets();
}

#[tauri::command]
fn deck(app: State<App>) -> Vec<Vec<DeckKeyDef>> {
    app.host.core.config().deck
}

#[tauri::command]
fn set_key_action(app: State<App>, key_id: String, action: Option<Action>) -> Result<(), String> {
    app.host.core.set_key_action(&key_id, action)
}

#[tauri::command]
fn test_key(app: State<App>, key_id: String) -> Result<(), String> {
    app.host.core.test_key(&key_id)
}

#[tauri::command]
async fn install_usb_tools() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(usb::install_tools)
        .await
        .map_err(|e| e.to_string())?
        .map(|p| p.display().to_string())
}

fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let host = match tauri::async_runtime::block_on(host::start()) {
                Ok(h) => h,
                Err(e) => {
                    app.dialog()
                        .message(format!(
                            "TabDeck couldn't start: {e}\n\nIs TabDeck already running?"
                        ))
                        .title("TabDeck")
                        .kind(MessageDialogKind::Error)
                        .blocking_show();
                    std::process::exit(1);
                }
            };
            app.manage(App { host });

            let open = MenuItem::with_id(app, "open", "Open TabDeck", true, None::<&str>)?;
            let pair = MenuItem::with_id(app, "pair", "Pair a tablet", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit TabDeck", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &pair, &quit])?;
            let mut tray = TrayIconBuilder::with_id("tabdeck")
                .tooltip("TabDeck")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, e| match e.id.as_ref() {
                    "open" => show(app),
                    "pair" => {
                        app.state::<App>().host.core.start_pairing();
                        show(app);
                        let _ = app.emit("pairing", ());
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, e| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = e
                    {
                        show(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;

            // Started by Windows at sign-in: stay in the tray. Started by the person: show the window.
            if !std::env::args().any(|a| a == "--minimized") {
                show(app.handle());
            }
            Ok(())
        })
        .on_window_event(|w, e| {
            // Closing the window keeps TabDeck running in the tray.
            if let WindowEvent::CloseRequested { api, .. } = e {
                api.prevent_close();
                let _ = w.hide();
            }
        })
        .invoke_handler(tauri::generate_handler![
            status,
            start_pairing,
            cancel_pairing,
            forget_tablets,
            deck,
            set_key_action,
            test_key,
            install_usb_tools
        ])
        .run(tauri::generate_context!())
        .expect("TabDeck failed to start");
}
