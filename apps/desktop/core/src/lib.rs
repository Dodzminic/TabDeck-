//! TabDeck laptop core: the WebSocket server the tablet talks to, pairing, saved config and deck actions.
//!
//! Security model: a tablet must pair once with a 6-digit code shown on the laptop (2-minute expiry, 5 tries). It then
//! holds a random token; the laptop stores only the token's SHA-256. The tablet can only ask to run a key *by id*;
//! what a key does (app paths, hotkeys, scripts) is set on the laptop and never accepted from the tablet.
pub mod actions;
pub mod collect;
pub mod config;
pub mod discovery;
pub mod host;
pub mod pairing;
pub mod protocol;
pub mod runner;
pub mod server;
pub mod usb;
