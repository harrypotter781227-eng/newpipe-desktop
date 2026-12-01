import {
  PEERTUBE_INSTANCES,
  UUID_PATTERN,
  publicHttpsUrl,
} from "../shared/peertube-policy.mjs";
import type { InstanceId } from "../shared/peertube-policy.mjs";
import type { Video } from "./data";
import { YOUTUBE_ID, youtubeMediaUrl } from "../shared/youtube-policy.mjs";
export type SourcePreferences = {
  provider: "demo" | "peertube" | "youtube";
  instance: InstanceId;
};
export function isSourcePreferences(
  value: unknown,
): value is SourcePreferences {
  if (!value || typeof value !== "object") return false;
  const v = value as SourcePreferences;
  return (
    ["demo", "peertube", "youtube"].includes(v.provider) &&
    PEERTUBE_INSTANCES.some((i) => i.id === v.instance)
  );
}
export function isRemoteCatalog(value: unknown): value is Video[] {
  return (
    Array.isArray(value) &&
    value.every((v) => {
      if (v?.source?.kind === "youtube") {
        return (
          typeof v.source.videoId === "string" &&
          YOUTUBE_ID.test(v.source.videoId) &&
          v.id === `youtube:${v.source.videoId}` &&
          [
            "title",
            "channel",
            "initials",
            "duration",
            "views",
            "age",
            "category",
            "channelId",
          ].every((k) => typeof v[k] === "string" && v[k].length <= 500) &&
          v.channelId.startsWith("youtube:") &&
          v.color === "#b96f5e" &&
          !!youtubeMediaUrl(v.image, "thumbnail")
        );
      }
      if (
        !v ||
        typeof v !== "object" ||
        !v.source ||
        v.source.kind !== "peertube" ||
        !PEERTUBE_INSTANCES.some((i) => i.id === v.source.instance) ||
        typeof v.source.uuid !== "string" ||
        !UUID_PATTERN.test(v.source.uuid)
      )
        return false;
      return (
        v.id === `peertube:${v.source.instance}:${v.source.uuid}` &&
        [
          "title",
          "channel",
          "initials",
          "duration",
          "views",
          "age",
          "category",
          "channelId",
        ].every((k) => typeof v[k] === "string" && v[k].length <= 500) &&
        v.color === "#7a8c68" &&
        (v.image === "forest" || !!publicHttpsUrl(v.image))
      );
    })
  );
}
// Keep recently seen records plus every referenced saved/history/playlist/queue record.
// Stream URLs are never part of Video, so expired stream URLs cannot be replayed from storage.
export function mergeCatalog(
  previous: Video[],
  incoming: Video[],
  pinned: Set<string>,
): Video[] {
  const records = [
    ...new Map([...incoming, ...previous].map((v) => [v.id, v])).values(),
  ];
  // The newest incoming metadata must win when revisiting a video.
  const fresh = new Map(incoming.map((v) => [v.id, v]));
  return records
    .filter((v, index) => index < 300 || pinned.has(v.id))
    .map((v) => fresh.get(v.id) || v);
}
