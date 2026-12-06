//! Claude Code activity from its local session logs (`~/.claude/projects/<project>/<session>.jsonl`).
//! Only token counts, the model, project folder name and session title are read. Nothing is sent anywhere else.
use crate::protocol::Claude;
use chrono::{DateTime, Duration, DurationRound, FixedOffset, SecondsFormat, Utc};
use serde_json::Value;
use std::{
    collections::{HashMap, HashSet},
    io::{Read, Seek, SeekFrom},
    path::{Path, PathBuf},
    time::SystemTime,
};

/// How much of the newest session is read to find its title, model and project.
pub const TAIL_BYTES: usize = 256 * 1024;
/// A session counts as working if its log changed this recently.
const WORKING_WITHIN: i64 = 20;
const BLOCK_HOURS: i64 = 5;
const KEEP_HOURS: i64 = 30;
/// The most read from one log the first time it's seen.
const FIRST_READ_MAX: u64 = 64 * 1024 * 1024;

/// The last `max` bytes of a file, starting at a whole line.
pub fn read_tail(path: &Path, max: usize) -> std::io::Result<String> {
    let mut f = std::fs::File::open(path)?;
    let len = f.metadata()?.len();
    let start = len.saturating_sub(max as u64);
    f.seek(SeekFrom::Start(start))?;
    let mut buf = Vec::with_capacity((len - start) as usize);
    f.take(max as u64).read_to_end(&mut buf)?;
    let mut text = String::from_utf8_lossy(&buf).into_owned();
    if start > 0 {
        text = text
            .split_once('\n')
            .map(|(_, rest)| rest.to_string())
            .unwrap_or_default();
    }
    Ok(text)
}

#[derive(Default)]
struct FileState {
    offset: u64,
    partial: String,
}

pub struct ClaudeWatcher {
    dir: PathBuf,
    files: HashMap<PathBuf, FileState>,
    seen: HashSet<String>,
    /// (time, tokens) for each counted message in the last `KEEP_HOURS`.
    events: Vec<(DateTime<Utc>, u64)>,
}

/// `~/.claude/projects` (or `%USERPROFILE%\.claude\projects`).
pub fn default_dir() -> PathBuf {
    let home = std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(PathBuf::from)
        .unwrap_or_default();
    home.join(".claude").join("projects")
}

/// Every project folder that has Claude Code sessions, from the `cwd` recorded in each project's newest log.
pub fn project_dirs(dir: &Path) -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = vec![];
    let Ok(rd) = std::fs::read_dir(dir) else {
        return out;
    };
    for e in rd.flatten() {
        let newest = std::fs::read_dir(e.path())
            .into_iter()
            .flatten()
            .flatten()
            .filter(|f| f.path().extension().is_some_and(|x| x == "jsonl"))
            .max_by_key(|f| f.metadata().and_then(|m| m.modified()).ok());
        let Some(f) = newest else { continue };
        let cwd = read_tail(&f.path(), 64 * 1024)
            .unwrap_or_default()
            .lines()
            .rev()
            .filter_map(|l| serde_json::from_str::<Value>(l).ok())
            .find_map(|v| v["cwd"].as_str().map(PathBuf::from));
        if let Some(c) = cwd.filter(|c| c.is_dir() && !out.contains(c)) {
            out.push(c);
        }
    }
    out
}

fn text_of(content: &Value) -> Option<String> {
    match content {
        Value::String(s) => Some(s.clone()),
        Value::Array(parts) => {
            if parts.iter().any(|p| p["type"] == "tool_result") {
                return None;
            }
            let t: Vec<&str> = parts
                .iter()
                .filter(|p| p["type"] == "text")
                .filter_map(|p| p["text"].as_str())
                .collect();
            (!t.is_empty()).then(|| t.join(" "))
        }
        _ => None,
    }
}

