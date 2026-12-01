# NewPipe Desktop · Community preview

An independent, Windows-focused desktop concept inspired by [TeamNewPipe/NewPipe](https://github.com/TeamNewPipe/NewPipe). Built from scratch with React, TypeScript, Vite, and Electron. **Not an official NewPipe release or a port of its Android code.**

## What works today

- Responsive discovery feed, category filtering, and locally sorted Trending view.
- Search across illustrative videos, creator names, and your local playlist names (`Ctrl+K`).
- Watch later, local subscriptions and a filtered subscription feed.
- Create/delete playlists, add/remove videos, and play a collection.
- Local watch history and history clearing.
- HTML5 playback controls, a playback queue, optional autoplay, and picture-in-picture where supported.
- A real, bundled **Big Buck Bunny** sample clip that plays offline and can be downloaded.
- Light/evening themes, compact grid mode, and JSON library export.
- Local persistence in the current browser/Electron profile; no login, analytics, or remote data storage.
- Sandboxed Electron window with working native Windows minimize/maximize/close controls.
- Windows NSIS installer configuration and a GitHub Actions Windows build workflow.

## Important limitations

**This is a functional desktop prototype, not a live YouTube client yet.** The feed uses eight illustrative video records, not fetched search results. All selections play the same explicitly labeled local sample clip. Downloads download that sample, not the selected creator’s content. The service selector explains the offline state. No live extraction, YouTube account integration, remote subscriptions, background service, or real service downloads are implemented.

A future production version needs an extraction backend (for example a separately packaged, audited NewPipeExtractor bridge), actual service metadata and stream resolution, download jobs, error/retry handling, and testing on Windows hardware. The Android application cannot simply be compiled as a Windows executable. No extractor was bundled into this prototype.

## Run the browser preview

Node.js **22.12+** (or a current compatible Node LTS) and npm are required.

```sh
npm ci
npm run dev
```

Open http://localhost:5173. The dev server binds to `0.0.0.0` and permits the Arena preview host. All UI media/fonts are bundled locally; no API keys are required. The sample is roughly 5.3 MB.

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

To build an installer:

```powershell
npm run desktop:package
```

The installer will appear under `release/`. Electron’s binary and packaging tools require network access during the first installation/build. The installer is unsigned, so Windows SmartScreen may show a warning. Configure a code-signing certificate before distributing a production release. Installer creation and native Windows execution have **not** been verified inside this Linux preview environment.

Alternatively, run the **Windows desktop build** GitHub Actions workflow. It builds the Windows installer on `windows-latest` and uploads `newpipe-desktop-windows` as an artifact. The workflow is provided but has not been triggered from this session.

## Test

```sh
npx playwright install chromium
npm test
```

The Playwright suite covers desktop and mobile layouts, filtering, search, local persistence, playlist creation, subscriptions, playback and queueing, actual sample-file downloads, themes, export, and navigation. A locally provisioned Chromium can be used via `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` when Playwright’s download host is unavailable. The optional `@sparticuz/chromium` development dependency provides a Chromium binary through npm for restricted Linux environments; its bundled shared libraries may also need to be extracted and exposed using `LD_LIBRARY_PATH`.

## Project structure

```text
src/App.tsx                 UI, navigation, library interactions, player
src/data.ts                 Typed illustrative offline catalog
src/styles.css              Responsive layouts and themes
public/images/              Local prototype photography
public/sample.mp4            CC BY 3.0 playback sample
public/app.ico               Windows application icon
electron/main.cjs           Sandboxed desktop shell and narrow window-control IPC
electron/preload.cjs        Isolated renderer API
tests/app.spec.ts            Browser integration tests
.github/workflows/windows.yml  Windows installer build
```

## Privacy & security

The production Electron renderer has Node integration disabled, context isolation and sandboxing enabled, permission requests denied, and a content security policy restricting connections. New windows and renderer navigations are blocked; only approved TeamNewPipe GitHub links can open in the system browser. Local data is stored in `localStorage`, not encrypted, and scoped to the current app/browser profile. Library export contains that local data. Download records track that a sample download was requested; they are not an operating-system file index.

## License, reference, and media

Project source: **GPL-3.0-or-later**. See [LICENSE](LICENSE).

NewPipe is a registered trademark. Review the original project’s trademark policy before distributing an application under that name. This repository is independent and not affiliated with Team NewPipe.

See [ATTRIBUTION.md](ATTRIBUTION.md) for the reference repository, font/icon licenses, sample-video attribution, and image sources. Preview photography is for this visual prototype; replace images or verify redistribution rights before public distribution. The code license does not relicense third-party media.
