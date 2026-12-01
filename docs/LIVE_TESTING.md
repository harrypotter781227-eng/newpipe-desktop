# Live-service / Windows release checklist

The automated suite uses deterministic fixtures because the development sandbox cannot contact PeerTube hosts. Do not treat fixture tests as proof of a public instance's current availability. Perform these checks on an ordinary network and a Windows machine before publishing a release.

## Source and connection checks

- [ ] Fresh profile starts in **YouTube · Offline demo**, without contacting PeerTube.
- [ ] Select **PeerTube · Live** from the source selector; confirm results are genuinely from the chosen instance, not the eight demo cards.
- [ ] Check **TILvids** (`https://tilvids.com`) and **Framatube** (`https://framatube.org`) separately.
- [ ] Verify recent and trending views; inspect API requests to confirm local-instance scope and `nsfw=false`.
- [ ] Search a known local title, Unicode terms, and text containing `&`; verify query encoding and relevant results.
- [ ] Test no results, additional pages, and a new search while an old request is still pending.
- [ ] Disconnect the network. Confirm loading ends in an actionable error, retry works after reconnection, and the offline-demo option remains available.
- [ ] Restart and verify the source/instance choice persists. Selecting the demo must not silently show live results.

## Actual stream checks

- [ ] Open a video that exposes a progressive MP4 with both audio and video. Confirm the selected creator's actual footage/audio plays, seeks, pauses, and reaches the end.
- [ ] Open an **HLS-only** video and verify real playback, audio, seeking, and adaptive quality. The automated invalid-manifest test does not verify actual demuxing/stream playback.
- [ ] Switch available MP4 qualities and the HLS option where both are offered.
- [ ] Test removed/private/unplayable videos and an interrupted stream. Confirm meaningful errors and successful retry when possible.
- [ ] Confirm no live playback failure ever opens the bundled Big Buck Bunny sample.
- [ ] Test picture-in-picture in the packaged app.
- [ ] Close a playing HLS video and navigate quickly between videos; check that playback/network activity from the previous selection stops.
- [ ] Verify descriptions/licenses match the API, and that no expiring stream URLs appear in a library export.
- [ ] Verify requests do not enable P2P/WebTorrent sharing or forward app referrer URLs.

## Library and downloads

- [ ] Save a live video to Watch later and a playlist, switch to the demo, restart, then replay the saved live entry. It must resolve fresh details from its recorded instance.
- [ ] Confirm playlist order is preserved and demo/live entries can coexist.
- [ ] Enqueue a live video, start a demo video, and advance to the live entry; then test the opposite direction and autoplay.
- [ ] Subscribe to two creators with matching display names on different instances; ensure identity keys distinguish them.
- [ ] Confirm subscription feeds are clearly local/discovered records, not advertised as a synchronized remote account feed.
- [ ] Click a live video's **Downloads unavailable** action. No unrelated sample or false completed download should appear.
- [ ] Download the demo clip and confirm a playable file is written.

## Packaged Windows checks

- [ ] Download/build the unsigned installer, install to a custom path, and launch using the desktop shortcut.
- [ ] Verify the app icon, minimize/maximize/restore/close, minimum size, window dragging, and keyboard search.
- [ ] Test live API access through Electron's native bridge, including timeouts and offline recovery.
- [ ] Verify MP4 and HLS playback under the production CSP (not only the Vite dev server).
- [ ] Inspect logs for blocked worker/media requests or CSP regressions.
- [ ] Confirm unknown navigation/new windows, permission prompts, arbitrary API hosts, and malformed IPC operations are blocked.
- [ ] Verify library persistence, JSON export, uninstall/reinstall expectations, and no app data outside the expected profile/download locations.
- [ ] Replace or license prototype photography, review trademark naming, retain third-party notices, and sign a release installer.

## API reference

Implementation was checked against the PeerTube OpenAPI contract in [Chocobozzz/PeerTube](https://github.com/Chocobozzz/PeerTube/blob/develop/support/doc/api/openapi.yaml):

- `GET /api/v1/videos` for recent/trending records.
- `GET /api/v1/search/videos` for local-instance video searches.
- `GET /api/v1/videos/{uuid}` for progressive `files` and HLS `streamingPlaylists`.

HLS playlist `files` can be fragmented or video-only; they must not be presented as standalone progressive MP4 downloads. The app resolves HLS using the playlist's `playlistUrl` instead.
