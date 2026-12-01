import {
  buildPeerTubeUrl,
  readPeerTubeJson,
} from "../shared/peertube-policy.mjs";
let inFlight = 0;
export async function requestPeerTube(request) {
  let url;
  try {
    url = buildPeerTubeUrl(request);
  } catch (error) {
    return { ok: false, error: error.message };
  }
  if (inFlight >= 4)
    return {
      ok: false,
      error: "Too many media requests. Please wait a moment and retry.",
    };
  inFlight++;
  try {
    const response = await fetch(url, {
      redirect: "error",
      credentials: "omit",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    });
    return { ok: true, data: await readPeerTubeJson(response) };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof TypeError || error.name === "TimeoutError"
          ? "Could not reach this instance. Check your connection, retry, or choose another instance."
          : error.message || "Could not load this media request.",
    };
  } finally {
    inFlight--;
  }
}