fn one_line(s: &str, max: usize) -> String {
    let s = s.split_whitespace().collect::<Vec<_>>().join(" ");
    if s.chars().count() > max {
        format!(
            "{}…",
            s.chars().take(max - 1).collect::<String>().trim_end()
        )
    } else {
        s
    }
}

fn tokens(usage: &Value) -> Option<u64> {
    let u = usage.as_object()?;
    let n = |k: &str| u.get(k).and_then(Value::as_u64).unwrap_or(0);
    // Cache reads are re-used context, not new work, so they are left out.
    Some(n("input_tokens") + n("output_tokens") + n("cache_creation_input_tokens"))
}

fn sessions(dir: &Path) -> Vec<(PathBuf, SystemTime, u64)> {
    let mut out = vec![];
    let mut visit = |d: &Path| {
        if let Ok(rd) = std::fs::read_dir(d) {
            for e in rd.flatten() {
                let p = e.path();
                if p.extension().is_some_and(|x| x == "jsonl") {
                    // Ask the file itself: on Windows a directory listing's size can lag while Claude Code has the log open.
                    if let Ok(m) = std::fs::metadata(&p) {
                        out.push((p, m.modified().unwrap_or(SystemTime::UNIX_EPOCH), m.len()));
                    }
                }
            }
        }
    };
    visit(dir);
    if let Ok(rd) = std::fs::read_dir(dir) {
        for e in rd.flatten() {
            if e.file_type().is_ok_and(|t| t.is_dir()) {
                visit(&e.path());
            }
        }
    }
    out
}

impl ClaudeWatcher {
    pub fn new(dir: impl Into<PathBuf>) -> Self {
        Self {
            dir: dir.into(),
            files: HashMap::new(),
            seen: HashSet::new(),
            events: vec![],
        }
    }

    pub fn poll(&mut self) -> Option<Claude> {
        self.poll_at(Utc::now().with_timezone(&chrono::Local).fixed_offset())
    }

    /// Reads new log lines and summarises. `None` when Claude Code has no logs on this computer.
    pub fn poll_at(&mut self, now: DateTime<FixedOffset>) -> Option<Claude> {
        if !self.dir.is_dir() {
            return None;
        }
        let now_utc = now.with_timezone(&Utc);
        let keep_from = now_utc - Duration::hours(KEEP_HOURS);
        let all = sessions(&self.dir);
        for (path, mtime, len) in &all {
            if DateTime::<Utc>::from(*mtime) >= keep_from || self.files.contains_key(path) {
                self.ingest(path, *len);
            }
        }
        self.events.retain(|(t, _)| *t >= keep_from);
        let (newest, mtime, _) = all.iter().max_by_key(|(_, m, _)| *m)?;
        let mut c = self.session(newest);
        c.working = (now_utc - DateTime::<Utc>::from(*mtime)).num_seconds() < WORKING_WITHIN;
        let today = now.date_naive();
        c.tokens_today = self
            .events
            .iter()
            .filter(|(t, _)| t.with_timezone(now.offset()).date_naive() == today)
            .map(|(_, n)| n)
            .sum();
        let (block, resets) = self.block(now_utc);
        c.block_tokens = block;
        c.block_resets_at = resets.map(|r| r.to_rfc3339_opts(SecondsFormat::Secs, true));
        Some(c)
    }

