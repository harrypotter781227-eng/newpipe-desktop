import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { randomUUID } from "node:crypto";
import {
  appendFile,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  YOUTUBE_LIMIT,
  youtubeArgs,
  youtubeMediaUrl,
  youtubeVideoId,
  validateYouTubeRequest,
} from "../shared/youtube-policy.mjs";
import {
  runExtractor,
  extractorEnvironment,
} from "../electron/extractor-process.mjs";
import { createYouTubeService } from "../electron/youtube.mjs";
import {
  normalizeYouTubePlayback,
  normalizeYouTubeSearch,
  normalizeYouTubeVideo,
} from "../src/providers/youtube.ts";
import { isRemoteCatalog, isSourcePreferences } from "../src/library.ts";
const id = "BaW_jenozKc";
const search = (query = "nature") => ({
  requestId: randomUUID(),
  operation: "search",
  query,
});
const videoRequest = () => ({
  requestId: randomUUID(),
  operation: "video",
  videoId: id,
});
const raw = (extra = {}) => ({
  id,
  title: "Public video",
  channel: "A Creator",
  channel_id: "UCabcdefghijklmnopqrstuv",
  duration: 62,
  view_count: 1234,
  thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  upload_date: "20261130",
  age_limit: 0,
  availability: "public",
  ...extra,
});
const stream = (extra = {}) => ({
  url: "https://r1.googlevideo.com/videoplayback?expire=123&sig=secret",
  protocol: "https",
  ext: "mp4",
  acodec: "mp4a",
  vcodec: "avc1",
  height: 360,
  ...extra,
});

async function tools(t, handler) {
  const dir = await realpath(
    await mkdtemp(path.join(os.tmpdir(), "newpipe-test-tools-")),
  );
  t.after(() => rm(dir, { recursive: true, force: true }));
  const extractor = path.join(dir, "yt-dlp.exe");
  const runtime = path.join(dir, "deno.exe");
  await writeFile(extractor, "MZfake-extractor-for-injected-test-only");
  await writeFile(runtime, "MZfake-runtime-for-injected-test-only");
  const calls = [];
  const configPath = path.join(dir, "profile", "tools.json");
  const run = async (file, args, options) => {
    calls.push({ file, args, options });
    if (args.includes("--version"))
      return file === extractor
        ? "2026.11.30"
        : "deno 2.6.0 (stable, release, x86_64-pc-windows-msvc)";
    return handler
      ? handler(file, args, options)
      : JSON.stringify(
          args.includes("--flat-playlist")
            ? { entries: [raw()] }
            : raw(stream()),
        );
  };
  const service = createYouTubeService({ configPath, platform: "win32", run });
  return {
    dir,
    extractor,
    runtime,
    calls,
    configPath,
    service,
    run,
    approve: async () => {
      assert.equal(
        (await service.approveExecutable("extractor", extractor)).ok,
        true,
      );
      assert.equal(
        (await service.approveExecutable("runtime", runtime)).ok,
        true,
      );
    },
  };
}

