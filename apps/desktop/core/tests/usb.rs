use tabdeck_core::usb::parse_devices;

#[test]
fn parses_adb_devices() {
    let out = "List of devices attached\nHNR10PRO123\tdevice\nEMU5554\toffline\nABC\tunauthorized\n\n* daemon started successfully\n";
    assert_eq!(parse_devices(out), vec!["HNR10PRO123".to_string()]);
    assert!(parse_devices("List of devices attached\n\n").is_empty());
}
