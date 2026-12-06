//! The WebSocket server on port 47800.
use crate::{
    actions::{self, Action, NoRunner, Runner},
    config::{Config, DeckKeyDef},
    pairing::{Pairer, PAIR_TTL},
    protocol::{
        Claude, ClientBody, ClientMsg, DeckKey, ErrorCode, Game, Media, ServerBody, ServerMsg,
        Stats,
    },
};
use futures_util::{SinkExt, StreamExt};
use std::{
    path::PathBuf,
    sync::{
        atomic::{AtomicUsize, Ordering},
        Arc, Mutex, MutexGuard,
    },
    time::{Duration, Instant},
};
use tokio::{
    net::{TcpListener, TcpStream},
    sync::broadcast,
};
use tokio_tungstenite::{
    accept_async_with_config,
    tungstenite::{protocol::WebSocketConfig, Message},
};

/// Latest values, sent to a tablet as soon as it authenticates.
#[derive(Default)]
struct Latest {
    stats: Option<Stats>,
    claude: Option<Option<Claude>>,
    media: Option<Option<Media>>,
    games: Option<Vec<Game>>,
}

pub struct Core {
    config: Mutex<Config>,
    path: Option<PathBuf>,
    pairer: Mutex<Pairer>,
    latest: Mutex<Latest>,
    tx: broadcast::Sender<ServerBody>,
    runner: Arc<dyn Runner>,
    connected: AtomicUsize,
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

fn err(code: ErrorCode) -> ServerBody {
    ServerBody::Error { code }
}

impl Core {
    pub fn new(config: Config, path: Option<PathBuf>) -> Arc<Self> {
        Self::with_runner(config, path, Arc::new(NoRunner))
    }

    pub fn with_runner(
        config: Config,
        path: Option<PathBuf>,
        runner: Arc<dyn Runner>,
    ) -> Arc<Self> {
        let (tx, _) = broadcast::channel(64);
        Arc::new(Self {
            config: Mutex::new(config),
            path,
            pairer: Mutex::default(),
            latest: Mutex::default(),
            tx,
            runner,
            connected: AtomicUsize::new(0),
        })
    }

    /// Shows a new pairing code (valid 2 minutes).
    pub fn start_pairing(&self) -> String {
        self.start_pairing_for(PAIR_TTL)
    }
    pub fn start_pairing_for(&self, ttl: Duration) -> String {
        lock(&self.pairer).start(Instant::now(), ttl)
    }
    pub fn pairing_code(&self) -> Option<(String, Duration)> {
        lock(&self.pairer).active(Instant::now())
    }
    pub fn cancel_pairing(&self) {
        lock(&self.pairer).cancel();
    }

    pub fn pc_name(&self) -> String {
        lock(&self.config).pc_name.clone()
    }
    pub fn paired_count(&self) -> usize {
        lock(&self.config).paired_count()
    }
    pub fn config(&self) -> Config {
        lock(&self.config).clone()
    }

    /// Tablets connected and authenticated right now.
    pub fn connected(&self) -> usize {
        self.connected.load(Ordering::Relaxed)
    }

    /// Sets what a key does, from the laptop. The action must match the key's kind.
    pub fn set_key_action(&self, id: &str, action: Option<Action>) -> Result<(), String> {
        let mut c = lock(&self.config);
        let key = c
            .deck
            .iter_mut()
            .flatten()
            .find(|k| k.key.id == id)
            .ok_or("no key with that id")?;
        if let Some(a) = &action {
            if actions::kind_of(a) != key.key.kind {
                return Err("that action doesn't fit this kind of key".into());
            }
        }
        key.action = action;
        self.persist(&c);
        Ok(())
    }

    /// Runs a key's saved action from the laptop window, to try it.
    pub fn test_key(&self, id: &str) -> Result<(), String> {
        let action = lock(&self.config)
            .find_key(id)
            .and_then(|k| k.action.clone())
            .ok_or("this key has no action yet")?;
        self.runner.run(&action)
    }

    /// Unpairs every tablet. Their tokens stop working at once.
    pub fn forget_all_tablets(&self) {
        let mut c = lock(&self.config);
        c.forget_tablets();
        self.persist(&c);
    }

