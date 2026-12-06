//! GPU use and thermal-zone temperature the way Task Manager reads them: Windows performance counters, which
//! need no admin rights and work for AMD, Intel and NVIDIA alike. The parsing is plain code (tested on every
//! platform); only `Perf` talks to Windows.
use std::collections::HashMap;

/// A graphics adapter Windows lists, keyed by the LUID the GPU counters use.
#[derive(Clone, Debug, PartialEq)]
pub struct Adapter {
    pub luid: (u32, u32),
    pub name: String,
    pub nvidia: bool,
}

/// `(high, low)` LUID from a GPU Engine instance like `pid_1_luid_0x00000000_0x00014534_phys_0_eng_0_engtype_3D`.
pub fn parse_luid(instance: &str) -> Option<(u32, u32)> {
    let rest = &instance[instance.find("luid_0x")? + 7..];
    let (hi, rest) = rest.split_once("_0x")?;
    let lo: String = rest.chars().take_while(|c| c.is_ascii_hexdigit()).collect();
    Some((
        u32::from_str_radix(hi, 16).ok()?,
        u32::from_str_radix(&lo, 16).ok()?,
    ))
}

/// The engine part of an instance (`luid_…_phys_0_eng_0`), so each process's share adds up per engine.
fn engine_key(instance: &str) -> Option<&str> {
    let start = instance.find("luid_")?;
    let end = instance.find("_engtype").unwrap_or(instance.len());
    instance.get(start..end)
}

/// The adapter to show and its use in percent: the busiest one, like Task Manager's busiest engine.
/// When nothing is really busy, the NVIDIA GPU is preferred, since that's the one people think of as "the GPU".
pub fn busiest_gpu<'a>(
    samples: &[(String, f64)],
    adapters: &'a [Adapter],
) -> Option<(&'a Adapter, f64)> {
    let mut engines: HashMap<&str, f64> = HashMap::new();
    for (inst, v) in samples {
        if let Some(k) = engine_key(inst) {
            if v.is_finite() && *v > 0.0 {
                *engines.entry(k).or_default() += v;
            }
        }
    }
    let use_of = |a: &Adapter| -> f64 {
        engines
            .iter()
            .filter(|(k, _)| parse_luid(k) == Some(a.luid))
            .map(|(_, v)| *v)
            .fold(0.0, f64::max)
            .min(100.0)
    };
    let mut best: Option<(&Adapter, f64)> = None;
    for a in adapters {
        let u = use_of(a);
        if best.is_none_or(|(_, b)| u > b) {
            best = Some((a, u));
        }
    }
    let (a, u) = best?;
    let (a, u) = if u < 1.0 {
        adapters
            .iter()
            .find(|a| a.nvidia)
            .map(|n| (n, use_of(n)))
            .unwrap_or((a, u))
    } else {
        (a, u)
    };
    Some((a, (u * 10.0).round() / 10.0))
}

/// The hottest believable ACPI thermal zone, from readings in kelvin. Zero or absurd readings are dropped.
pub fn zone_celsius(kelvin: &[f64]) -> Option<f64> {
    kelvin
        .iter()
        .map(|k| k - 273.15)
        .filter(|c| c.is_finite() && (1.0..=125.0).contains(c))
        .fold(None, |m: Option<f64>, c| Some(m.map_or(c, |m| m.max(c))))
        .map(|c| (c * 10.0).round() / 10.0)
}

#[cfg(windows)]
pub use win::Perf;

#[cfg(windows)]
mod win {
    use super::Adapter;
    use windows::core::{w, PCWSTR};
    use windows::Win32::Graphics::Dxgi::{
        CreateDXGIFactory1, IDXGIFactory1, DXGI_ADAPTER_FLAG_SOFTWARE,
    };
    use windows::Win32::System::Performance::{
        PdhAddEnglishCounterW, PdhCloseQuery, PdhCollectQueryData, PdhGetFormattedCounterArrayW,
        PdhOpenQueryW, PDH_FMT, PDH_FMT_COUNTERVALUE_ITEM_W, PDH_FMT_DOUBLE, PDH_HCOUNTER,
        PDH_HQUERY, PDH_MORE_DATA,
    };

    const PDH_FMT_NOCAP100: u32 = 0x8000;
    /// New processes only appear in a wildcard query when it is rebuilt, so it is rebuilt this often (samples).
    const REBUILD_EVERY: u32 = 30;

    struct Query {
        q: PDH_HQUERY,
        gpu: Option<PDH_HCOUNTER>,
        zone: Option<PDH_HCOUNTER>,
    }

    impl Query {
        fn open() -> Option<Self> {
            let mut q = PDH_HQUERY::default();
            // SAFETY: plain out-pointer to a handle we own and close in Drop.
            if unsafe { PdhOpenQueryW(PCWSTR::null(), 0, &mut q) } != 0 {
                return None;
            }
            let add = |path: PCWSTR| {
                let mut c = PDH_HCOUNTER::default();
                // SAFETY: q is open; path is a static wide string.
                (unsafe { PdhAddEnglishCounterW(q, path, 0, &mut c) } == 0).then_some(c)
            };
            let gpu = add(w!("\\GPU Engine(*engtype_3D)\\Utilization Percentage"));
            let zone = add(w!("\\Thermal Zone Information(*)\\Temperature"));
            // SAFETY: q is open. The first collection only sets the baseline for the rate counter.
            unsafe { PdhCollectQueryData(q) };
            Some(Self { q, gpu, zone })
        }
    }

