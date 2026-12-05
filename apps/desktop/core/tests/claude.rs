use chrono::{DateTime, Duration, FixedOffset, TimeZone, Utc};
use serde_json::json;
use std::{io::Write, path::Path};
use tabdeck_core::collect::claude::{read_tail, ClaudeWatcher, TAIL_BYTES};

fn at(s: &str) -> DateTime<FixedOffset> {
    DateTime::parse_from_rfc3339(s).unwrap()
}

fn user(ts: &str, text: &str) -> String {
    json!({"type":"user","cwd":"C:\\Users\\me\\Projects\\tabdeck","timestamp":ts,"message":{"role":"user","content":text}}).to_string()
}

fn assistant(ts: &str, id: &str, input: u64, output: u64) -> String {
    json!({"type":"assistant","cwd":"C:\\Users\\me\\Projects\\tabdeck","timestamp":ts,"requestId":format!("req_{id}"),
        "message":{"id":format!("msg_{id}"),"model":"claude-test-model","role":"assistant","content":[{"type":"text","text":"ok"}],
        "usage":{"input_tokens":input,"output_tokens":output,"cache_creation_input_tokens":0,"cache_read_input_tokens":99999}}}).to_string()
}

fn write(path: &Path, lines: &[String]) {
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(path, lines.join("\n") + "\n").unwrap();
}

/// The file's modification time, as the watcher sees it.
fn mtime(path: &Path) -> DateTime<FixedOffset> {
    DateTime::<Utc>::from(std::fs::metadata(path).unwrap().modified().unwrap()).fixed_offset()
}

#[test]
fn claude_none_without_dir() {
    let mut w = ClaudeWatcher::new("/no/such/claude/projects");
    assert_eq!(w.poll_at(at("2026-12-05T12:00:00Z")), None);
}

#[test]
fn claude_newest_session_and_working_flag() {
    let tmp = tempfile::tempdir().unwrap();
    let old = tmp.path().join("C--old/aaa.jsonl");
    write(&old, &[user("2026-12-05T09:00:00Z", "Old task")]);
    std::thread::sleep(std::time::Duration::from_millis(30));
    let new = tmp.path().join("C--Users-me-Projects-tabdeck/bbb.jsonl");
    write(
        &new,
        &[
            user("2026-12-05T10:00:00Z", "Build the StandBy clock"),
            assistant("2026-12-05T10:00:05Z", "1", 100, 50),
            r#"{"type":"summary","summary":"StandBy clock styles"}"#.into(),
        ],
    );
    let mut w = ClaudeWatcher::new(tmp.path());
    let t = mtime(&new);
    let c = w.poll_at(t + Duration::seconds(3)).unwrap();
    assert!(c.working);
    assert_eq!(c.project, "tabdeck");
    assert_eq!(c.title, "StandBy clock styles");
    assert_eq!(c.model.as_deref(), Some("claude-test-model"));
    let c = w.poll_at(t + Duration::seconds(120)).unwrap();
    assert!(!c.working);
}

#[test]
fn claude_skips_bad_lines_and_counts_each_message_once() {
    let tmp = tempfile::tempdir().unwrap();
    let f = tmp.path().join("p/s.jsonl");
    write(
        &f,
        &[
            "garbage {".into(),
            user("2026-12-05T10:00:00Z", "Hello"),
            assistant("2026-12-05T10:00:01Z", "1", 100, 50),
            assistant("2026-12-05T10:00:01Z", "1", 100, 50), // the same message logged twice
            "{\"type\":\"assistant\",\"message\":{\"usage\":\"nope\"}}".into(),
            assistant("2026-12-05T10:00:09Z", "2", 10, 5),
        ],
    );
    let mut w = ClaudeWatcher::new(tmp.path());
    let c = w.poll_at(at("2026-12-05T10:30:00Z")).unwrap();
    // input + output; cache reads are not counted.
    assert_eq!(c.tokens_today, 165);
    assert_eq!(c.title, "Hello");
    // New lines appended later are picked up without double counting the old ones.
    let mut file = std::fs::OpenOptions::new().append(true).open(&f).unwrap();
    writeln!(file, "{}", assistant("2026-12-05T10:05:00Z", "3", 1, 1)).unwrap();
    assert_eq!(
        w.poll_at(at("2026-12-05T10:30:00Z")).unwrap().tokens_today,
        167
    );
}

