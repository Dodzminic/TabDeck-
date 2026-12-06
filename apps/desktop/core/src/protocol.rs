//! Wire types, kept in step with `packages/protocol/src/messages.ts` (both sides test against fixtures/protocol.json).
use serde::{Deserialize, Serialize};

pub const PROTOCOL_VERSION: u8 = 1;
pub const PORT: u16 = 47800;
pub const DISCOVERY_PORT: u16 = 47801;
pub const MDNS_SERVICE: &str = "_tabdeck._tcp.local.";

/// Laptop stats. Anything that can't be read is `None` and shows as "—" on the tablet.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    pub cpu: Option<f64>,
    pub gpu: Option<f64>,
    pub ram: Option<f64>,
    pub cpu_temp: Option<f64>,
    pub gpu_temp: Option<f64>,
    pub net_down: Option<f64>,
    pub net_up: Option<f64>,
    pub disk: Option<f64>,
    pub fan_rpm: Option<f64>,
    pub cpu_name: Option<String>,
    pub gpu_name: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Claude {
    pub working: bool,
    pub project: String,
    pub title: String,
    pub model: Option<String>,
    pub tokens_today: u64,
    pub block_tokens: u64,
    pub block_resets_at: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Media {
    pub title: String,
    pub artist: String,
    pub artwork_data_url: Option<String>,
    pub playing: bool,
    pub position: f64,
    pub duration: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum GameStore {
    Steam,
    Epic,
    Custom,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Game {
    pub id: String,
    pub name: String,
    pub store: GameStore,
    pub cover_url: Option<String>,
    pub last_played: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DeckKind {
    App,
    Url,
    Hotkey,
    Media,
    Volume,
    Mic,
    Lock,
    Script,
    Game,
    Claude,
}

/// What the tablet knows about a key. The action itself lives only on the laptop.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct DeckKey {
    pub id: String,
    pub label: String,
    pub icon: String,
    pub color: String,
    pub kind: DeckKind,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub arg: Option<String>,
    /// Optional picture shown instead of the icon: a small PNG, JPEG or WebP as a base64 data URL.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub image: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    Unauthorized,
    UnknownKey,
    BadRequest,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum MediaCmd {
    Play,
    Pause,
    Next,
    Prev,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "t", rename_all = "lowercase", rename_all_fields = "camelCase")]
pub enum ServerBody {
    Hello { pc_name: String },
    Stats { stats: Stats },
    Claude { claude: Option<Claude> },
    Media { media: Option<Media> },
    Games { games: Vec<Game> },
    Deck { pages: Vec<Vec<DeckKey>> },
    Paired { token: String, pc_name: String },
    Pong,
    Error { code: ErrorCode },
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ServerMsg {
    pub v: u8,
    #[serde(flatten)]
    pub body: ServerBody,
}

impl ServerMsg {
    pub fn new(body: ServerBody) -> Self {
        Self {
            v: PROTOCOL_VERSION,
            body,
        }
    }
    pub fn json(body: &ServerBody) -> String {
        #[derive(Serialize)]
        struct Out<'a> {
            v: u8,
            #[serde(flatten)]
            body: &'a ServerBody,
        }
        serde_json::to_string(&Out {
            v: PROTOCOL_VERSION,
            body,
        })
        .expect("server messages always serialize")
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "t", rename_all_fields = "camelCase")]
pub enum ClientBody {
    #[serde(rename = "action.run")]
    ActionRun { key_id: String },
    #[serde(rename = "games.launch")]
    GamesLaunch { id: String },
    #[serde(rename = "media.control")]
    MediaControl { cmd: MediaCmd },
    #[serde(rename = "deck.save")]
    DeckSave { pages: Vec<Vec<DeckKey>> },
    #[serde(rename = "games.list")]
    GamesList,
    #[serde(rename = "pair")]
    Pair { code: String },
    #[serde(rename = "ping")]
    Ping,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ClientMsg {
    pub v: u8,
    pub token: String,
    #[serde(flatten)]
    pub body: ClientBody,
}

/// Limits on what a tablet may send, so a bad client can't make the laptop store or loop over huge data.
pub const MAX_PAGES: usize = 20;
pub const MAX_KEYS_PER_PAGE: usize = 40;
/// One key picture (the tablet sends about 5–15 KB) and all of a deck's pictures together, well under the
/// 1 MiB message limit.
pub const MAX_IMAGE_CHARS: usize = 32_000;
pub const MAX_DECK_IMAGE_CHARS: usize = 600_000;

/// Only raster images, base64-encoded: no SVG (it can carry script) and nothing fetched from elsewhere.
pub fn valid_image(s: &str) -> bool {
    let Some(data) = [
        "data:image/png;base64,",
        "data:image/jpeg;base64,",
        "data:image/webp;base64,",
    ]
    .iter()
    .find_map(|p| s.strip_prefix(p)) else {
        return false;
    };
    s.len() <= MAX_IMAGE_CHARS
        && !data.is_empty()
        && data
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'+' | b'/' | b'='))
}

fn short(s: &str, max: usize) -> bool {
    s.chars().count() <= max
}

impl ClientMsg {
    /// Parses and validates a message from the tablet. Anything unexpected is `None` (answered with `bad_request`).
    pub fn parse(text: &str) -> Option<Self> {
        let m: Self = serde_json::from_str(text).ok()?;
        (m.v == PROTOCOL_VERSION && short(&m.token, 128) && m.body.valid()).then_some(m)
    }
}

impl ClientBody {
    fn valid(&self) -> bool {
        match self {
            Self::Pair { code } => code.len() == 6 && code.bytes().all(|b| b.is_ascii_digit()),
            Self::ActionRun { key_id } => !key_id.is_empty() && short(key_id, 64),
            Self::GamesLaunch { id } => !id.is_empty() && short(id, 200),
            Self::DeckSave { pages } => {
                pages.len() <= MAX_PAGES
                    && pages
                        .iter()
                        .all(|p| p.len() <= MAX_KEYS_PER_PAGE && p.iter().all(DeckKey::valid))
                    && pages
                        .iter()
                        .flatten()
                        .filter_map(|k| k.image.as_deref())
                        .map(str::len)
                        .sum::<usize>()
                        <= MAX_DECK_IMAGE_CHARS
            }
            Self::MediaControl { .. } | Self::GamesList | Self::Ping => true,
        }
    }
}

impl DeckKey {
    fn valid(&self) -> bool {
        !self.id.is_empty()
            && short(&self.id, 64)
            && short(&self.label, 40)
            && short(&self.icon, 40)
            && short(&self.color, 32)
            && self.arg.as_deref().is_none_or(|a| short(a, 2048))
            && self.image.as_deref().is_none_or(valid_image)
    }
}