    /// Replaces the deck from the laptop's own editor (which may set every kind of action).
    pub fn set_deck(&self, deck: Vec<Vec<DeckKeyDef>>) {
        let pages = {
            let mut c = lock(&self.config);
            c.deck = deck;
            self.persist(&c);
            c.public_deck()
        };
        let _ = self.tx.send(ServerBody::Deck { pages });
    }

    pub fn publish_stats(&self, stats: Stats) {
        lock(&self.latest).stats = Some(stats.clone());
        let _ = self.tx.send(ServerBody::Stats { stats });
    }
    pub fn publish_claude(&self, claude: Option<Claude>) {
        lock(&self.latest).claude = Some(claude.clone());
        let _ = self.tx.send(ServerBody::Claude { claude });
    }
    pub fn publish_media(&self, media: Option<Media>) {
        lock(&self.latest).media = Some(media.clone());
        let _ = self.tx.send(ServerBody::Media { media });
    }
    pub fn publish_games(&self, games: Vec<Game>) {
        lock(&self.latest).games = Some(games.clone());
        let _ = self.tx.send(ServerBody::Games { games });
    }

    fn persist(&self, c: &Config) {
        if let Some(p) = &self.path {
            if let Err(e) = c.save(p) {
                eprintln!("tabdeck: could not save config: {e}");
            }
        }
    }

    fn snapshot(&self) -> Vec<ServerBody> {
        let (pc_name, pages) = {
            let c = lock(&self.config);
            (c.pc_name.clone(), c.public_deck())
        };
        let mut out = vec![ServerBody::Hello { pc_name }, ServerBody::Deck { pages }];
        let l = lock(&self.latest);
        out.extend(l.stats.clone().map(|stats| ServerBody::Stats { stats }));
        out.extend(l.claude.clone().map(|claude| ServerBody::Claude { claude }));
        out.extend(l.media.clone().map(|media| ServerBody::Media { media }));
        out.extend(l.games.clone().map(|games| ServerBody::Games { games }));
        out
    }

    fn known_game(&self, id: &str) -> bool {
        lock(&self.latest)
            .games
            .as_ref()
            .is_some_and(|g| g.iter().any(|g| g.id == id))
    }

    fn run(&self, action: &Action) {
        if let Err(e) = self.runner.run(action) {
            eprintln!("tabdeck: action failed: {e}");
        }
    }

    /// Merges a deck edited on the tablet. Laptop-only actions (apps, hotkeys, scripts) are kept by key id and can
    /// never be created or changed from the tablet; safe kinds get their action from the validated `arg`.
    fn save_deck_from_tablet(
        &self,
        pages: Vec<Vec<DeckKey>>,
    ) -> Result<Vec<Vec<DeckKey>>, ErrorCode> {
        let mut c = lock(&self.config);
        let mut merged = Vec::with_capacity(pages.len());
        for page in pages {
            let mut out = Vec::with_capacity(page.len());
            for key in page {
                let old = c
                    .find_key(&key.id)
                    .filter(|o| o.key.kind == key.kind)
                    .cloned();
                let action = if actions::tablet_may_set(key.kind) {
                    actions::from_tablet(key.kind, key.arg.as_deref(), |id| self.known_game(id))
                        .map_err(|_| ErrorCode::BadRequest)?
                } else {
                    old.as_ref().and_then(|o| o.action.clone())
                };
                // The tablet's arg is only ever kept for safe kinds.
                let key = if actions::tablet_may_set(key.kind) {
                    key
                } else {
                    DeckKey { arg: None, ..key }
                };
                out.push(DeckKeyDef { key, action });
            }
            merged.push(out);
        }
        c.deck = merged;
        self.persist(&c);
        Ok(c.public_deck())
    }

