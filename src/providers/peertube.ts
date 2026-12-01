import {
  buildPeerTubeUrl,
  getInstance,
  PAGE_SIZE,
  publicHttpsUrl,
  readPeerTubeJson,
  UUID_PATTERN,
} from "../../shared/peertube-policy.mjs";
import type {
  InstanceId,
  PeerTubeRequest,
} from "../../shared/peertube-policy.mjs";
import type { Video } from "../data";

export type Stream = {
  url: string;
  kind: "mp4" | "webm" | "hls";
  label: string;
};
export type RemotePage = {
  videos: Video[];
  total: number;
  nextStart: number | null;
};
export type Playback = {
  streams: Stream[];
  description: string;
  license: string;
};
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const text = (value: unknown, fallback = "", max = 500) =>
  typeof value === "string" ? value.slice(0, max) : fallback;
const number = (value: unknown, fallback = 0) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : fallback;
const formatViews = (value: number) =>
  new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
function duration(seconds: number) {
  const n = Math.floor(seconds);
  return n >= 3600
    ? `${Math.floor(n / 3600)}:${String(Math.floor(n / 60) % 60).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`
    : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
}
export function normalizeVideo(
  raw: unknown,
  instanceId: InstanceId,
): Video | null {
  const v = object(raw);
  if (
    typeof v.uuid !== "string" ||
    !UUID_PATTERN.test(v.uuid) ||
    !text(v.name).trim() ||
    v.nsfw === true
  )
    return null;
  const instance = getInstance(instanceId);
  const channel = object(v.channel);
  const channelHost = text(
    channel.host,
    new URL(instance.origin).hostname,
    255,
  );
  const channelName = text(channel.name, "", 100);
  const displayName = text(
    channel.displayName,
    channelName || "PeerTube creator",
    100,
  );
  const published = new Date(text(v.publishedAt));
  return {
    id: `peertube:${instanceId}:${v.uuid.toLowerCase()}`,
    title: text(v.name),
    channel: displayName,
    channelId: `peertube:${channelHost}:${channelName || v.uuid}`,
    initials: displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0])
      .join("")
      .toUpperCase(),
    color: "#7a8c68",
    image: publicHttpsUrl(v.thumbnailPath, instance.origin) || "forest",
    duration: v.isLive === true ? "LIVE" : duration(number(v.duration)),
    views: formatViews(number(v.views)),
    age: Number.isFinite(published.getTime())
      ? published.toLocaleDateString("en", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        })
      : "PeerTube",
    category: text(object(v.category).label, "Other", 80) || "Other",
    source: {
      kind: "peertube",
      instance: instanceId,
      uuid: v.uuid.toLowerCase(),
    },
  };
}
export function normalizePage(
  raw: unknown,
  instance: InstanceId,
  start = 0,
): RemotePage {
  const response = object(raw);
  if (
    !Array.isArray(response.data) ||
    typeof response.total !== "number" ||
    !Number.isFinite(response.total) ||
    response.total < 0 ||
    response.data.length > PAGE_SIZE
  )
    throw new Error("The instance returned an unexpected video list.");
  const records = response.data
    .map((v) => normalizeVideo(v, instance))
    .filter((v): v is Video => !!v);
  const unique = [...new Map(records.map((v) => [v.id, v])).values()];
  const next = start + response.data.length;
  return {
    videos: unique,
    total: response.total,
    nextStart:
      response.data.length > 0 && next < response.total && next <= 10000
        ? next
        : null,
  };
}
export function normalizePlayback(
  raw: unknown,
  instanceId: InstanceId,
  uuid: string,
): Playback {
  const v = object(raw);
  if (
    typeof v.uuid !== "string" ||
    v.uuid.toLowerCase() !== uuid.toLowerCase() ||
    v.nsfw === true
  )
    throw new Error("The instance returned an unexpected or restricted video.");
  const origin = getInstance(instanceId).origin;
  const files = (Array.isArray(v.files) ? v.files : [])
    .map(object)
    .filter((f) => f.hasAudio !== false && f.hasVideo !== false);
  const progressive = files
    .map((f) => ({
      file: f,
      url: publicHttpsUrl(f.fileUrl, origin),
      resolution: number(object(f.resolution).id),
    }))
    .filter((f) => f.url && /\.mp4$/i.test(new URL(f.url).pathname))
    .sort((a, b) => b.resolution - a.resolution);
  const streams: Stream[] = progressive.map((f) => ({
    url: f.url!,
    kind: "mp4",
    label: text(object(f.file.resolution).label, `${f.resolution}p`, 30),
  }));
  for (const rawPlaylist of Array.isArray(v.streamingPlaylists)
    ? v.streamingPlaylists
    : []) {
    const playlist = object(rawPlaylist);
    const url = publicHttpsUrl(playlist.playlistUrl, origin);
    if (playlist.type === 1 && url && /\.m3u8$/i.test(new URL(url).pathname))
      streams.push({ url, kind: "hls", label: "Auto (HLS)" });
  }
  if (!streams.length)
    throw new Error(
      "No supported MP4 or HLS stream is available for this video.",
    );
  return {
    streams,
    description: text(v.description, "", 4000),
    license: text(object(v.licence).label, "License not specified", 120),
  };
}
export async function peerTubeRequest(
  request: PeerTubeRequest,
  signal?: AbortSignal,
): Promise<unknown> {
  const url = buildPeerTubeUrl(request);
  signal?.throwIfAborted();
  if (window.desktop?.mediaRequest) {
    const result = await window.desktop.mediaRequest(request);
    signal?.throwIfAborted();
    if (!result.ok) throw new Error(result.error);
    return result.data;
  }
  try {
    const response = await fetch(url, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      headers: { Accept: "application/json" },
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000),
    });
    return await readPeerTubeJson(response);
  } catch (error) {
    if (signal?.aborted) throw error;
    if (
      error instanceof TypeError ||
      (error instanceof DOMException && error.name === "TimeoutError")
    )
      throw new Error(
        "Could not reach this instance. Check your connection, retry, or try the Windows app if your browser blocks cross-origin requests.",
      );
    throw error;
  }
}
export async function fetchPeerTubePage(
  request: Extract<
    PeerTubeRequest,
    { operation: "browse" | "trending" | "search" }
  >,
  signal?: AbortSignal,
) {
  return normalizePage(
    await peerTubeRequest(request, signal),
    request.instance,
    request.start,
  );
}
export async function resolvePeerTube(video: Video, signal?: AbortSignal) {
  if (video.source?.kind !== "peertube")
    throw new Error("This is not a PeerTube video.");
  const { instance, uuid } = video.source;
  return normalizePlayback(
    await peerTubeRequest(
      { operation: "details", instance, videoId: uuid },
      signal,
    ),
    instance,
    uuid,
  );
}
export const channelKey = (video: Video) => video.channelId || video.channel;
