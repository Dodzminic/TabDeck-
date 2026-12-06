use tabdeck_core::collect::winperf::{busiest_gpu, parse_luid, zone_celsius, Adapter};

const AMD: (u32, u32) = (0, 0x14534);
const NV: (u32, u32) = (0, 0x2a1f0);

fn adapters() -> Vec<Adapter> {
    vec![
        Adapter {
            luid: AMD,
            name: "AMD Radeon(TM) 780M Graphics".into(),
            nvidia: false,
        },
        Adapter {
            luid: NV,
            name: "NVIDIA GeForce RTX 5050 Laptop GPU".into(),
            nvidia: true,
        },
    ]
}

fn s(i: &str, v: f64) -> (String, f64) {
    (i.to_string(), v)
}

#[test]
fn luid_is_read_from_the_counter_instance_name() {
    assert_eq!(
        parse_luid("pid_20484_luid_0x00000000_0x00014534_phys_0_eng_0_engtype_3D"),
        Some(AMD)
    );
    assert_eq!(
        parse_luid("pid_1_luid_0x00000001_0xFFFFFFFF_phys_0_eng_3_engtype_3D"),
        Some((1, 0xffff_ffff))
    );
    assert_eq!(parse_luid("_Total"), None);
}

#[test]
fn shows_the_busiest_gpu_and_adds_up_its_processes() {
    let ads = adapters();
    // The real readings from a LOQ: the AMD chip runs the desktop, the RTX sleeps.
    let samples = vec![
        s(
            "pid_20484_luid_0x00000000_0x00014534_phys_0_eng_0_engtype_3D",
            7.66,
        ),
        s(
            "pid_22888_luid_0x00000000_0x00014534_phys_0_eng_0_engtype_3D",
            0.23,
        ),
        s(
            "pid_9820_luid_0x00000000_0x00014534_phys_0_eng_0_engtype_3D",
            0.21,
        ),
        s(
            "pid_5_luid_0x00000000_0x0002a1f0_phys_0_eng_0_engtype_3D",
            0.0,
        ),
    ];
    let (a, pct) = busiest_gpu(&samples, &ads).unwrap();
    assert_eq!(a.name, "AMD Radeon(TM) 780M Graphics");
    assert!((pct - 8.1).abs() < 0.01, "{pct}");
}

#[test]
fn a_game_on_the_rtx_moves_the_reading_to_the_rtx() {
    let ads = adapters();
    let samples = vec![
        s(
            "pid_1_luid_0x00000000_0x00014534_phys_0_eng_0_engtype_3D",
            12.0,
        ),
        s(
            "pid_2_luid_0x00000000_0x0002a1f0_phys_0_eng_0_engtype_3D",
            93.5,
        ),
    ];
    let (a, pct) = busiest_gpu(&samples, &ads).unwrap();
    assert!(a.nvidia);
    assert_eq!(pct, 93.5);
}

#[test]
fn uses_the_busiest_engine_not_the_sum_of_engines_and_caps_at_100() {
    let ads = adapters();
    let samples = vec![
        s(
            "pid_1_luid_0x00000000_0x0002a1f0_phys_0_eng_0_engtype_3D",
            70.0,
        ),
        s(
            "pid_2_luid_0x00000000_0x0002a1f0_phys_0_eng_0_engtype_3D",
            50.0,
        ),
        s(
            "pid_1_luid_0x00000000_0x0002a1f0_phys_0_eng_1_engtype_3D",
            40.0,
        ),
    ];
    let (_, pct) = busiest_gpu(&samples, &ads).unwrap();
    assert_eq!(pct, 100.0);
}

#[test]
fn when_everything_is_idle_the_nvidia_gpu_is_shown() {
    let ads = adapters();
    let samples = vec![
        s(
            "pid_1_luid_0x00000000_0x00014534_phys_0_eng_0_engtype_3D",
            0.4,
        ),
        s(
            "pid_2_luid_0x00000000_0x0002a1f0_phys_0_eng_0_engtype_3D",
            0.0,
        ),
    ];
    let (a, pct) = busiest_gpu(&samples, &ads).unwrap();
    assert!(a.nvidia);
    assert_eq!(pct, 0.0);
    // No counters at all (nothing has drawn yet) still names a GPU at 0%.
    let (a, pct) = busiest_gpu(&[], &ads).unwrap();
    assert!(a.nvidia);
    assert_eq!(pct, 0.0);
}

#[test]
fn unknown_adapters_and_no_adapters_give_nothing() {
    let ads = adapters();
    let samples = vec![s(
        "pid_1_luid_0x00000000_0x00000099_phys_0_eng_0_engtype_3D",
        30.0,
    )];
    assert!(busiest_gpu(&samples, &[]).is_none());
    // An adapter Windows didn't list (e.g. the Basic Render Driver) is skipped.
    let (a, _) = busiest_gpu(&samples, &ads).unwrap();
    assert!(a.nvidia);
}

#[test]
fn thermal_zones_are_kelvin_and_the_hottest_sane_one_wins() {
    assert_eq!(zone_celsius(&[318.05]), Some(44.9));
    assert_eq!(zone_celsius(&[300.15, 330.15]), Some(57.0));
    // Zero and absurd readings are ignored, never shown.
    assert_eq!(zone_celsius(&[0.0, 273.15, 500.0]), None);
    assert_eq!(zone_celsius(&[]), None);
}