    fn ingest(&mut self, path: &Path, len: u64) {
        let st = self.files.entry(path.to_path_buf()).or_default();
        if len < st.offset {
            *st = FileState::default();
        }
        if len == st.offset {
            return;
        }
        let Ok(mut f) = std::fs::File::open(path) else {
            return;
        };
        let mut skip_first = false;
        if st.offset == 0 && len > FIRST_READ_MAX {
            st.offset = len - FIRST_READ_MAX;
            skip_first = true;
        }
        if f.seek(SeekFrom::Start(st.offset)).is_err() {
            return;
        }
        let mut buf = Vec::new();
        if f.take(len - st.offset).read_to_end(&mut buf).is_err() {
            return;
        }
        st.offset += buf.len() as u64;
        let mut text = std::mem::take(&mut st.partial);
        text.push_str(&String::from_utf8_lossy(&buf));
        let complete = text.ends_with('\n');
        let mut lines: Vec<&str> = text.split('\n').collect();
        let rest = if complete {
            String::new()
        } else {
            lines.pop().unwrap_or_default().to_string()
        };
        if skip_first && !lines.is_empty() {
            lines.remove(0);
        }
        let mut new = vec![];
        for line in lines {
            let Ok(v) = serde_json::from_str::<Value>(line) else {
                continue;
            };
            if v["type"] != "assistant" {
                continue;
            }
            let Some(n) = tokens(&v["message"]["usage"]) else {
                continue;
            };
            let Some(ts) = v["timestamp"]
                .as_str()
                .and_then(|t| DateTime::parse_from_rfc3339(t).ok())
            else {
                continue;
            };
            let key = match (v["message"]["id"].as_str(), v["requestId"].as_str()) {
                (Some(m), Some(r)) => format!("{m}:{r}"),
                (Some(m), None) => m.to_string(),
                _ => v["uuid"]
                    .as_str()
                    .map(str::to_string)
                    .unwrap_or_else(|| line.to_string()),
            };
            new.push((key, ts.with_timezone(&Utc), n));
        }
        if let Some(st) = self.files.get_mut(path) {
            st.partial = rest;
        }
        for (key, ts, n) in new {
            if self.seen.insert(key) {
                self.events.push((ts, n));
            }
        }
    }

    /// Usage windows: a block starts at the hour of the first message after the previous block ended, and resets
    /// 5 hours later.
    fn block(&self, now: DateTime<Utc>) -> (u64, Option<DateTime<Utc>>) {
        let mut ev = self.events.clone();
        ev.sort_by_key(|(t, _)| *t);
        let span = Duration::hours(BLOCK_HOURS);
        let mut start: Option<DateTime<Utc>> = None;
        let mut sum = 0;
        for (t, n) in ev {
            if start.is_none_or(|s| t >= s + span) {
                start = Some(t.duration_trunc(Duration::hours(1)).unwrap_or(t));
                sum = 0;
            }
            sum += n;
        }
        match start {
            Some(s) if now < s + span => (sum, Some(s + span)),
            _ => (0, None),
        }
    }

    fn session(&self, path: &Path) -> Claude {
        let mut c = Claude {
            working: false,
            project: String::new(),
            title: String::new(),
            model: None,
            tokens_today: 0,
            block_tokens: 0,
            block_resets_at: None,
        };
        let mut summary = None;
        let mut prompt = None;
        for line in read_tail(path, TAIL_BYTES).unwrap_or_default().lines() {
            let Ok(v) = serde_json::from_str::<Value>(line) else {
                continue;
            };
            if let Some(cwd) = v["cwd"].as_str() {
                c.project = cwd
                    .trim_end_matches(['/', '\\'])
                    .rsplit(['/', '\\'])
                    .next()
                    .unwrap_or_default()
                    .to_string();
            }
            match v["type"].as_str() {
                Some("summary") => summary = v["summary"].as_str().map(str::to_string).or(summary),
                Some("user") => {
                    if let Some(t) = text_of(&v["message"]["content"]) {
                        let t = t.trim();
                        if !t.is_empty() && !t.starts_with('<') && !t.starts_with("Caveat:") {
                            prompt = Some(t.to_string());
                        }
                    }
                }
                Some("assistant") => {
                    if let Some(m) = v["message"]["model"]
                        .as_str()
                        .filter(|m| !m.starts_with('<'))
                    {
                        c.model = Some(m.to_string());
                    }
                }
                _ => {}
            }
        }
        c.title = one_line(&summary.or(prompt).unwrap_or_default(), 120);
        c
    }
}
