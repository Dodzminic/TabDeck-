//! CPU, memory, disk, network, GPU and temperature readings. Anything unavailable is `None`.
//! On Windows, GPU use and temperature come from the same performance counters Task Manager uses.
use crate::protocol::Stats;
use std::time::Instant;
use sysinfo::{Components, Disks, Networks, System};

pub struct StatsCollector {
    sys: Option<System>,
    nets: Option<Networks>,
    disks: Option<Disks>,
    comps: Option<Components>,
    last: Instant,
    nvml: Option<nvml_wrapper::Nvml>,
    #[cfg(windows)]
    perf: super::winperf::Perf,
}

fn pct(v: f64) -> Option<f64> {
    v.is_finite()
        .then(|| (v.clamp(0.0, 100.0) * 10.0).round() / 10.0)
}

impl Default for StatsCollector {
    fn default() -> Self {
        Self::new()
    }
}

/// NVIDIA's management library, from the usual search path or the driver's own folders.
fn open_nvml() -> Option<nvml_wrapper::Nvml> {
    if let Ok(n) = nvml_wrapper::Nvml::init() {
        return Some(n);
    }
    #[cfg(windows)]
    {
        let sys = std::env::var_os("SystemRoot")
            .map(|r| std::path::PathBuf::from(r).join(r"System32\nvml.dll"));
        let pf = std::env::var_os("ProgramFiles")
            .map(|p| std::path::PathBuf::from(p).join(r"NVIDIA Corporation\NVSMI\nvml.dll"));
        for p in [sys, pf].into_iter().flatten().filter(|p| p.is_file()) {
            if let Ok(n) = nvml_wrapper::Nvml::builder().lib_path(p.as_os_str()).init() {
                return Some(n);
            }
        }
    }
    None
}

impl StatsCollector {
    pub fn new() -> Self {
        let mut sys = System::new().ok();
        if let Some(s) = sys.as_mut() {
            s.refresh_cpu_all();
            s.refresh_memory();
        }
        Self {
            sys,
            nets: Networks::new_with_refreshed_list().ok(),
            disks: Disks::new_with_refreshed_list().ok(),
            comps: Components::new_with_refreshed_list().ok(),
            last: Instant::now(),
            nvml: open_nvml(),
            #[cfg(windows)]
            perf: super::winperf::Perf::new(),
        }
    }

    /// Takes a reading. Call about once a second; rates are per second since the last call.
    pub fn sample(&mut self) -> Stats {
        let secs = self.last.elapsed().as_secs_f64().max(0.001);
        self.last = Instant::now();
        let (mut cpu, mut ram, mut cpu_name) = (None, None, None);
        if let Some(sys) = self.sys.as_mut() {
            sys.refresh_cpu_all();
            sys.refresh_memory();
            cpu = pct(sys.global_cpu_usage() as f64);
            let total = sys.total_memory() as f64;
            ram = (total > 0.0)
                .then(|| pct(sys.used_memory() as f64 / total * 100.0))
                .flatten();
            cpu_name = sys
                .cpus()
                .first()
                .map(|c| c.brand().trim().to_string())
                .filter(|s| !s.is_empty());
        }
        let (net_down, net_up) = match self.nets.as_mut() {
            Some(nets) => {
                nets.refresh(true);
                let (d, u) = nets.iter().fold((0u64, 0u64), |(d, u), (_, n)| {
                    (d + n.received(), u + n.transmitted())
                });
                (
                    Some((d as f64 / secs).round()),
                    Some((u as f64 / secs).round()),
                )
            }
            None => (None, None),
        };
        let disk = self.disks.as_mut().and_then(|disks| {
            disks.refresh(true);
            let d = disks
                .iter()
                .find(|d| {
                    let m = d.mount_point().to_string_lossy();
                    m == "/" || m.eq_ignore_ascii_case("C:\\")
                })
                .or_else(|| disks.iter().next())?;
            (d.total_space() > 0)
                .then(|| {
                    pct(
                        (d.total_space() - d.available_space()) as f64 / d.total_space() as f64
                            * 100.0,
                    )
                })
                .flatten()
        });
        let cpu_temp = self.comps.as_mut().and_then(|comps| {
            comps.refresh(true);
            comps
                .iter()
                .filter(|c| {
                    let l = c.label().to_lowercase();
                    l.contains("cpu")
                        || l.contains("package")
                        || l.contains("tctl")
                        || l.contains("core")
                })
                .filter_map(|c| c.temperature())
                .map(f64::from)
                .filter(|t| (1.0..=125.0).contains(t))
                .fold(None, |m: Option<f64>, t| Some(m.map_or(t, |m| m.max(t))))
        });

        #[cfg(windows)]
        let (gpu, gpu_temp, gpu_name, cpu_temp) = {
            let (engines, zones) = self.perf.sample();
            let cpu_temp = cpu_temp.or_else(|| super::winperf::zone_celsius(&zones));
            match super::winperf::busiest_gpu(&engines, &self.perf.adapters) {
                Some((a, use_pct)) => {
                    // NVML gives the NVIDIA GPU's own temperature; other GPUs have none we can read.
                    let temp = if a.nvidia { self.gpu().1 } else { None };
                    (Some(use_pct), temp, Some(a.name.clone()), cpu_temp)
                }
                None => {
                    let (g, t, n) = self.gpu();
                    (g, t, n, cpu_temp)
                }
            }
        };
        #[cfg(not(windows))]
        let (gpu, gpu_temp, gpu_name) = self.gpu();
        Stats {
            cpu,
            gpu,
            ram,
            cpu_temp: cpu_temp.map(|t| t.round()),
            gpu_temp,
            net_down,
            net_up,
            disk,
            fan_rpm: None,
            cpu_name,
            gpu_name,
        }
    }

    fn gpu(&self) -> (Option<f64>, Option<f64>, Option<String>) {
        use nvml_wrapper::enum_wrappers::device::TemperatureSensor;
        let Some(dev) = self.nvml.as_ref().and_then(|n| n.device_by_index(0).ok()) else {
            return (None, None, None);
        };
        (
            dev.utilization_rates().ok().and_then(|u| pct(u.gpu as f64)),
            dev.temperature(TemperatureSensor::Gpu)
                .ok()
                .map(f64::from)
                .filter(|t| (1.0..=125.0).contains(t)),
            dev.name().ok(),
        )
    }
}