    /// Handles one message from a tablet and returns the replies for that tablet. `authed` tracks whether this
    /// connection has proved its token yet.
    pub fn handle(&self, text: &str, authed: &mut bool) -> Vec<ServerBody> {
        let Some(m) = ClientMsg::parse(text) else {
            return vec![err(ErrorCode::BadRequest)];
        };
        if let ClientBody::Pair { code } = &m.body {
            if !lock(&self.pairer).redeem(code, Instant::now()) {
                return vec![err(ErrorCode::Unauthorized)];
            }
            let (token, pc_name) = {
                let mut c = lock(&self.config);
                let t = c.issue_token();
                self.persist(&c);
                (t, c.pc_name.clone())
            };
            *authed = true;
            let mut out = vec![ServerBody::Paired { token, pc_name }];
            out.extend(self.snapshot());
            return out;
        }
        if !lock(&self.config).has_token(&m.token) {
            *authed = false;
            return vec![err(ErrorCode::Unauthorized)];
        }
        let mut out = vec![];
        if !*authed {
            *authed = true;
            out.extend(self.snapshot());
        }
        match m.body {
            ClientBody::Ping => out.push(ServerBody::Pong),
            ClientBody::ActionRun { key_id } => {
                let key = lock(&self.config).find_key(&key_id).cloned();
                match key {
                    None => out.push(err(ErrorCode::UnknownKey)),
                    Some(DeckKeyDef {
                        action: Some(a), ..
                    }) => self.run(&a),
                    Some(_) => {} // A key whose action hasn't been set on the laptop yet does nothing.
                }
            }
            ClientBody::GamesLaunch { id } => {
                if self.known_game(&id) {
                    self.run(&Action::Game { id });
                } else {
                    out.push(err(ErrorCode::UnknownKey));
                }
            }
            ClientBody::MediaControl { cmd } => self.run(&Action::Media {
                key: actions::media_key(cmd),
            }),
            ClientBody::DeckSave { pages } => match self.save_deck_from_tablet(pages) {
                Ok(pages) => {
                    let _ = self.tx.send(ServerBody::Deck { pages });
                }
                Err(code) => out.push(err(code)),
            },
            ClientBody::GamesList => out.push(ServerBody::Games {
                games: lock(&self.latest).games.clone().unwrap_or_default(),
            }),
            ClientBody::Pair { .. } => unreachable!("handled above"),
        }
        out
    }
}

/// Accepts tablets until the listener fails. Bind it to `0.0.0.0:47800` in the app.
pub async fn serve(listener: TcpListener, core: Arc<Core>) {
    loop {
        match listener.accept().await {
            Ok((stream, _)) => {
                let core = core.clone();
                tokio::spawn(async move {
                    let _ = stream.set_nodelay(true);
                    connection(stream, core).await;
                });
            }
            Err(e) => {
                eprintln!("tabdeck: accept failed: {e}");
                tokio::time::sleep(Duration::from_millis(200)).await;
            }
        }
    }
}

async fn connection(stream: TcpStream, core: Arc<Core>) {
    let cfg = WebSocketConfig::default()
        .max_message_size(Some(1 << 20))
        .max_frame_size(Some(1 << 20));
    let Ok(ws) = accept_async_with_config(stream, Some(cfg)).await else {
        return;
    };
    let (mut tx, mut rx) = ws.split();
    let mut updates = core.tx.subscribe();
    let mut authed = false;
    // Counts this connection while it is authenticated.
    struct Seat<'a>(&'a AtomicUsize, bool);
    impl Seat<'_> {
        fn set(&mut self, on: bool) {
            if on != self.1 {
                if on {
                    self.0.fetch_add(1, Ordering::Relaxed);
                } else {
                    self.0.fetch_sub(1, Ordering::Relaxed);
                }
                self.1 = on;
            }
        }
    }
    impl Drop for Seat<'_> {
        fn drop(&mut self) {
            self.set(false);
        }
    }
    let mut seat = Seat(&core.connected, false);
    loop {
        tokio::select! {
            incoming = rx.next() => match incoming {
                Some(Ok(Message::Text(t))) => {
                    let replies = core.handle(&t, &mut authed);
                    seat.set(authed);
                    for body in replies {
                        if tx.send(Message::text(ServerMsg::json(&body))).await.is_err() { return; }
                    }
                }
                Some(Ok(Message::Ping(p))) => { let _ = tx.send(Message::Pong(p)).await; }
                Some(Ok(Message::Binary(_))) => {
                    if tx.send(Message::text(ServerMsg::json(&err(ErrorCode::BadRequest)))).await.is_err() { return; }
                }
                Some(Ok(_)) => {}
                Some(Err(_)) | None => return,
            },
            update = updates.recv() => match update {
                Ok(body) if authed => {
                    if tx.send(Message::text(ServerMsg::json(&body))).await.is_err() { return; }
                }
                Ok(_) | Err(broadcast::error::RecvError::Lagged(_)) => {}
                Err(broadcast::error::RecvError::Closed) => return,
            },
        }
    }
}
