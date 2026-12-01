import { useEffect, useState } from "react";
import {
  Check,
  ExternalLink,
  FolderOpen,
  LoaderCircle,
  ShieldAlert,
} from "lucide-react";
import type {
  ExtractorStatus,
  ExtractorTool,
} from "../../shared/youtube-policy.mjs";
export default function YouTubeSetup({ onChange }: { onChange: () => void }) {
  const [status, setStatus] = useState<ExtractorStatus | null>(null);
  const [checking, setChecking] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const request = window.desktop?.youtubeStatus?.();
    if (!request) {
      setChecking(false);
      return;
    }
    void request
      .then((result) => {
        if (active) setStatus(result);
      })
      .catch(() => {
        if (active) setError("Could not read the desktop tool configuration.");
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const configure = async (tool?: ExtractorTool) => {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const result = tool
        ? await window.desktop?.youtubeConfigure?.(tool)
        : await window.desktop?.youtubeReset?.();
      if (!result)
        throw new Error(
          "Use the Windows desktop app to configure extraction tools.",
        );
      if (!result.ok) throw new Error(result.error);
      setStatus(result.data);
      onChange();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not configure this tool.",
      );
    } finally {
      setPending(false);
    }
  };
  const available = !!status?.supported && !!window.desktop?.youtubeConfigure;
  return (
    <section className="youtube-setup" aria-label="YouTube extractor setup">
      <div className="youtube-setup-heading">
        <ShieldAlert size={18} />
        <h3>YouTube · Optional Windows tools</h3>
      </div>
      <p>
        Choose official <strong>yt-dlp.exe</strong> and{" "}
        <strong>deno.exe</strong> that you downloaded and verified yourself.
        Native approval is required before either program runs. They run with
        your Windows account permissions, outside the renderer sandbox.
      </p>
      {checking ? (
        <span className="setup-state">
          <LoaderCircle className="spinning" size={13} />
          Checking desktop configuration…
        </span>
      ) : !available ? (
        <span className="setup-state">
          The browser preview cannot execute tools. Open the Windows app to set
          up live YouTube.
        </span>
      ) : (
        <span className="setup-state">
          {status?.configured && status.runtimeConfigured ? (
            <>
              <Check size={13} />
              Tools selected · File hashes are checked again before use
            </>
          ) : (
            "Both tools must be selected before live search and playback."
          )}
        </span>
      )}
      <div className="tool-selection">
        <div>
          <strong>yt-dlp</strong>
          <small>
            {status?.version ? `Version ${status.version}` : "Not configured"}
          </small>
        </div>
        <button
          className="secondary-button"
          disabled={!available || pending}
          onClick={() => void configure("extractor")}
        >
          <FolderOpen size={13} />
          {status?.configured ? "Change yt-dlp" : "Choose yt-dlp.exe"}
        </button>
      </div>
      <div className="tool-selection">
        <div>
          <strong>Deno</strong>
          <small>
            {status?.runtimeVersion
              ? `Version ${status.runtimeVersion}`
              : "Not configured"}
          </small>
        </div>
        <button
          className="secondary-button"
          disabled={!available || pending}
          onClick={() => void configure("runtime")}
        >
          <FolderOpen size={13} />
          {status?.runtimeConfigured ? "Change Deno" : "Choose deno.exe"}
        </button>
      </div>
      {pending && (
        <span className="setup-state" role="status">
          <LoaderCircle className="spinning" size={13} />
          Complete the native selection and trust dialog…
        </span>
      )}
      {error && (
        <p className="setup-error" role="alert">
          {error}
        </p>
      )}
      <div className="tool-links">
        <a
          href="https://github.com/yt-dlp/yt-dlp/releases"
          target="_blank"
          rel="noreferrer"
        >
          Official yt-dlp releases
          <ExternalLink size={11} />
        </a>
        <a
          href="https://github.com/denoland/deno/releases"
          target="_blank"
          rel="noreferrer"
        >
          Official Deno releases
          <ExternalLink size={11} />
        </a>
      </div>
      <p>
        No automatic installs/updates, browser cookies, sign-in, plugins, or
        remote-component downloads. Public unrestricted videos only. Re-approve
        a tool after updating it. Forgetting tools does not delete the
        executables.
      </p>
      <button
        className="text-button danger"
        disabled={
          pending ||
          !available ||
          (!status?.configured && !status.runtimeConfigured)
        }
        onClick={() => void configure()}
      >
        Forget selected tools
      </button>
    </section>
  );
}