#[test]
fn claude_tokens_today_use_the_local_day() {
    let tmp = tempfile::tempdir().unwrap();
    write(
        &tmp.path().join("p/s.jsonl"),
        &[
            assistant("2026-12-04T15:30:00Z", "y", 1000, 0), // 23:30 on the 4th in UTC+8
            assistant("2026-12-04T16:30:00Z", "t", 7, 0),    // 00:30 on the 5th in UTC+8
        ],
    );
    let mut w = ClaudeWatcher::new(tmp.path());
    let plus8 = FixedOffset::east_opt(8 * 3600).unwrap();
    let now = plus8.with_ymd_and_hms(2026, 12, 5, 9, 0, 0).unwrap();
    assert_eq!(w.poll_at(now).unwrap().tokens_today, 7);
}

#[test]
fn claude_block_reset_is_start_plus_5h() {
    let tmp = tempfile::tempdir().unwrap();
    write(
        &tmp.path().join("p/s.jsonl"),
        &[
            assistant("2026-12-05T10:15:00Z", "a", 10, 0),
            assistant("2026-12-05T11:00:00Z", "b", 20, 0),
            assistant("2026-12-05T14:59:00Z", "c", 30, 0),
        ],
    );
    let mut w = ClaudeWatcher::new(tmp.path());
    let c = w.poll_at(at("2026-12-05T14:59:30Z")).unwrap();
    assert_eq!(c.block_resets_at.as_deref(), Some("2026-12-05T15:00:00Z"));
    assert_eq!(c.block_tokens, 60);
    // After the block ends with no new messages, there is no active block.
    let c = w.poll_at(at("2026-12-05T15:10:00Z")).unwrap();
    assert_eq!(c.block_resets_at, None);
    assert_eq!(c.block_tokens, 0);
}

#[test]
fn claude_new_block_starts_after_the_old_one_ends() {
    let tmp = tempfile::tempdir().unwrap();
    write(
        &tmp.path().join("p/s.jsonl"),
        &[
            assistant("2026-12-05T10:15:00Z", "a", 10, 0),
            assistant("2026-12-05T16:20:00Z", "b", 5, 0),
        ],
    );
    let mut w = ClaudeWatcher::new(tmp.path());
    let c = w.poll_at(at("2026-12-05T16:30:00Z")).unwrap();
    assert_eq!(c.block_resets_at.as_deref(), Some("2026-12-05T21:00:00Z"));
    assert_eq!(c.block_tokens, 5);
}

#[test]
fn claude_reads_only_tail_256kb() {
    let tmp = tempfile::tempdir().unwrap();
    let f = tmp.path().join("big.jsonl");
    let mut lines = vec![r#"{"type":"summary","summary":"OLD TITLE"}"#.to_string()];
    let pad = assistant("2026-12-05T10:00:00Z", "pad", 1, 1);
    while lines.iter().map(|l| l.len() + 1).sum::<usize>() < 3 * TAIL_BYTES {
        lines.push(pad.clone());
    }
    lines.push(user("2026-12-05T11:00:00Z", "Latest request"));
    write(&f, &lines);
    let tail = read_tail(&f, TAIL_BYTES).unwrap();
    assert!(tail.len() <= TAIL_BYTES);
    assert!(!tail.contains("OLD TITLE"));
    // Starts at a whole line.
    assert!(tail.starts_with('{'));
    assert!(tail.trim_end().ends_with('}'));
}
