//! A small reader for Valve's text KeyValues format (libraryfolders.vdf, appmanifest_*.acf).

#[derive(Debug, Clone, PartialEq)]
pub enum Vdf {
    Str(String),
    Obj(Vec<(String, Vdf)>),
}

impl Vdf {
    pub fn get(&self, key: &str) -> Option<&Vdf> {
        match self {
            Vdf::Obj(items) => items
                .iter()
                .find(|(k, _)| k.eq_ignore_ascii_case(key))
                .map(|(_, v)| v),
            Vdf::Str(_) => None,
        }
    }
    pub fn str(&self, key: &str) -> Option<&str> {
        match self.get(key)? {
            Vdf::Str(s) => Some(s),
            Vdf::Obj(_) => None,
        }
    }
    pub fn entries(&self) -> &[(String, Vdf)] {
        match self {
            Vdf::Obj(items) => items,
            Vdf::Str(_) => &[],
        }
    }
}

enum Tok {
    S(String),
    Open,
    Close,
}

fn tokens(text: &str) -> Vec<Tok> {
    let mut out = vec![];
    let mut it = text.chars().peekable();
    while let Some(c) = it.next() {
        match c {
            '{' => out.push(Tok::Open),
            '}' => out.push(Tok::Close),
            '"' => {
                let mut s = String::new();
                while let Some(c) = it.next() {
                    match c {
                        '"' => break,
                        '\\' => match it.next() {
                            Some('n') => s.push('\n'),
                            Some('t') => s.push('\t'),
                            Some(o) => s.push(o),
                            None => break,
                        },
                        o => s.push(o),
                    }
                }
                out.push(Tok::S(s));
            }
            '/' if it.peek() == Some(&'/') => {
                for c in it.by_ref() {
                    if c == '\n' {
                        break;
                    }
                }
            }
            c if c.is_whitespace() => {}
            c => {
                // Unquoted token.
                let mut s = String::from(c);
                while let Some(&n) = it.peek() {
                    if n.is_whitespace() || n == '{' || n == '}' || n == '"' {
                        break;
                    }
                    s.push(n);
                    it.next();
                }
                out.push(Tok::S(s));
            }
        }
    }
    out
}

/// Parses a document into one object holding its top-level keys. Malformed input gives whatever parsed cleanly.
pub fn parse(text: &str) -> Vdf {
    fn obj(toks: &mut std::iter::Peekable<std::vec::IntoIter<Tok>>, depth: usize) -> Vdf {
        let mut items = vec![];
        while let Some(t) = toks.next() {
            match t {
                Tok::Close => break,
                Tok::Open => {
                    let _ = obj(toks, depth + 1);
                }
                Tok::S(key) => match toks.next() {
                    Some(Tok::S(v)) => items.push((key, Vdf::Str(v))),
                    Some(Tok::Open) if depth < 32 => items.push((key, obj(toks, depth + 1))),
                    _ => break,
                },
            }
        }
        Vdf::Obj(items)
    }
    obj(&mut tokens(text).into_iter().peekable(), 0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_nested_and_escaped() {
        let v = parse("\"A\" { \"path\" \"C:\\\\Steam\" \"n\" { \"x\" \"1\" } // note\n }");
        let a = v.get("a").unwrap();
        assert_eq!(a.str("path"), Some(r"C:\Steam"));
        assert_eq!(a.get("n").unwrap().str("x"), Some("1"));
        assert_eq!(parse("\"broken\" {").get("broken"), Some(&Vdf::Obj(vec![])));
    }
}
