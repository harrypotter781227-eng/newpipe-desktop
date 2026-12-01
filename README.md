# NewPipe Desktop · Community preview

An independent, Windows-focused desktop app inspired by [TeamNewPipe/NewPipe](https://github.com/TeamNewPipe/NewPipe). Built from scratch with React, TypeScript, Vite, and Electron. **Not an official NewPipe release or a port of its Android code.**

## What works today

- **PeerTube source:** browse recent videos, view trending results, search a public instance, and load additional result pages.
- **PeerTube playback:** resolve video details on demand, play direct progressive MP4 or HLS streams, choose an available quality, inspect descriptions/licenses, and retry failures. HLS is loaded lazily; no WebTorrent or P2P sharing is used.
- **Source switching:** choose the YouTube-inspired offline demo or live PeerTube, with TILvids and Framatube as supported instances. No API key or login is required.
- Save videos from either source to Watch later and local playlists; retain their metadata across restarts. Playlists preserve their saved order.
- Local subscriptions, previously discovered subscription videos, watch history, mixed-source playback queues, optional autoplay, and picture-in-picture where supported.
- Offline demo: eight illustrative video records and an explicitly labeled **Big Buck Bunny** sample clip that plays locally and can be downloaded.
- Light/evening themes, compact layout, responsive navigation, keyboard search (`Ctrl+K`), and JSON library export.
- Sandboxed Electron shell with native Windows window controls, Windows NSIS packaging, and CI for browser tests, policy/provider tests, and installer builds.

## Try live PeerTube

1. Open the **media source** selector beside the search bar.
2. Select **PeerTube · Live**. This contacts your selected public instance.
3. Browse or enter a search, then open a video. The player resolves its actual MP4/HLS stream; it never substitutes the local sample for a failed live video.
4. Open **Source settings** to choose **TILvids** or **Framatube**. The instance preference persists locally.

Search is scoped to videos local to the chosen instance and requests `nsfw=false`; it is not a global PeerTube index. Unauthenticated instance policies, availability, and codecs can affect results/playback. Browser API access depends on the instance's CORS policy. The Windows app uses a restricted native API bridge instead, while media streams still play directly in Chromium.

**Privacy:** the selected instance and its media hosts can see your IP address, searches, thumbnail requests, and playback requests. No app analytics or account syncing are added. Saving a video stores its metadata, **not** an offline copy. Opening a saved PeerTube record can contact its server even when the selected browsing source is the demo. Cached thumbnails are remote URLs, not offline image copies.

## Current limitations

- **YouTube remains demo-only.** Live YouTube search, NewPipeExtractor/yt-dlp integration, and real YouTube playback are not implemented. The original Android application cannot simply be compiled into a Windows executable.
- **Live-service downloads are not implemented.** PeerTube explicitly reports downloads as unavailable and does not download the unrelated sample. Only demo selections expose the sample-file download.
- Local subscriptions are not server accounts. Their feed contains previously discovered videos; it does not poll/synchronize all new channel uploads.
- Public instances may remove videos, refuse requests, change policies, or expose unsupported streams. Errors are displayed with retries rather than hidden by demo data.
- Full public-server/network and native Windows runtime verification still require a real network/Windows session. This sandbox cannot reach PeerTube domains. Automated live-provider tests use deterministic API/media fixtures; they do not establish current public-instance availability or successful end-to-end streaming from those servers.
- The Windows installer is unsigned. Build success is not a code-signing or native runtime certification.

See [the live-testing checklist](docs/LIVE_TESTING.md) before declaring a release ready.

## Run the browser preview

Node.js **22.12+** (or a current compatible Node LTS) and npm are required.

```sh
npm ci
npm run dev
```

Open http://localhost:5173. The dev server binds to `0.0.0.0` and permits the Arena preview host. Offline demo fonts/media are bundled locally; live content requires network access. The sample video is roughly 5.3 MB. The app defaults to the demo and makes no PeerTube API request until live mode is explicitly selected (unless a previously saved live-source preference is restored).

```sh
npm run build       # TypeScript checks + production web bundle
npm run preview     # Serve the production bundle
```

## Run and package for Windows

On a Windows development machine:

```powershell
npm ci
npm run desktop
```

Build an installer:

```powershell
npm run desktop:package
```

The installer appears under `release/`. The first install/build requires access to Electron and packaging-tool download hosts. Configure a signing certificate before a production release; Windows SmartScreen may warn about unsigned installers.

The **Windows desktop build** GitHub Actions workflow builds on `windows-latest` and uploads `newpipe-desktop-windows` as an artifact. Earlier prototype installer builds passed CI. The workflow also runs provider/policy unit tests on Windows and browser tests on Ubuntu. Native Windows interaction and actual public-instance streaming must still be checked manually.

## Test

```sh
npm run test:unit
npx playwright install chromium
npm test
```

Unit tests cover URL/request policy, namespaced identity normalization, safe media URLs, pagination, progressive versus HLS resolution, response-size limits, persistent-data validation, cache bounds/pinning, native request failures, and concurrency limits.

The browser suite covers both desktop and mobile: the offline library, live source selection, encoded searches, pagination/retry/stale-response handling, on-demand stream resolution, sample playback, quality selection/error recovery, mixed-source queues/playlists, saved-record persistence, downloads, themes, export, and navigation. Live API responses and remote media are intercepted with fixtures; the MP4 playback fixture uses the bundled sample under a remote test URL. HLS tests exercise manifest selection and error handling, not a verified public HLS broadcast.

A locally provisioned Chromium can be used via `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` when Playwright's download host is unavailable. The `@sparticuz/chromium` development dependency provides a Chromium binary through npm for restricted Linux environments; its bundled shared libraries may need extraction and `LD_LIBRARY_PATH`. Such binaries can require `--workers=1` for stable local testing.

## Project structure

```text
src/App.tsx                    Navigation and local-library interactions
src/components/VideoCard.tsx    Stable card identity across feed updates
src/components/PlaybackVideo.tsx  On-demand stream resolution, MP4/HLS lifecycle
src/providers/peertube.ts       PeerTube transport and data normalization
src/hooks/usePeerTubeFeed.ts    Abort/stale-result handling and pagination
src/library.ts                 Source/catalog validation and metadata cache
src/data.ts                    Typed video model and offline demo catalog
src/styles.css                 Responsive layouts and themes
shared/peertube-policy.mjs      Shared allowlisted request and URL policy
public/sample.mp4              CC BY 3.0 demo playback sample
electron/main.cjs              Sandboxed shell and sender-validated IPC
electron/peertube.mjs           Bounded native HTTPS API transport
unit-tests/media.test.mjs       Policy/provider/native-transport tests
tests/                         Desktop/mobile integration tests
.github/workflows/windows.yml  Browser tests and Windows installer build
```

## Privacy & security

The production Electron renderer has Node integration disabled, context isolation and sandboxing enabled, and permission requests denied. New windows and renderer navigation are blocked; approved TeamNewPipe GitHub links can open in the system browser. The renderer cannot pass arbitrary URLs or filesystem paths to the native bridge: it accepts only validated operations against two fixed HTTPS API origins, UUID detail paths, bounded search strings, and bounded page offsets. Redirects are disabled, API requests time out after 15 seconds, response bodies are limited to 2 MiB, and native concurrency is limited to four requests.

The CSP allows HTTPS media/images and HLS connections, plus the bundled player worker; it does not load remote JavaScript. Returned initial media URLs reject non-HTTPS protocols, credentials, custom ports, IP literals, and local/private hostname suffixes. This lexical URL check is not a DNS-resolution guarantee. API requests use omitted credentials, thumbnail/referrer policies avoid forwarding the app's URL, and no peer-to-peer transport is enabled. Third-party instances and media hosts remain third parties, not an app privacy guarantee.

Library data is stored unencrypted in `localStorage`, scoped to the app/browser profile. The metadata cache keeps up to 300 recent unreferenced records plus records pinned by saved videos, history, playlists, or the current queue. History retains the latest 200 opened videos. Stream URLs are resolved afresh and are never stored in the catalog/export. Library export includes source preferences and cached metadata. Download records represent requested sample downloads, not an OS file index.

## License, reference, and media

Project source: **GPL-3.0-or-later**. See [LICENSE](LICENSE).

NewPipe is a registered trademark; review its trademark policy before distributing an application under that name. This project is independent of Team NewPipe.

See [ATTRIBUTION.md](ATTRIBUTION.md) for references, font/icon/player licenses, sample attribution, and image sources. Preview photography requires redistribution-rights verification or replacement before public distribution. The code license does not relicense third-party media. PeerTube content remains subject to each video's creator/license.
