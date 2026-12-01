// Shared by the renderer and Electron: the renderer never supplies an arbitrary API URL.
export const PEERTUBE_INSTANCES = Object.freeze([
  Object.freeze({
    id: "tilvids",
    name: "TILvids",
    origin: "https://tilvids.com",
    description: "Independent educational videos",
  }),
  Object.freeze({
    id: "framatube",
    name: "Framatube",
    origin: "https://framatube.org",
    description: "Free culture and open communities",
  }),
]);
export const PAGE_SIZE = 12;
export const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function getInstance(id) {
  const instance = PEERTUBE_INSTANCES.find((item) => item.id === id);
  if (!instance) throw new Error("Choose a supported PeerTube instance.");
  return instance;
}
export function buildPeerTubeUrl(request) {
  if (!request || typeof request !== "object" || Array.isArray(request))
    throw new Error("Invalid media request.");
  const instance = getInstance(request.instance);
  const { operation } = request;
  if (operation === "details") {
    if (
      typeof request.videoId !== "string" ||
      !UUID_PATTERN.test(request.videoId)
    )
      throw new Error("Invalid PeerTube video ID.");
    return new URL(`/api/v1/videos/${request.videoId}`, instance.origin).href;
  }
  if (!["browse", "trending", "search"].includes(operation))
    throw new Error("Unsupported media operation.");
  const start = request.start ?? 0;
  if (!Number.isInteger(start) || start < 0 || start > 10000)
    throw new Error("Invalid page offset.");
  const url = new URL(
    operation === "search" ? "/api/v1/search/videos" : "/api/v1/videos",
    instance.origin,
  );
  url.searchParams.set("start", String(start));
  url.searchParams.set("count", String(PAGE_SIZE));
  url.searchParams.set("nsfw", "false");
  url.searchParams.set("isLocal", "true");
  if (operation === "search") {
    if (
      typeof request.query !== "string" ||
      !request.query.trim() ||
      request.query.length > 200 ||
      /[\u0000-\u001f\u007f]/.test(request.query)
    )
      throw new Error(
        "Search must contain 1–200 characters without control characters.",
      );
    url.searchParams.set("search", request.query.trim());
    url.searchParams.set("searchTarget", "local");
  } else
    url.searchParams.set(
      "sort",
      operation === "trending" ? "-trending" : "-publishedAt",
    );
  return url.href;
}
// HTTPS only; no credentials, custom ports, IP literals, single-label/private hostnames,
// or IP-like alternate encodings. This is not an arbitrary privileged fetch API.
export function publicHttpsUrl(value, base) {
  if (typeof value !== "string" || !value || value.length > 8192) return null;
  try {
    const url = new URL(value, base);
    const host = url.hostname.toLowerCase();
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      !host.includes(".") ||
      !/^[a-z0-9.-]+$/.test(host) ||
      !/[a-z]/.test(host.split(".").at(-1)) ||
      /(^|\.)(localhost|local|internal|test|invalid|example|home|lan)$/.test(
        host,
      ) ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    )
      return null;
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}
export async function readPeerTubeJson(response) {
  const rejectResponse = async (message) => {
    await response.body?.cancel().catch(() => {});
    throw new Error(message);
  };
  if (!response.ok) {
    if (response.status === 429)
      return rejectResponse(
        "This instance is busy. Please wait a moment and retry.",
      );
    if (response.status === 404)
      return rejectResponse(
        "This video or endpoint is no longer available on the instance.",
      );
    return rejectResponse(
      `PeerTube returned HTTP ${response.status}. Please retry or choose another instance.`,
    );
  }
  if (
    !(response.headers.get("content-type") || "").toLowerCase().includes("json")
  )
    return rejectResponse(
      "The instance did not return a PeerTube JSON response.",
    );
  if (Number(response.headers.get("content-length")) > MAX_RESPONSE_BYTES)
    return rejectResponse("The media response was too large.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("The media response was empty.");
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES)
        throw new Error("The media response was too large.");
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error("The instance returned invalid JSON.");
  }
}
