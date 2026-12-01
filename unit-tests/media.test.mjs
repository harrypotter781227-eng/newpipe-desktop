import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPeerTubeUrl,
  getInstance,
  MAX_RESPONSE_BYTES,
  publicHttpsUrl,
  readPeerTubeJson,
} from "../shared/peertube-policy.mjs";
import {
  normalizePage,
  normalizePlayback,
  normalizeVideo,
} from "../src/providers/peertube.ts";
import {
  isRemoteCatalog,
  isSourcePreferences,
  mergeCatalog,
} from "../src/library.ts";
import { requestPeerTube } from "../electron/peertube.mjs";
const uuid = "11111111-1111-4111-8111-111111111111";
const raw = (extra = {}) => ({
  uuid,
  name: "A real video",
  duration: 3723,
  views: 12400,
  nsfw: false,
  publishedAt: "2026-11-01T00:00:00Z",
  thumbnailPath: "/static/thumbnails/video.jpg",
  category: { label: "Education" },
  channel: { name: "creator", displayName: "A Creator", host: "tilvids.com" },
  ...extra,
});
const jsonResponse = (data, options = {}) =>
  new Response(JSON.stringify(data), {
    headers: { "content-type": "application/json", ...options.headers },
    ...options,
  });

test("API policy fixes the origin, page size, safe-content filter and local scope", () => {
  const url = new URL(
    buildPeerTubeUrl({ instance: "tilvids", operation: "browse" }),
  );
  assert.equal(url.origin, "https://tilvids.com");
  assert.equal(url.pathname, "/api/v1/videos");
  assert.equal(url.searchParams.get("nsfw"), "false");
  assert.equal(url.searchParams.get("isLocal"), "true");
  assert.equal(url.searchParams.get("count"), "12");
  assert.equal(url.searchParams.get("start"), "0");
  assert.equal(url.searchParams.get("sort"), "-publishedAt");
  assert.equal(
    new URL(
      buildPeerTubeUrl({
        instance: "framatube",
        operation: "trending",
        start: 12,
      }),
    ).searchParams.get("sort"),
    "-trending",
  );
});
test("search terms are URL-encoded, not interpreted as additional parameters", () => {
  const query = "a&nsfw=true/#?nature";
  const url = new URL(
    buildPeerTubeUrl({ instance: "tilvids", operation: "search", query }),
  );
  assert.equal(url.searchParams.get("search"), query);
  assert.equal(url.searchParams.get("nsfw"), "false");
  assert.equal(url.pathname, "/api/v1/search/videos");
});
test("policy rejects unapproved instances, endpoints, path traversal, and invalid offsets", () => {
  for (const request of [
    null,
    [],
    { instance: "https://127.0.0.1", operation: "browse" },
    { instance: "tilvids", operation: "delete" },
    { instance: "tilvids", operation: "details", videoId: "../../etc/passwd" },
    ...[-1, 1.5, 10001, "0", NaN].map((start) => ({
      instance: "tilvids",
      operation: "browse",
      start,
    })),
  ])
    assert.throws(() => buildPeerTubeUrl(request));
  assert.throws(() => getInstance("__proto__"));
  assert.equal(
    new URL(
      buildPeerTubeUrl({
        instance: "tilvids",
        operation: "details",
        videoId: uuid,
      }),
    ).pathname,
    `/api/v1/videos/${uuid}`,
  );
});
test("policy bounds search strings", () => {
  for (const query of ["", " ", "\nhello", "a".repeat(201), 123])
    assert.throws(() =>
      buildPeerTubeUrl({ instance: "tilvids", operation: "search", query }),
    );
});
test("asset/stream URLs reject local, private, credentialed and non-HTTPS destinations", () => {
  for (const url of [
    "http://tilvids.com/v.mp4",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "data:video/mp4,x",
    "https://127.0.0.1/x",
    "https://2130706433/x",
    "https://[::1]/x",
    "https://localhost/x",
    "https://a.local/x",
    "https://a.internal/x",
    "https://home/x",
    "https://user:password@tilvids.com/x",
    "https://tilvids.com:9000/x",
  ])
    assert.equal(publicHttpsUrl(url), null, url);
  assert.equal(
    publicHttpsUrl("/static/a.mp4", "https://tilvids.com"),
    "https://tilvids.com/static/a.mp4",
  );
  assert.equal(
    publicHttpsUrl("https://cdn.tilvids.com/v.mp4#fragment"),
    "https://cdn.tilvids.com/v.mp4",
  );
});
test("reader accepts JSON and returns useful HTTP, content-type and parse errors", async () => {
  assert.deepEqual(await readPeerTubeJson(jsonResponse({ data: [] })), {
    data: [],
  });
  await assert.rejects(
    readPeerTubeJson(new Response("", { status: 429 })),
    /busy/,
  );
  await assert.rejects(
    readPeerTubeJson(new Response("", { status: 404 })),
    /no longer available/,
  );
  await assert.rejects(
    readPeerTubeJson(new Response("", { status: 503 })),
    /HTTP 503/,
  );
  await assert.rejects(
    readPeerTubeJson(new Response("<html>no</html>")),
    /JSON response/,
  );
  await assert.rejects(
    readPeerTubeJson(
      new Response("{", { headers: { "content-type": "application/json" } }),
    ),
    /invalid JSON/,
  );
});
test("reader bounds both declared and chunked JSON response sizes", async () => {
  await assert.rejects(
    readPeerTubeJson(
      new Response("{}", {
        headers: {
          "content-type": "application/json",
          "content-length": String(MAX_RESPONSE_BYTES + 1),
        },
      }),
    ),
    /too large/,
  );
  let cancelled = false;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(MAX_RESPONSE_BYTES));
      controller.enqueue(new Uint8Array(1));
    },
    cancel() {
      cancelled = true;
    },
  });
  await assert.rejects(
    readPeerTubeJson(
      new Response(body, { headers: { "content-type": "application/json" } }),
    ),
    /too large/,
  );
  assert.equal(cancelled, true);
});
test("normalizer creates namespaced identities and safe catalog metadata", () => {
  const video = normalizeVideo(raw(), "tilvids");
  assert.equal(video.id, `peertube:tilvids:${uuid}`);
  assert.equal(video.channelId, "peertube:tilvids.com:creator");
  assert.equal(video.duration, "1:02:03");
  assert.equal(video.views, "12.4K");
  assert.equal(video.image, "https://tilvids.com/static/thumbnails/video.jpg");
  assert.equal(video.age, "Nov 1, 2026");
  assert.equal(
    normalizeVideo(raw({ thumbnailPath: "javascript:alert(1)" }), "tilvids")
      .image,
    "forest",
  );
  assert.equal(
    normalizeVideo(raw({ duration: -1, isLive: true }), "tilvids").duration,
    "LIVE",
  );
  assert.equal(normalizeVideo(raw({ nsfw: true }), "tilvids"), null);
  assert.equal(normalizeVideo(raw({ uuid: "bad" }), "tilvids"), null);
  assert.equal(normalizeVideo(raw({ name: "" }), "tilvids"), null);
});
test("page pagination counts raw entries while skipping malformed/NSFW and duplicate videos", () => {
  const result = normalizePage(
    { total: 20, data: [raw(), raw(), { uuid: "bad" }, raw({ nsfw: true })] },
    "tilvids",
  );
  assert.equal(result.videos.length, 1);
  assert.equal(result.nextStart, 4);
  assert.equal(
    normalizePage({ total: 20, data: [] }, "tilvids").nextStart,
    null,
  );
  for (const response of [
    {},
    { data: [], total: "1" },
    { data: [], total: -1 },
    { total: 13, data: Array(13).fill(raw()) },
  ])
    assert.throws(() => normalizePage(response, "tilvids"));
});
test("resolver keeps progressive MP4 and HLS distinct and ignores video-only fragments", () => {
  const result = normalizePlayback(
    raw({
      files: [
        {
          fileUrl: "/static/web-videos/360.mp4",
          resolution: { id: 360, label: "360p" },
        },
        {
          fileUrl: "/static/web-videos/720.mp4",
          resolution: { id: 720, label: "720p" },
        },
        { fileUrl: "/static/web-videos/silent.mp4", hasAudio: false },
        { fileUrl: "http://127.0.0.1/private.mp4" },
      ],
      streamingPlaylists: [
        {
          type: 1,
          playlistUrl: "/static/streaming-playlists/hls/master.m3u8",
          files: [{ fileUrl: "/fragmented.mp4" }],
        },
      ],
      licence: { label: "Attribution" },
    }),
    "tilvids",
    uuid,
  );
  assert.deepEqual(
    result.streams.map((s) => [s.kind, s.label]),
    [
      ["mp4", "720p"],
      ["mp4", "360p"],
      ["hls", "Auto (HLS)"],
    ],
  );
  assert.equal(result.license, "Attribution");
  assert.throws(
    () => normalizePlayback(raw({ files: [] }), "tilvids", uuid),
    /No supported/,
  );
  assert.throws(
    () => normalizePlayback(raw({ uuid: "bad" }), "tilvids", uuid),
    /unexpected/,
  );
  assert.throws(
    () => normalizePlayback(raw({ nsfw: true }), "tilvids", uuid),
    /restricted/,
  );
});
test("HLS-only videos resolve without treating fragmented MP4 as progressive", () => {
  const result = normalizePlayback(
    raw({
      files: [],
      streamingPlaylists: [
        {
          type: 1,
          playlistUrl: "/hls/master.m3u8",
          files: [{ fileUrl: "/hls/video-only.mp4" }],
        },
      ],
    }),
    "tilvids",
    uuid,
  );
  assert.equal(result.streams.length, 1);
  assert.equal(result.streams[0].kind, "hls");
});
test("source and catalog validators safely reject malformed persistent data", () => {
  assert.equal(
    isSourcePreferences({ provider: "peertube", instance: "tilvids" }),
    true,
  );
  assert.equal(
    isSourcePreferences({ provider: "peertube", instance: "localhost" }),
    false,
  );
  assert.equal(isSourcePreferences(null), false);
  const video = normalizeVideo(raw(), "tilvids");
  assert.equal(isRemoteCatalog([video]), true);
  assert.equal(isRemoteCatalog([null]), false);
  assert.equal(
    isRemoteCatalog([{ ...video, image: "http://127.0.0.1/x" }]),
    false,
  );
});
test("cache keeps fresh metadata, a bounded recent window, and pinned library records", () => {
  const original = normalizeVideo(raw(), "tilvids");
  const updated = { ...original, title: "Updated title" };
  const existing = Array.from({ length: 400 }, (_, i) => ({
    ...original,
    id: `record-${i}`,
  }));
  const merged = mergeCatalog(
    [original, ...existing],
    [updated],
    new Set(["record-399"]),
  );
  assert.equal(merged[0].title, "Updated title");
  assert.equal(merged.length, 301);
  assert.equal(merged.at(-1).id, "record-399");
  assert.equal("streams" in updated, false);
});
test("native transport validates before fetching and disables redirects/credentials", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, options });
    return jsonResponse({ data: [], total: 0 });
  });
  assert.equal(
    (await requestPeerTube({ instance: "localhost", operation: "browse" })).ok,
    false,
  );
  assert.equal(calls.length, 0);
  assert.equal(
    (await requestPeerTube({ instance: "tilvids", operation: "browse" })).ok,
    true,
  );
  assert.equal(calls[0].options.redirect, "error");
  assert.equal(calls[0].options.credentials, "omit");
  assert.equal(new URL(calls[0].url).origin, "https://tilvids.com");
});
test("native transport contains network failures instead of exposing a stack trace", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("fetch failed");
  });
  const result = await requestPeerTube({
    instance: "tilvids",
    operation: "browse",
  });
  assert.equal(result.ok, false);
  assert.match(result.error, /Could not reach/);
  assert.equal("stack" in result, false);
});
test("native transport limits concurrent requests", async (t) => {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  t.mock.method(globalThis, "fetch", async () => {
    await gate;
    return jsonResponse({ data: [], total: 0 });
  });
  const requests = Array.from({ length: 4 }, () =>
    requestPeerTube({ instance: "tilvids", operation: "browse" }),
  );
  const overflow = await requestPeerTube({
    instance: "tilvids",
    operation: "browse",
  });
  assert.equal(overflow.ok, false);
  assert.match(overflow.error, /Too many/);
  release();
  assert.equal(
    (await Promise.all(requests)).every((result) => result.ok),
    true,
  );
});