test("YouTube IDs and supported HTTPS links are canonicalized without playlist/tracking parameters", () => {
  for (const input of [
    id,
    `https://www.youtube.com/watch?v=${id}&list=ignored`,
    `https://youtu.be/${id}?t=7`,
    `https://m.youtube.com/shorts/${id}`,
    `https://youtube.com/live/${id}`,
    `https://www.youtube.com/embed/${id}`,
  ])
    assert.equal(youtubeVideoId(input), id);
  for (const input of [
    `http://youtube.com/watch?v=${id}`,
    `https://youtube.com.evil.org/watch?v=${id}`,
    `https://youtube.com:444/watch?v=${id}`,
    `https://user:pass@youtube.com/watch?v=${id}`,
    "file:///etc/passwd",
    "https://youtube.com/playlist?list=x",
    "https://youtu.be/invalid",
    `https://youtu.be/${id}/extra`,
    null,
  ])
    assert.equal(youtubeVideoId(input), null);
});
test("request schema rejects arbitrary operations, invalid IDs, oversized/control-character search strings", () => {
  for (const input of [
    { ...search(), operation: "exec" },
    { ...videoRequest(), videoId: "../file" },
    { ...search(), requestId: "not-a-uuid" },
    ...["", " ", "\nhello", "x".repeat(201), null].map((query) =>
      search(query),
    ),
  ])
    assert.throws(() => validateYouTubeRequest(input));
  assert.equal(
    validateYouTubeRequest(search("日本 & nature")).operation,
    "search",
  );
});
test("extractor arguments are fixed, bounded, option-terminated and configuration/cookie/plugin-free", () => {
  const args = youtubeArgs(
    search("--exec calc.exe & nature"),
    "C:\\Trusted Tools\\deno.exe",
  );
  assert.equal(
    args.at(-1),
    `ytsearch${YOUTUBE_LIMIT}:--exec calc.exe & nature`,
  );
  assert.equal(args.at(-2), "--");
  for (const flag of [
    "--ignore-config",
    "--no-plugin-dirs",
    "--no-cookies",
    "--no-cookies-from-browser",
    "--no-remote-components",
    "--no-js-runtimes",
    "--skip-download",
    "--no-cache-dir",
  ])
    assert.equal(args.includes(flag), true);
  assert.equal(args.includes("--exec"), false);
  assert.equal(
    args[args.indexOf("--js-runtimes") + 1],
    "deno:C:\\Trusted Tools\\deno.exe",
  );
  const detail = youtubeArgs(videoRequest(), "C:\\deno.exe");
  assert.equal(detail.at(-1), `https://www.youtube.com/watch?v=${id}`);
  assert.equal(detail.includes("--no-playlist"), true);
  assert.throws(() => youtubeArgs(search(), ""));
});
test("YouTube streams and thumbnails use separate HTTPS domain allowlists", () => {
  assert.equal(
    youtubeMediaUrl("https://r1.googlevideo.com/a?token=x"),
    "https://r1.googlevideo.com/a?token=x",
  );
  assert.ok(youtubeMediaUrl("https://i.ytimg.com/x.jpg", "thumbnail"));
  for (const url of [
    "http://r1.googlevideo.com/x",
    "https://googlevideo.com.evil.org/x",
    "https://127.0.0.1/x",
    "file:///x",
    "https://user:pass@r1.googlevideo.com/x",
    "https://r1.googlevideo.com:8443/x",
    "https://i.ytimg.com/a",
  ])
    assert.equal(youtubeMediaUrl(url), null);
  assert.equal(
    youtubeMediaUrl("https://r1.googlevideo.com/a", "thumbnail"),
    null,
  );
});
test("normalizer namespaces YouTube identities and excludes restricted/malformed search entries", () => {
  const v = normalizeYouTubeVideo(raw());
  assert.equal(v.id, `youtube:${id}`);
  assert.equal(v.source.kind, "youtube");
  assert.equal(v.duration, "1:02");
  assert.equal(v.views, "1.2K");
  assert.equal(v.channelId, "youtube:UCabcdefghijklmnopqrstuv");
  assert.equal(v.age, "2026-11-30");
  const result = normalizeYouTubeSearch({
    entries: [
      raw(),
      raw(),
      raw({ age_limit: 18 }),
      raw({ availability: "private" }),
      raw({ id: "file:///private" }),
    ],
  });
  assert.equal(result.length, 1);
  assert.equal(
    normalizeYouTubeVideo(raw({ duration: null, view_count: null })).views,
    "—",
  );
  assert.equal(
    normalizeYouTubeVideo(raw({ thumbnail: "file:///private" })).image,
    `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  );
  assert.throws(() =>
    normalizeYouTubeSearch({ entries: Array(13).fill(raw()) }),
  );
});
test("playback supports combined MP4/WebM and HLS, not video-only or arbitrary-host formats", () => {
  const playback = normalizeYouTubePlayback(
    raw({
      ...stream(),
      description: "About",
      formats: [
        stream({ acodec: "none" }),
        stream({ url: "https://evil.org/video.mp4" }),
        stream({
          url: "https://r2.googlevideo.com/x",
          ext: "webm",
          height: 720,
        }),
        stream({
          url: "https://manifest.googlevideo.com/api/hls/x",
          protocol: "m3u8_native",
        }),
      ],
    }),
    id,
  );
  assert.deepEqual(
    playback.streams.map((s) => s.kind),
    ["mp4", "webm", "hls"],
  );
  assert.throws(
    () => normalizeYouTubePlayback(raw({ ...stream(), age_limit: 18 }), id),
    /restricted/,
  );
  assert.throws(
    () => normalizeYouTubePlayback(raw({ ...stream(), id: "zzzzzzzzzzz" }), id),
    /unavailable/,
  );
  assert.throws(
    () =>
      normalizeYouTubePlayback(
        raw({ formats: [stream({ acodec: "none" })] }),
        id,
      ),
    /DASH merging/,
  );
});
test("YouTube metadata validates in the persisted library without carrying stream secrets", () => {
  const v = normalizeYouTubeVideo(raw(stream()));
  assert.equal(isRemoteCatalog([v]), true);
  assert.equal(
    isSourcePreferences({ provider: "youtube", instance: "tilvids" }),
    true,
  );
  assert.equal(JSON.stringify(v).includes("sig=secret"), false);
  assert.equal(isRemoteCatalog([{ ...v, image: "https://evil.org/x" }]), false);
});
test("extractor environment does not inherit injection hooks, auth tokens, or proxy settings", () => {
  const env = extractorEnvironment({
    SystemRoot: "C:\\Windows",
    TEMP: "C:\\Temp",
    NODE_OPTIONS: "--require evil",
    PYTHONPATH: "evil",
    DENO_AUTH_TOKENS: "secret",
    HTTPS_PROXY: "secret",
    PATH: "evil",
  });
  assert.deepEqual(env, { SystemRoot: "C:\\Windows", TEMP: "C:\\Temp" });
});
function fakeChild() {
  const child = new EventEmitter();
  child.stdout = new PassThrough();
  child.stderr = new PassThrough();
  child.pid = 123;
  return child;
}
test("process runner uses no shell and preserves argument boundaries", async () => {
  let options;
  const child = fakeChild();
  const result = runExtractor("C:\\yt-dlp.exe", ["--", "ytsearch12:a & b"], {
    spawnImpl: (file, args, config) => {
      assert.equal(file, "C:\\yt-dlp.exe");
      assert.deepEqual(args, ["--", "ytsearch12:a & b"]);
      options = config;
      queueMicrotask(() => {
        child.stdout.write('{"ok":true}');
        child.emit("close", 0);
      });
      return child;
    },
  });
  assert.equal(await result, '{"ok":true}');
  assert.equal(options.shell, false);
  assert.equal(options.windowsHide, true);
  assert.deepEqual(options.stdio, ["ignore", "pipe", "pipe"]);
});
test("process runner aborts and terminates on cancellation, output overflow, and timeout", async () => {
  for (const mode of ["cancel", "overflow", "timeout"]) {
    const child = fakeChild();
    const controller = new AbortController();
    let killed = false;
    const promise = runExtractor("tool", [], {
      signal: controller.signal,
      maxBytes: 4,
      timeoutMs: mode === "timeout" ? 10 : 1000,
      terminate: (actual) => {
        assert.equal(actual, child);
        killed = true;
      },
      spawnImpl: () => {
        queueMicrotask(() => {
          if (mode === "cancel") controller.abort();
          if (mode === "overflow") child.stdout.write("12345");
        });
        return child;
      },
    });
    await assert.rejects(
      promise,
      mode === "cancel"
        ? /cancelled/
        : mode === "overflow"
          ? /output limit/
          : /timed out/,
    );
    assert.equal(killed, true);
  }
});
test("process errors contain no raw stderr, executable paths, or signed URLs", async () => {
  const child = fakeChild();
  const result = runExtractor("secret-path", [], {
    spawnImpl: () => {
      queueMicrotask(() => {
        child.stderr.write(
          "HTTP 403 https://r1.googlevideo.com/a?sig=secret C:\\Private\\user",
        );
        child.emit("close", 1);
      });
      return child;
    },
  });
  await assert.rejects(
    result,
    (error) =>
      /YouTube refused/.test(error.message) &&
      !/sig=secret|Private|secret-path/.test(error.message),
  );
});
test("unsupported platforms and missing tools fail without spawning", async (t) => {
  const setup = await tools(t);
  assert.equal(setup.calls.length, 0);
  assert.match((await setup.service.request(search())).error, /Set up trusted/);
  const other = createYouTubeService({
    platform: "linux",
    configPath: setup.configPath,
    run: () => {
      throw new Error("must not run");
    },
  });
  assert.equal((await other.getStatus()).supported, false);
  assert.match((await other.request(search())).error, /Windows desktop/);
  assert.match(
    (await other.approveExecutable("extractor", setup.extractor)).error,
    /Windows desktop/,
  );
});
test("setup accepts explicit Windows executables and persists only verified hashes/version records privately", async (t) => {
  const setup = await tools(t);
  await setup.approve();
  const status = await setup.service.getStatus();
  assert.equal(status.configured, true);
  assert.equal(status.runtimeConfigured, true);
  assert.equal(status.version, "2026.11.30");
  assert.equal("path" in status, false);
  const config = JSON.parse(await readFile(setup.configPath, "utf8"));
  assert.match(config.extractor.sha256, /^[a-f0-9]{64}$/);
  assert.equal(config.extractor.path, setup.extractor);
  const fresh = createYouTubeService({
    platform: "win32",
    configPath: setup.configPath,
    run: setup.run,
  });
  const [a, b] = await Promise.all([fresh.getStatus(), fresh.getStatus()]);
  assert.equal(a.configured, true);
  assert.equal(b.configured, true);
});
test("setup rejects scripts, wrong names, invalid PE headers and old versions", async (t) => {
  const setup = await tools(t);
  const script = path.join(setup.dir, "tool.cmd");
  await writeFile(script, "MZfake");
  assert.equal(
    (await setup.service.approveExecutable("extractor", script)).ok,
    false,
  );
  await writeFile(setup.extractor, "#!not-a-windows-exe");
  assert.match(
    (await setup.service.approveExecutable("extractor", setup.extractor)).error,
    /Windows executable/,
  );
  assert.equal(setup.calls.length, 0);
  await writeFile(setup.extractor, "MZfake");
  const old = createYouTubeService({
    platform: "win32",
    configPath: setup.configPath,
    run: async () => "2024.01.01",
  });
  assert.match(
    (await old.approveExecutable("extractor", setup.extractor)).error,
    /current official/,
  );
});
test("search and detail execution use trusted paths and strip private extractor fields", async (t) => {
  const setup = await tools(t, async (_file, args) =>
    JSON.stringify(
      args.includes("--flat-playlist")
        ? {
            entries: [
              raw({ cookies: "secret", _filename: "C:\\Private\\file" }),
            ],
          }
        : raw({
            ...stream(),
            _filename: "secret",
            http_headers: { Authorization: "secret" },
          }),
    ),
  );
  await setup.approve();
  const result = await setup.service.request(search("a & b"));
  assert.equal(result.ok, true);
  assert.equal(result.data.entries.length, 1);
  assert.equal(JSON.stringify(result).includes("Private"), false);
  const detail = await setup.service.request(videoRequest());
  assert.equal(detail.ok, true);
  assert.equal("_filename" in detail.data, false);
  assert.equal("http_headers" in detail.data, false);
  assert.equal(setup.calls.at(-1).file, setup.extractor);
  assert.equal(
    setup.calls.at(-1).args.at(-1),
    `https://www.youtube.com/watch?v=${id}`,
  );
  assert.notEqual(setup.calls.at(-1).options.cwd, setup.dir);
});
test("changed or missing tools are rejected before any extraction process runs", async (t) => {
  const setup = await tools(t);
  await setup.approve();
  const count = setup.calls.length;
  await appendFile(setup.runtime, "modified");
  assert.match((await setup.service.request(search())).error, /has changed/);
  assert.equal(setup.calls.length, count);
  await rm(setup.extractor);
  const result = await setup.service.request(search());
  assert.match(result.error, /missing or unreadable/);
  assert.equal(result.error.includes(setup.dir), false);
});
test("immediate cancellation is honored before config I/O or process startup", async (t) => {
  const setup = await tools(t);
  await setup.approve();
  const count = setup.calls.length;
  const request = search();
  const pending = setup.service.request(request);
  setup.service.cancel(request.requestId);
  assert.match((await pending).error, /cancelled/);
  assert.equal(setup.calls.length, count);
});
test(
  "running requests are cancelled and duplicate IDs/concurrency are bounded",
  { timeout: 5000 },
  async (t) => {
    let started = 0;
    const setup = await tools(t, async (_file, _args, { signal }) => {
      started++;
      return new Promise((_resolve, reject) => {
        signal.addEventListener(
          "abort",
          () => reject(new Error("Extractor request cancelled.")),
          { once: true },
        );
      });
    });
    await setup.approve();
    const first = search();
    const second = search();
    const p1 = setup.service.request(first);
    const p2 = setup.service.request(second);
    assert.match((await setup.service.request(first)).error, /already pending/);
    assert.match(
      (await setup.service.request(search())).error,
      /already pending/,
    );
    while (started < 2) await new Promise((resolve) => setTimeout(resolve, 1));
    setup.service.cancelAll();
    assert.match((await p1).error, /cancelled/);
    assert.match((await p2).error, /cancelled/);
  },
);
test("forgetting tools clears trust without deleting executable files", async (t) => {
  const setup = await tools(t);
  await setup.approve();
  assert.equal((await setup.service.reset()).ok, true);
  assert.equal((await setup.service.getStatus()).configured, false);
  assert.equal(
    (await readFile(setup.extractor, "utf8")).startsWith("MZ"),
    true,
  );
  assert.match((await setup.service.request(search())).error, /Set up trusted/);
});
test("malformed configuration and malformed extractor output never become trusted results", async (t) => {
  const setup = await tools(t, async () => "{not-json");
  await writeFile(path.join(setup.dir, "bad-config.json"), "{broken");
  const bad = createYouTubeService({
    platform: "win32",
    configPath: path.join(setup.dir, "bad-config.json"),
  });
  assert.equal((await bad.getStatus()).configured, false);
  await setup.approve();
  assert.match((await setup.service.request(search())).error, /valid JSON/);
});
