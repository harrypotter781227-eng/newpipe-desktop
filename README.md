# NewPipe Desktop · Community preview

An independent, Windows-focused desktop app inspired by [TeamNewPipe/NewPipe](https://github.com/TeamNewPipe/NewPipe). Built from scratch with React, TypeScript, Vite, and Electron. **Not an official NewPipe release or a port of its Android code.**

## What works today

- **PeerTube source:** browse recent videos, view trending results, search a public instance, and load additional result pages.
- **PeerTube playback:** resolve video details on demand, play direct progressive MP4 or HLS streams, choose an available quality, inspect descriptions/licenses, and retry failures. HLS is loaded lazily; no WebTorrent or P2P sharing is used.
- **Optional YouTube (Windows):** search public videos or paste supported HTTPS video links using explicitly approved local yt-dlp and Deno tools. Resolve compatible combined MP4/WebM or HLS streams on demand. No tools are bundled or automatically downloaded.
- **Source switching:** choose the offline demo, live PeerTube (TILvids or Framatube), or optional live YouTube. No app account or API key is required.
- Save videos from all sources to Watch later and local playlists; retain their metadata across restarts. Playlists preserve their saved order.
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

## Try optional YouTube on Windows

1. Obtain **`yt-dlp.exe`** from [official yt-dlp releases](https://github.com/yt-dlp/yt-dlp/releases) and **`deno.exe`** from [official Deno releases](https://github.com/denoland/deno/releases). Extract the matching Windows architecture from the Deno archive. Use a current official yt-dlp executable (minimum version 2025.11.12, with bundled EJS) and Deno 2+. Verify downloads against their publishers' release checksums/signatures yourself, then keep them in a trusted local folder. Do not rename scripts, archives, or other executables to these names.
2. In the **Windows desktop app**, select **YouTube · Live · Windows tools**, then open **Set up YouTube tools** / **Source settings**.
3. Choose each executable in its native file picker. Review the selected path and explicitly approve the native trust dialog before the app runs its version probe. **Both programs run with your Windows account permissions, outside the renderer sandbox.** Filename, header, hash, and version checks do not authenticate the publisher or make a malicious executable safe.
4. Enter search words (up to 200 characters, at most 12 results) or paste an HTTPS `youtube.com/watch?v=…`, `youtu.be/…`, `/shorts/…`, `/live/…`, or `/embed/…` video link. Playlist and arbitrary-host URLs are not accepted. Open a result to resolve a fresh compatible stream.
5. Update tools manually when needed, then select and approve them again. A changed executable hash blocks extraction until re-approved. **Forget selected tools** removes the saved approvals, not the executables.

YouTube has no connected home/trending feed or pagination in this preview. Only public/unlisted, unrestricted videos with compatible **combined audio/video** formats are supported. Availability varies by video, region, codec, and YouTube policy; a search result may not be playable. The app does not merge DASH tracks, sign in, read browser cookies, supply PO tokens, bypass restrictions, or download videos. If a provider requires credentials, unsupported formats, or anti-bot checks, the app reports an error instead of substituting the sample.

**Privacy:** YouTube/Google and their media hosts receive your IP address, search terms, thumbnail, extraction, and playback requests. No VPN/proxy or anonymity guarantee is provided. Opening a saved YouTube record can contact them regardless of the current browsing source. The browser preview cannot execute these tools and shows setup/unsupported errors; its YouTube tests use a simulated native bridge, not real public extraction.

## Current limitations

- Optional YouTube is an **experimental integration**, not verified end-to-end with actual Windows tools in this sandbox. NewPipeExtractor is not integrated; the Android application cannot simply be compiled into a Windows executable.
- **Live-service downloads are not implemented.** Live sources explicitly report downloads as unavailable and does not download the unrelated sample. Only demo selections expose the sample-file download.
- Local subscriptions are not server accounts. Their feed contains previously discovered videos; it does not poll/synchronize all new channel uploads.
- Public instances may remove videos, refuse requests, change policies, or expose unsupported streams. Errors are displayed with retries rather than hidden by demo data.
- Full public-server/network and native Windows runtime verification still require a real network/Windows session. This sandbox cannot reach PeerTube/YouTube domains or execute Windows tools. Automated live-provider tests use deterministic API/media fixtures; they do not establish current public-instance availability or successful end-to-end streaming from those servers or successful extraction with actual yt-dlp/Deno binaries.
- The Windows installer is unsigned. Build success is not a code-signing or native runtime certification.

See [the live-testing checklist](docs/LIVE_TESTING.md) before declaring a release ready.

## Run the browser preview

Node.js **22.12+** (or a current compatible Node LTS) and npm are required.

```sh
npm ci
npm run dev
```

Open http://localhost:5173. The dev server binds to `0.0.0.0` and permits the Arena preview host. Offline demo fonts/media are bundled locally; live content requires network access. The sample video is roughly 5.3 MB. The app defaults to the demo and makes no live-provider request until live mode is explicitly selected (unless a previously saved live-source preference is restored).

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

Unit tests cover URL/request policy, namespaced identity normalization, safe media URLs, pagination, progressive versus HLS resolution, response-size limits, persistent-data validation, cache bounds/pinning, native request failures, and concurrency limits. YouTube tests additionally cover trusted-tool setup/reset, hash changes, version checks, argument boundaries, sanitized process failures, timeouts, cancellation and output caps using injected runners (no real Windows executables).

The browser suite covers both desktop and mobile: the offline library, live source selection, encoded searches, pagination/retry/stale-response handling, on-demand stream resolution, sample playback, quality selection/error recovery, mixed-source queues/playlists, saved-record persistence, downloads, themes, export, and navigation. YouTube fixtures cover desktop-only setup, public searches/pasted links, unsupported URLs/formats, mixed-source queues, saved records, cancellation, retry and the absence of fabricated trending/downloads. Live API responses and remote media are intercepted with fixtures; the MP4 playback fixture uses the bundled sample under a remote test URL. HLS tests exercise manifest selection and error handling, not a verified public HLS broadcast.

A locally provisioned Chromium can be used via `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` when Playwright's download host is unavailable. The `@sparticuz/chromium` development dependency provides a Chromium binary through npm for restricted Linux environments; its bundled shared libraries may need extraction and `LD_LIBRARY_PATH`. Such binaries can require `--workers=1` for stable local testing.

## Project structure

```text
src/App.tsx                    Navigation and local-library interactions
src/components/VideoCard.tsx    Stable card identity across feed updates
src/components/PlaybackVideo.tsx  On-demand stream resolution, MP4/HLS lifecycle
src/providers/peertube.ts       PeerTube transport and data normalization
src/providers/youtube.ts        Native YouTube transport and normalization
src/components/YouTubeSetup.tsx Explicit Windows tool setup UI
src/hooks/usePeerTubeFeed.ts    Abort/stale-result handling and pagination
src/library.ts                 Source/catalog validation and metadata cache
src/data.ts                    Typed video model and offline demo catalog
src/styles.css                 Responsive layouts and themes
shared/peertube-policy.mjs      Shared allowlisted request and URL policy
shared/youtube-policy.mjs       Fixed extractor args, IDs and domain allowlists
public/sample.mp4              CC BY 3.0 demo playback sample
electron/main.cjs              Sandboxed shell and sender-validated IPC
electron/peertube.mjs           Bounded native HTTPS API transport
electron/youtube.mjs            Executable approval/hash checks and extraction
electron/extractor-process.mjs  Shell-free, bounded, cancellable child process
unit-tests/media.test.mjs       Policy/provider/native-transport tests
tests/                         Desktop/mobile integration tests
.github/workflows/windows.yml  Browser tests and Windows installer build
```

## Privacy & security

The production Electron renderer has Node integration disabled, context isolation and sandboxing enabled, and permission requests denied. New windows and renderer navigation are blocked; approved TeamNewPipe GitHub and official yt-dlp/Deno release links can open in the system browser. The renderer cannot pass arbitrary URLs or filesystem paths to the PeerTube native bridge: it accepts only validated operations against two fixed HTTPS API origins, UUID detail paths, bounded search strings, and bounded page offsets. Redirects are disabled, API requests time out after 15 seconds, response bodies are limited to 2 MiB, and native concurrency is limited to four requests.

The optional YouTube bridge accepts only validated search/video operations, bounded search text, 11-character IDs and UUID request IDs. It never accepts executable paths, shell commands, or arbitrary extractor options from the renderer. Paths come only from native pickers and are approved with a separate warning. Locally saved approval records include canonical paths, versions, and SHA-256 hashes in `youtube-tools.json` under Electron's user-data directory. Executables are rehashed before each use; their filenames/Windows MZ headers are checked, but publisher signatures are **not** automatically verified. Same-user malicious file replacement is outside this trust model; a hash check is not an OS security boundary.

Extraction uses `shell: false`, an isolated temporary working directory, a restricted inherited environment, fixed canonical YouTube targets, no cookies/plugins/config/remote components, and explicitly selected jitless Deno. No automatic updates or tool downloads occur. There are at most two concurrent operations; each is limited to 45 seconds and 4 MiB of stdout (version probes: 10 seconds / 4 KiB). Stderr is capped and converted to generic messages, not exposed verbatim. Cancellation/close/quit terminate the process tree on Windows. Only projected metadata/combined stream formats are returned to the renderer. Initial YouTube stream URLs must be HTTPS on `googlevideo.com` or subdomains; thumbnails must be on `ytimg.com`/`ggpht.com` or subdomains. These are initial URL checks, not a guarantee about downstream playlists or redirects. These safeguards do not sandbox user-approved programs.

The CSP allows HTTPS media/images and HLS connections, plus the bundled player worker; it does not load remote JavaScript. Returned initial media URLs reject non-HTTPS protocols, credentials, custom ports, IP literals, and local/private hostname suffixes. This lexical URL check is not a DNS-resolution guarantee. API requests use omitted credentials, thumbnail/referrer policies avoid forwarding the app's URL, and no peer-to-peer transport is enabled. Third-party instances and media hosts remain third parties, not an app privacy guarantee.

Library data is stored unencrypted in `localStorage`, scoped to the app/browser profile. The metadata cache keeps up to 300 recent unreferenced records plus records pinned by saved videos, history, playlists, or the current queue. History retains the latest 200 opened videos. Stream URLs are resolved afresh and are never stored in the catalog/export. Library export includes source preferences and cached metadata. Download records represent requested sample downloads, not an OS file index.

## License, reference, and media

Project source: **GPL-3.0-or-later**. See [LICENSE](LICENSE).

NewPipe is a registered trademark; review its trademark policy before distributing an application under that name. This project is independent of Team NewPipe.

See [ATTRIBUTION.md](ATTRIBUTION.md) for references, font/icon/player licenses, sample attribution, and image sources. Preview photography requires redistribution-rights verification or replacement before public distribution. The code license does not relicense third-party media. Live content remains subject to each video's creator/license. yt-dlp and Deno are separate user-supplied tools; see attribution for upstream licenses.
