import {
  validateYouTubeRequest,
  youtubeMediaUrl,
  youtubeVideoId,
  YOUTUBE_ID,
  YOUTUBE_LIMIT,
} from "../../shared/youtube-policy.mjs";
import type { YouTubeRequest } from "../../shared/youtube-policy.mjs";
import type { Video } from "../data";
import type { Playback, Stream } from "./peertube";
const object = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
const text = (v: unknown, fallback = "", max = 500) =>
  typeof v === "string" ? v.slice(0, max) : fallback;
const finite = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
function restricted(v: Record<string, unknown>) {
  return (
    (finite(v.age_limit) ?? 0) >= 18 ||
    (typeof v.availability === "string" &&
      !["public", "unlisted"].includes(v.availability))
  );
}
export function normalizeYouTubeVideo(raw: unknown): Video | null {
  const v = object(raw);
  if (
    typeof v.id !== "string" ||
    !YOUTUBE_ID.test(v.id) ||
    !text(v.title).trim() ||
    restricted(v)
  )
    return null;
  const channel = text(v.channel, text(v.uploader, "YouTube creator"), 100);
  const channelId = text(
    v.channel_id,
    text(v.uploader_id, `video:${v.id}`, 100),
    100,
  );
  const seconds = finite(v.duration);
  const duration =
    seconds === null
      ? "—"
      : seconds >= 3600
        ? `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, "0")}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`
        : `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`;
  const thumbnails = Array.isArray(v.thumbnails)
    ? v.thumbnails.map(object).reverse()
    : [];
  const thumbnail =
    youtubeMediaUrl(v.thumbnail, "thumbnail") ||
    thumbnails.map((t) => youtubeMediaUrl(t.url, "thumbnail")).find(Boolean) ||
    `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
  const views = finite(v.view_count);
  const date = text(v.upload_date);
  return {
    id: `youtube:${v.id}`,
    source: { kind: "youtube", videoId: v.id },
    channelId: `youtube:${channelId}`,
    title: text(v.title),
    channel,
    initials: channel
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0])
      .join("")
      .toUpperCase(),
    color: "#b96f5e",
    image: thumbnail,
    duration: v.is_live === true ? "LIVE" : duration,
    views:
      views === null
        ? "—"
        : new Intl.NumberFormat("en", {
            notation: "compact",
            maximumFractionDigits: 1,
          }).format(views),
    age: /^\d{8}$/.test(date)
      ? `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}`
      : "YouTube",
    category: "YouTube",
  };
}
export function normalizeYouTubeSearch(raw: unknown): Video[] {
  const v = object(raw);
  if (!Array.isArray(v.entries) || v.entries.length > YOUTUBE_LIMIT)
    throw new Error("The extractor returned an unexpected search result.");
  const records = v.entries
    .map(normalizeYouTubeVideo)
    .filter((v): v is Video => !!v);
  return [...new Map(records.map((v) => [v.id, v])).values()];
}
export function normalizeYouTubePlayback(
  raw: unknown,
  videoId: string,
): Playback {
  const v = object(raw);
  if (v.id !== videoId || !YOUTUBE_ID.test(videoId) || restricted(v))
    throw new Error("This public video is unavailable or restricted.");
  const formats = [
    v,
    ...(Array.isArray(v.formats) ? v.formats.map(object) : []),
  ];
  const streams: Stream[] = [];
  for (const f of formats) {
    const url = youtubeMediaUrl(f.url);
    if (
      !url ||
      !f.acodec ||
      f.acodec === "none" ||
      !f.vcodec ||
      f.vcodec === "none"
    )
      continue;
    const hls = ["m3u8", "m3u8_native"].includes(String(f.protocol));
    if (
      !hls &&
      (!["https", "http"].includes(String(f.protocol)) ||
        !["mp4", "webm"].includes(String(f.ext)))
    )
      continue;
    const height = finite(f.height);
    streams.push({
      url,
      kind: hls ? "hls" : f.ext === "webm" ? "webm" : "mp4",
      label: hls ? "Auto (HLS)" : height ? `${height}p` : "Direct",
    });
  }
  const unique = [...new Map(streams.map((s) => [s.url, s])).values()];
  if (!unique.length)
    throw new Error(
      "No compatible combined audio/video stream was returned. DASH merging and restricted streams are not supported.",
    );
  return {
    streams: unique,
    description: text(v.description, "", 4000),
    license: text(v.license, "See the creator’s license", 120),
  };
}
export async function requestYouTube(
  request: YouTubeRequest,
  signal?: AbortSignal,
): Promise<unknown> {
  validateYouTubeRequest(request);
  signal?.throwIfAborted();
  if (!window.desktop?.youtubeRequest)
    throw new Error(
      "Live YouTube requires the Windows desktop app and trusted yt-dlp/Deno setup. The browser preview cannot run executables.",
    );
  const cancel = () => window.desktop?.youtubeCancel?.(request.requestId);
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    const result = await window.desktop.youtubeRequest(request);
    signal?.throwIfAborted();
    if (!result.ok) throw new Error(result.error);
    return result.data;
  } finally {
    signal?.removeEventListener("abort", cancel);
  }
}
export async function searchYouTube(query: string, signal?: AbortSignal) {
  const id = /^[a-z][a-z0-9+.-]*:\/\//i.test(query.trim())
    ? youtubeVideoId(query)
    : null;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(query.trim()) && !id)
    throw new Error(
      "Paste a supported HTTPS YouTube video link, or enter search words. Other URL hosts and playlists are not accepted.",
    );
  const requestId = crypto.randomUUID();
  if (id) {
    const video = normalizeYouTubeVideo(
      await requestYouTube(
        { requestId, operation: "video", videoId: id },
        signal,
      ),
    );
    if (!video)
      throw new Error("This public video is unavailable or restricted.");
    return [video];
  }
  return normalizeYouTubeSearch(
    await requestYouTube({ requestId, operation: "search", query }, signal),
  );
}
export async function resolveYouTube(video: Video, signal?: AbortSignal) {
  if (video.source?.kind !== "youtube")
    throw new Error("This is not a YouTube video.");
  const { videoId } = video.source;
  return normalizeYouTubePlayback(
    await requestYouTube(
      { requestId: crypto.randomUUID(), operation: "video", videoId },
      signal,
    ),
    videoId,
  );
}
