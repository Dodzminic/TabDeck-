//! TabDeck without the tray: runs the laptop side in a console window. Type `pair` for a pairing code,
//! `forget` to unpair every tablet, `quit` to stop.
use std::io::BufRead;

#[tokio::main]
async fn main() {
    let host = match tabdeck_core::host::start().await {
        Ok(h) => h,
        Err(e) => {
            eprintln!("TabDeck could not start: {e}");
            std::process::exit(1);
        }
    };
    let core = host.core.clone();
    println!(
        "TabDeck is running on {} (port {}).",
        core.pc_name(),
        tabdeck_core::protocol::PORT
    );
    let show = |core: &tabdeck_core::server::Core| {
        println!(
            "Pairing code: {}  (type it on the tablet within 2 minutes)",
            core.start_pairing()
        )
    };
    if core.paired_count() == 0 {
        show(&core);
    }
    println!("Commands: pair, forget, quit");
    let lines = tokio::task::spawn_blocking(move || {
        for line in std::io::stdin().lock().lines() {
            match line.as_deref().map(str::trim) {
                Ok("pair") => show(&core),
                Ok("forget") => {
                    core.forget_all_tablets();
                    println!("Every tablet was unpaired.");
                }
                Ok("quit") | Err(_) => break,
                _ => println!("Commands: pair, forget, quit"),
            }
        }
    });
    let _ = lines.await;
}
