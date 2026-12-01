export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
export const REQUEST_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const YOUTUBE_LIMIT = 12;
export function youtubeVideoId(input) {
  if (typeof input !== "string") return null;
  const value = input.trim();
  if (YOUTUBE_ID.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return null;
    let id;
    if (url.hostname === "youtu.be" && /^\/[^/]+\/?$/.test(url.pathname))
      id = url.pathname.split("/")[1];
    else if (
      ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)
    ) {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else if (/^\/(shorts|live|embed)\/[^/]+\/?$/.test(url.pathname))
        id = url.pathname.split("/")[2];
    }
    return typeof id === "string" && YOUTUBE_ID.test(id) ? id : null;
  } catch {
    return null;
  }
}
export function validateYouTubeRequest(request) {
  if (
    !request ||
    typeof request !== "object" ||
    Array.isArray(request) ||
    typeof request.requestId !== "string" ||
    !REQUEST_ID.test(request.requestId)
  )
    throw new Error("Invalid extractor request.");
  if (request.operation === "video") {
    if (
      typeof request.videoId !== "string" ||
      !YOUTUBE_ID.test(request.videoId)
    )
      throw new Error("Invalid YouTube video ID.");
  } else if (request.operation === "search") {
    if (
      typeof request.query !== "string" ||
      !request.query.trim() ||
      request.query.length > 200 ||
      /[\u0000-\u001f\u007f]/.test(request.query)
    )
      throw new Error(
        "Search must contain 1–200 characters without control characters.",
      );
  } else throw new Error("Unsupported YouTube operation.");
  return request;
}
export function youtubeArgs(request, runtimePath) {
  validateYouTubeRequest(request);
  if (typeof runtimePath !== "string" || !runtimePath)
    throw new Error("Select a trusted Deno runtime first.");
  const args = [
    "--ignore-config",
    "--no-plugin-dirs",
    "--no-remote-components",
    "--no-js-runtimes",
    "--js-runtimes",
    `deno:${runtimePath}`,
    "--extractor-args",
    "youtube-ejs:jitless=true",
    "--no-update",
    "--no-cache-dir",
    "--no-cookies",
    "--no-cookies-from-browser",
    "--proxy",
    "",
    "--no-color",
    "--no-progress",
    "--no-warnings",
    "--skip-download",
    "--dump-single-json",
    "--socket-timeout",
    "15",
    "--retries",
    "1",
    "--extractor-retries",
    "1",
    "--age-limit",
    "17",
  ];
  if (request.operation === "search")
    args.push(
      "--flat-playlist",
      "--playlist-end",
      String(YOUTUBE_LIMIT),
      "--",
      `ytsearch${YOUTUBE_LIMIT}:${request.query.trim()}`,
    );
  else
    args.push(
      "--no-playlist",
      "--format",
      "best[ext=mp4][vcodec!=none][acodec!=none]/best[ext=webm][vcodec!=none][acodec!=none]",
      "--",
      `https://www.youtube.com/watch?v=${request.videoId}`,
    );
  return args;
}
export function youtubeMediaUrl(value, type = "stream") {
  if (typeof value !== "string" || value.length > 16384) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return null;
    const host = url.hostname.toLowerCase();
    const allowed =
      type === "thumbnail" ? ["ytimg.com", "ggpht.com"] : ["googlevideo.com"];
    if (
      !allowed.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))
    )
      return null;
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}
