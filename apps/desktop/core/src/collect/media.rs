//! What's playing, from Windows' media controls (Spotify, browsers, most players). `None` elsewhere or when idle.
use crate::protocol::Media;

#[cfg(windows)]
pub fn now_playing() -> Option<Media> {
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSessionManager as Manager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
    };
    let session = Manager::RequestAsync()
        .ok()?
        .join()
        .ok()?
        .GetCurrentSession()
        .ok()?;
    let props = session.TryGetMediaPropertiesAsync().ok()?.join().ok()?;
    let title = props.Title().ok()?.to_string_lossy();
    if title.is_empty() {
        return None;
    }
    let artist = props
        .Artist()
        .map(|a| a.to_string_lossy())
        .unwrap_or_default();
    let playing = session
        .GetPlaybackInfo()
        .ok()
        .and_then(|p| p.PlaybackStatus().ok())
        .is_some_and(|s| s == Status::Playing);
    let tl = session.GetTimelineProperties().ok();
    // TimeSpan is in 100 ns units.
    let secs = |d: Option<windows::Foundation::TimeSpan>| {
        d.map(|t| t.duration as f64 / 1e7).unwrap_or(0.0).max(0.0)
    };
    let position = secs(tl.as_ref().and_then(|t| t.Position().ok()));
    let duration = secs(tl.as_ref().and_then(|t| t.EndTime().ok()));
    Some(Media {
        title,
        artist,
        artwork_data_url: None,
        playing,
        position: position.min(duration.max(position)),
        duration,
    })
}

#[cfg(not(windows))]
pub fn now_playing() -> Option<Media> {
    None
}
