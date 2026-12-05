use tabdeck_core::collect::stats::StatsCollector;

#[test]
fn stats_values_in_range_or_none() {
    let mut c = StatsCollector::new();
    std::thread::sleep(std::time::Duration::from_millis(300));
    let s = c.sample();
    for (name, v) in [
        ("cpu", s.cpu),
        ("gpu", s.gpu),
        ("ram", s.ram),
        ("disk", s.disk),
    ] {
        if let Some(v) = v {
            assert!((0.0..=100.0).contains(&v), "{name} = {v}");
        }
    }
    for (name, v) in [
        ("netDown", s.net_down),
        ("netUp", s.net_up),
        ("fanRpm", s.fan_rpm),
    ] {
        if let Some(v) = v {
            assert!(v >= 0.0 && v.is_finite(), "{name} = {v}");
        }
    }
    for (name, v) in [("cpuTemp", s.cpu_temp), ("gpuTemp", s.gpu_temp)] {
        if let Some(v) = v {
            assert!((1.0..=125.0).contains(&v), "{name} = {v}");
        }
    }
    // This machine has a CPU and memory, so those are known.
    assert!(s.cpu.is_some() && s.ram.is_some());
}
