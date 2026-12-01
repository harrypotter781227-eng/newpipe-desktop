import type { Video } from "../data";
import { getInstance } from "../../shared/peertube-policy.mjs";
import { resolvePeerTube } from "./peertube";
import { resolveYouTube } from "./youtube";
export function mediaSourceName(video: Video) {
  return video.source?.kind === "youtube"
    ? "YouTube"
    : video.source?.kind === "peertube"
      ? getInstance(video.source.instance).name
      : "Offline demo";
}
export function resolveMedia(video: Video, signal?: AbortSignal) {
  return video.source?.kind === "youtube"
    ? resolveYouTube(video, signal)
    : resolvePeerTube(video, signal);
}
