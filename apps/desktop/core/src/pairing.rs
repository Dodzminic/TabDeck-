//! One-time pairing codes: 6 digits, valid for 2 minutes, dead after 5 wrong tries.
use rand::RngExt;
use std::time::{Duration, Instant};

pub const PAIR_TTL: Duration = Duration::from_secs(120);
pub const MAX_WRONG: u8 = 5;

pub fn new_pairing_code() -> String {
    format!("{:06}", rand::rng().random_range(0..1_000_000u32))
}

#[derive(Debug)]
struct Pending {
    code: String,
    expires: Instant,
    wrong: u8,
}

#[derive(Debug, Default)]
pub struct Pairer {
    pending: Option<Pending>,
}

impl Pairer {
    /// Starts a new pairing window; any earlier code stops working.
    pub fn start(&mut self, now: Instant, ttl: Duration) -> String {
        let code = new_pairing_code();
        self.pending = Some(Pending {
            code: code.clone(),
            expires: now + ttl,
            wrong: 0,
        });
        code
    }

    /// True once for the right code inside its window. Wrong tries count towards the limit.
    pub fn redeem(&mut self, code: &str, now: Instant) -> bool {
        let Some(p) = self.pending.as_mut() else {
            return false;
        };
        if now >= p.expires {
            self.pending = None;
            return false;
        }
        if same(p.code.as_bytes(), code.as_bytes()) {
            self.pending = None;
            return true;
        }
        p.wrong += 1;
        if p.wrong >= MAX_WRONG {
            self.pending = None;
        }
        false
    }

    /// The live code and the time left, for the tray window.
    pub fn active(&self, now: Instant) -> Option<(String, Duration)> {
        self.pending
            .as_ref()
            .filter(|p| now < p.expires)
            .map(|p| (p.code.clone(), p.expires - now))
    }

    pub fn cancel(&mut self) {
        self.pending = None;
    }
}

/// Comparison that takes the same time whatever the input.
fn same(a: &[u8], b: &[u8]) -> bool {
    a.len() == b.len() && a.iter().zip(b).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn codes_are_six_digits() {
        for _ in 0..200 {
            let c = new_pairing_code();
            assert!(c.len() == 6 && c.bytes().all(|b| b.is_ascii_digit()), "{c}");
        }
    }

    #[test]
    fn code_works_once_and_expires() {
        let t0 = Instant::now();
        let mut p = Pairer::default();
        let code = p.start(t0, PAIR_TTL);
        assert!(p.active(t0).is_some());
        assert!(p.redeem(&code, t0 + Duration::from_secs(60)));
        assert!(!p.redeem(&code, t0 + Duration::from_secs(61)));
        let code = p.start(t0, PAIR_TTL);
        assert!(!p.redeem(&code, t0 + PAIR_TTL));
        assert!(p.active(t0 + PAIR_TTL).is_none());
    }

    #[test]
    fn a_new_code_replaces_the_old_one() {
        let t0 = Instant::now();
        let mut p = Pairer::default();
        let a = p.start(t0, PAIR_TTL);
        let b = p.start(t0, PAIR_TTL);
        if a != b {
            assert!(!p.redeem(&a, t0));
        }
        assert!(p.redeem(&b, t0));
    }
}
