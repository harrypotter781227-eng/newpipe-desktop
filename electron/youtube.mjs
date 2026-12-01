import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  mkdir,
  mkdtemp,
  open,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { runExtractor } from "./extractor-process.mjs";
import {
  REQUEST_ID,
  validateYouTubeRequest,
  youtubeArgs,
  YOUTUBE_LIMIT,
} from "../shared/youtube-policy.mjs";

const names = { extractor: "yt-dlp.exe", runtime: "deno.exe" };
const versions = {
  extractor: /^\d{4}\.\d{2}\.\d{2}[A-Za-z0-9.+_-]{0,40}$/,
  runtime: /^\d+\.\d+\.\d+$/,
};
async function fingerprint(filePath, tool) {
  if (
    !Object.hasOwn(names, tool) ||
    typeof filePath !== "string" ||
    !path.isAbsolute(filePath) ||
    filePath.startsWith("\\\\")
  )
    throw new Error("Choose a local trusted Windows executable.");
  const canonical = await realpath(filePath);
  if (
    canonical.startsWith("\\\\") ||
    path.basename(canonical).toLowerCase() !== names[tool]
  )
    throw new Error(
      `Select the official ${names[tool]} executable without renaming it.`,
    );
  const info = await stat(canonical);
  if (!info.isFile() || info.size < 2 || info.size > 200 * 1024 * 1024)
    throw new Error("The selected executable has an unsupported size or type.");
  const file = await open(canonical, "r");
  const header = Buffer.alloc(2);
  try {
    await file.read(header, 0, 2, 0);
  } finally {
    await file.close();
  }
  if (header.toString("ascii") !== "MZ")
    throw new Error(
      "Select a Windows executable, not a script, shortcut, or archive.",
    );
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(canonical)) hash.update(chunk);
  return { path: canonical, sha256: hash.digest("hex") };
}
const metadataFields = [
  "id",
  "title",
  "channel",
  "channel_id",
  "uploader",
  "uploader_id",
  "duration",
  "view_count",
  "upload_date",
  "timestamp",
  "thumbnail",
  "categories",
  "age_limit",
  "availability",
  "is_live",
  "live_status",
  "description",
  "license",
];
const formatFields = [
  "url",
  "protocol",
  "ext",
  "vcodec",
  "acodec",
  "height",
  "format_id",
  "format_note",
];
function pick(raw, fields) {
  return Object.fromEntries(
    fields
      .filter((key) => Object.hasOwn(raw, key))
      .map((key) => [key, raw[key]]),
  );
}
function sanitizeMetadata(value) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("The extractor returned invalid video metadata.");
  const result = pick(value, metadataFields);
  if (Array.isArray(value.thumbnails))
    result.thumbnails = value.thumbnails
      .slice(0, 32)
      .map((t) =>
        t && typeof t === "object" ? pick(t, ["url", "width", "height"]) : {},
      );
  return result;
}
export function createYouTubeService({
  configPath,
  platform = process.platform,
  run = runExtractor,
} = {}) {
  let config = {};
  let loading;
  let configuring = false;
  let setupAbort = null;
  let generation = 0;
  const requests = new Map();
  const supported = platform === "win32";
  function load() {
    if (loading) return loading;
    loading = (async () => {
      try {
        if ((await stat(configPath)).size > 16384) return;
        const value = JSON.parse(await readFile(configPath, "utf8"));
        for (const tool of Object.keys(names)) {
          const item = value?.[tool];
          if (
            item &&
            typeof item.path === "string" &&
            path.isAbsolute(item.path) &&
            !item.path.startsWith("\\\\") &&
            /^[a-f0-9]{64}$/.test(item.sha256) &&
            typeof item.version === "string" &&
            versions[tool].test(item.version)
          )
            config[tool] = item;
        }
      } catch {
        /* Missing or malformed configuration requires explicit setup. */
      }
    })();
    return loading;
  }
  const getStatus = async () => {
    await load();
    return {
      supported,
      configured: supported && !!config.extractor,
      runtimeConfigured: supported && !!config.runtime,
      version: config.extractor?.version,
      runtimeVersion: config.runtime?.version,
    };
  };
  async function persist(next) {
    await mkdir(path.dirname(configPath), { recursive: true });
    const temp = `${configPath}.${randomUUID()}.tmp`;
    try {
      await writeFile(temp, JSON.stringify(next), { mode: 0o600 });
      await rename(temp, configPath);
    } finally {
      await rm(temp, { force: true }).catch(() => {});
    }
    config = next;
  }
  const cancel = (requestId) => {
    if (typeof requestId === "string" && REQUEST_ID.test(requestId))
      requests.get(requestId)?.abort();
  };
  const cancelAll = () => {
    generation++;
    setupAbort?.abort();
    for (const abort of requests.values()) abort.abort();
  };
  async function execute(executable, args, options) {
    const cwd = await mkdtemp(path.join(os.tmpdir(), "newpipe-extract-"));
    try {
      return await run(executable, args, { ...options, cwd });
    } finally {
      await rm(cwd, {
        recursive: true,
        force: true,
        maxRetries: 2,
        retryDelay: 100,
      }).catch(() => {});
    }
  }
  async function approveExecutable(tool, filePath) {
    if (!supported)
      return {
        ok: false,
        error: "YouTube extraction currently requires the Windows desktop app.",
      };
    if (!Object.hasOwn(names, tool) || configuring)
      return { ok: false, error: "Finish the current setup dialog first." };
    configuring = true;
    cancelAll();
    setupAbort = new AbortController();
    const signal = setupAbort.signal;
    try {
      await load();
      const item = await fingerprint(filePath, tool);
      const output = await execute(
        item.path,
        tool === "extractor"
          ? [
              "--ignore-config",
              "--no-plugin-dirs",
              "--no-remote-components",
              "--no-js-runtimes",
              "--version",
            ]
          : ["--version"],
        { timeoutMs: 10000, maxBytes: 4096, signal },
      );
      if (signal.aborted) throw new Error("Tool verification cancelled.");
      const version =
        tool === "extractor"
          ? output.trim()
          : /^deno (\d+\.\d+\.\d+)\b/m.exec(output)?.[1];
      if (
        !version ||
        !versions[tool].test(version) ||
        (tool === "extractor" && version.slice(0, 10) < "2025.11.12") ||
        (tool === "runtime" && Number(version.split(".")[0]) < 2)
      )
        throw new Error(
          "Use a current official yt-dlp executable (2025.11.12+) and Deno 2+.",
        );
      const rechecked = await fingerprint(item.path, tool);
      if (rechecked.sha256 !== item.sha256)
        throw new Error(
          "The executable changed during verification. Select it again.",
        );
      if (signal.aborted) throw new Error("Tool verification cancelled.");
      await persist({ ...config, [tool]: { ...item, version } });
      return { ok: true, data: await getStatus() };
    } catch (error) {
      return {
        ok: false,
        error: error?.code
          ? "The selected executable could not be read or saved. Choose a local trusted file and retry."
          : error.message || "Could not verify this tool.",
      };
    } finally {
      configuring = false;
      setupAbort = null;
    }
  }
  async function reset() {
    if (configuring)
      return { ok: false, error: "Finish the current setup operation first." };
    configuring = true;
    cancelAll();
    await load();
    try {
      await persist({});
      return { ok: true, data: await getStatus() };
    } catch {
      return {
        ok: false,
        error: "Could not clear the saved extractor configuration.",
      };
    } finally {
      configuring = false;
    }
  }
  async function request(input) {
    let request;
    try {
      request = validateYouTubeRequest(input);
    } catch (error) {
      return { ok: false, error: error.message };
    }
    if (!supported)
      return {
        ok: false,
        error: "YouTube extraction currently requires the Windows desktop app.",
      };
    if (requests.size >= 2 || requests.has(request.requestId))
      return {
        ok: false,
        error:
          "An extractor request is already pending. Wait or cancel it before retrying.",
      };
    // Reserve synchronously, before config/file I/O, so an immediate cancellation is never lost.
    const abort = new AbortController();
    const current = generation;
    requests.set(request.requestId, abort);
    try {
      await load();
      if (abort.signal.aborted || current !== generation)
        throw new Error("Extractor request cancelled.");
      if (configuring)
        throw new Error("Finish tool setup before searching YouTube.");
      if (!config.extractor || !config.runtime)
        throw new Error(
          "Set up trusted yt-dlp and Deno executables in Source settings first.",
        );
      const selected = { ...config };
      for (const tool of Object.keys(names)) {
        const item = await fingerprint(selected[tool].path, tool);
        if (item.sha256 !== selected[tool].sha256)
          throw new Error(
            "A trusted executable has changed. Re-select and approve it in Source settings.",
          );
      }
      if (abort.signal.aborted || current !== generation)
        throw new Error("Extractor request cancelled.");
      const output = await execute(
        selected.extractor.path,
        youtubeArgs(request, selected.runtime.path),
        { signal: abort.signal },
      );
      let raw;
      try {
        raw = JSON.parse(output);
      } catch {
        throw new Error("The extractor did not return valid JSON.");
      }
      if (abort.signal.aborted || current !== generation)
        throw new Error("Extractor request cancelled.");
      if (request.operation === "search") {
        if (!Array.isArray(raw?.entries) || raw.entries.length > YOUTUBE_LIMIT)
          throw new Error(
            "The extractor returned an unexpected search result.",
          );
        return {
          ok: true,
          data: { entries: raw.entries.filter(Boolean).map(sanitizeMetadata) },
        };
      }
      const data = { ...sanitizeMetadata(raw), ...pick(raw, formatFields) };
      if (Array.isArray(raw.formats))
        data.formats = raw.formats
          .filter(
            (f) =>
              f &&
              typeof f === "object" &&
              f.acodec &&
              f.acodec !== "none" &&
              f.vcodec &&
              f.vcodec !== "none",
          )
          .slice(0, 64)
          .map((f) => pick(f, formatFields));
      return { ok: true, data };
    } catch (error) {
      return {
        ok: false,
        error: error?.code
          ? "A trusted executable is missing or unreadable. Re-select it in Source settings."
          : error.message || "YouTube extraction failed.",
      };
    } finally {
      requests.delete(request.requestId);
    }
  }
  return { getStatus, approveExecutable, reset, request, cancel, cancelAll };
}
