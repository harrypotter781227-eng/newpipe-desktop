import { spawn } from "node:child_process";
import path from "node:path";

export function terminateProcess(child, platform = process.platform) {
  if (!child?.pid) return;
  if (platform === "win32") {
    const root = process.env.SystemRoot || "C:\\Windows";
    const killer = spawn(
      path.join(root, "System32", "taskkill.exe"),
      ["/PID", String(child.pid), "/T", "/F"],
      { shell: false, windowsHide: true, stdio: "ignore" },
    );
    killer.on("error", () => child.kill());
  } else child.kill("SIGKILL");
}
export function extractorEnvironment(env = process.env) {
  // Do not inherit Python/Node hooks, browser credentials, proxy settings, or arbitrary runtime options.
  const keys = [
    "SystemRoot",
    "SYSTEMROOT",
    "WINDIR",
    "TEMP",
    "TMP",
    "USERPROFILE",
    "APPDATA",
    "LOCALAPPDATA",
    "LANG",
    "LC_ALL",
  ];
  return Object.fromEntries(
    keys
      .filter((key) => typeof env[key] === "string")
      .map((key) => [key, env[key]]),
  );
}
export function runExtractor(
  executable,
  args,
  {
    cwd,
    signal,
    timeoutMs = 45000,
    maxBytes = 4 * 1024 * 1024,
    spawnImpl = spawn,
    terminate = terminateProcess,
  } = {},
) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Extractor request cancelled."));
      return;
    }
    let child;
    let timer;
    let finished = false;
    let size = 0;
    const output = [];
    let stderr = "";
    const finish = (error, data) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      if (error) reject(error);
      else resolve(data);
    };
    const stop = (message) => {
      if (finished) return;
      try {
        terminate(child);
      } catch {
        /* The process may already have exited. */
      }
      finish(new Error(message));
    };
    const abort = () => stop("Extractor request cancelled.");
    try {
      child = spawnImpl(executable, args, {
        cwd,
        shell: false,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
        env: extractorEnvironment(),
      });
    } catch {
      finish(
        new Error(
          "Could not start the selected executable. Re-select a trusted Windows binary.",
        ),
      );
      return;
    }
    child.stdout.on("data", (chunk) => {
      if (finished) return;
      const bytes = Buffer.from(chunk);
      size += bytes.length;
      if (size > maxBytes) {
        stop("The extractor response exceeded the output limit.");
        return;
      }
      output.push(bytes);
    });
    child.stderr.on("data", (chunk) => {
      if (!finished && stderr.length < 65536)
        stderr += String(chunk).slice(0, 65536 - stderr.length);
    });
    child.on("error", () =>
      finish(
        new Error(
          "Could not start the selected executable. Re-select a trusted Windows binary.",
        ),
      ),
    );
    child.on("close", (code) => {
      if (code !== 0) {
        // Never forward raw stderr, local paths, or signed stream URLs into the renderer/logs.
        const message =
          /sign in|login required|private video|members.only|age.restricted|video unavailable|not available/i.test(
            stderr,
          )
            ? "This video is restricted or unavailable. Only public, unrestricted videos are supported."
            : /403|429|bot|PO Token/i.test(stderr)
              ? "YouTube refused this request. Retry later or update your trusted extractor. No sign-in or anti-bot bypass is provided."
              : /javascript|runtime|ejs|challenge/i.test(stderr)
                ? "The JavaScript challenge could not be resolved. Check your trusted Deno and current official yt-dlp executable."
                : "Extraction failed. Check your connection and update the trusted tools manually if needed.";
        finish(new Error(message));
        return;
      }
      finish(null, Buffer.concat(output).toString("utf8").trim());
    });
    timer = setTimeout(
      () => stop("The extractor timed out. Please retry."),
      timeoutMs,
    );
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
  });
}