    impl Drop for Query {
        fn drop(&mut self) {
            // SAFETY: q came from PdhOpenQueryW and is closed once.
            unsafe { PdhCloseQuery(self.q) };
        }
    }

    /// Every instance of a wildcard counter with its value; None when Windows has no valid reading yet.
    fn read(c: PDH_HCOUNTER) -> Option<Vec<(String, f64)>> {
        let fmt = PDH_FMT(PDH_FMT_DOUBLE.0 | PDH_FMT_NOCAP100);
        let (mut size, mut count) = (0u32, 0u32);
        // SAFETY: a sizing call with no buffer, as the API documents.
        if unsafe { PdhGetFormattedCounterArrayW(c, fmt, &mut size, &mut count, None) }
            != PDH_MORE_DATA
        {
            return None;
        }
        // u64 storage keeps the items 8-byte aligned; the strings live in the same buffer after them.
        let mut buf = vec![0u64; (size as usize).div_ceil(8) + 1];
        let items = buf.as_mut_ptr() as *mut PDH_FMT_COUNTERVALUE_ITEM_W;
        // SAFETY: buf holds at least `size` bytes, as the sizing call asked.
        if unsafe { PdhGetFormattedCounterArrayW(c, fmt, &mut size, &mut count, Some(items)) } != 0
        {
            return None;
        }
        // SAFETY: on success the first `count` items are initialised and point into buf.
        let items = unsafe { std::slice::from_raw_parts(items, count as usize) };
        Some(
            items
                .iter()
                .filter(|i| i.FmtValue.CStatus <= 1) // PDH_CSTATUS_VALID_DATA / NEW_DATA
                .map(|i| {
                    // SAFETY: valid items carry a NUL-terminated name and a double, as asked for.
                    let name = unsafe { i.szName.to_string() }.unwrap_or_default();
                    (name, unsafe { i.FmtValue.Anonymous.doubleValue })
                })
                .collect(),
        )
    }

    /// The graphics adapters, from DXGI (the same names Task Manager shows). Software adapters are skipped.
    pub fn adapters() -> Vec<Adapter> {
        let mut out = vec![];
        // SAFETY: standard DXGI enumeration; every call is checked.
        let Ok(f) = (unsafe { CreateDXGIFactory1::<IDXGIFactory1>() }) else {
            return out;
        };
        for i in 0.. {
            let Ok(a) = (unsafe { f.EnumAdapters1(i) }) else {
                break;
            };
            let Ok(d) = (unsafe { a.GetDesc1() }) else {
                continue;
            };
            if d.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 != 0 {
                continue;
            }
            let len = d
                .Description
                .iter()
                .position(|&c| c == 0)
                .unwrap_or(d.Description.len());
            let luid = (d.AdapterLuid.HighPart as u32, d.AdapterLuid.LowPart);
            if out.iter().any(|x: &Adapter| x.luid == luid) {
                continue;
            }
            out.push(Adapter {
                luid,
                name: String::from_utf16_lossy(&d.Description[..len])
                    .trim()
                    .to_string(),
                nvidia: d.VendorId == 0x10de,
            });
        }
        out
    }

    /// Reads GPU use and thermal zones once a second.
    pub struct Perf {
        query: Option<Query>,
        ticks: u32,
        pub adapters: Vec<Adapter>,
        last_gpu: Vec<(String, f64)>,
    }

    // SAFETY: the PDH handles are only used through &mut self, from one thread at a time.
    unsafe impl Send for Perf {}

    impl Default for Perf {
        fn default() -> Self {
            Self::new()
        }
    }

    impl Perf {
        pub fn new() -> Self {
            Self {
                query: Query::open(),
                ticks: 0,
                adapters: adapters(),
                last_gpu: vec![],
            }
        }

        /// (GPU engine samples, thermal zone kelvins). Both may be empty when Windows has nothing to give.
        pub fn sample(&mut self) -> (Vec<(String, f64)>, Vec<f64>) {
            self.ticks += 1;
            if self.ticks.is_multiple_of(REBUILD_EVERY) || self.query.is_none() {
                self.query = Query::open();
                // A fresh query has no rate yet: keep showing the last GPU reading for this one tick.
                let zones = self.zones();
                return (self.last_gpu.clone(), zones);
            }
            let Some(q) = self.query.as_ref() else {
                return (vec![], vec![]);
            };
            // SAFETY: q is open.
            unsafe { PdhCollectQueryData(q.q) };
            if let Some(g) = q.gpu.and_then(read) {
                self.last_gpu = g;
            }
            (self.last_gpu.clone(), self.zones())
        }

        fn zones(&self) -> Vec<f64> {
            self.query
                .as_ref()
                .and_then(|q| q.zone)
                .and_then(read)
                .map(|v| v.into_iter().map(|(_, k)| k).collect())
                .unwrap_or_default()
        }
    }
}
