import { useEffect, useState } from "react";
import type { RefObject } from "react";
import type Hls from "hls.js";
import { LoaderCircle, Radio, RotateCcw, ShieldCheck } from "lucide-react";
import { mediaSourceName, resolveMedia } from "../providers/media";
import { image, sampleUrl } from "../data";
import type { Video } from "../data";
import type { Playback } from "../providers/peertube";

type Props = {
  video: Video;
  videoRef: RefObject<HTMLVideoElement | null>;
  onPlay: () => void;
  onPause: () => void;
  onEnded: () => void;
};
export default function PlaybackVideo({
  video,
  videoRef,
  onPlay,
  onPause,
  onEnded,
}: Props) {
  const [resolved, setResolved] = useState<{
    id: string;
    data: Playback;
  } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [quality, setQuality] = useState(0);
  const remote = !!video.source;
  const playback = resolved?.id === video.id ? resolved.data : null;
  const stream = playback?.streams[quality];
  useEffect(() => {
    const abort = new AbortController();
    setResolved(null);
    setError("");
    setQuality(0);
    if (video.source) {
      void resolveMedia(video, abort.signal)
        .then((data) => {
          if (!abort.signal.aborted) setResolved({ id: video.id, data });
        })
        .catch((e) => {
          if (!abort.signal.aborted)
            setError(
              e instanceof Error ? e.message : "Could not resolve this video.",
            );
        });
    }
    return () => abort.abort();
  }, [video.id, attempt]); // IDs include the instance and UUID; stream URLs are deliberately not persisted.
  useEffect(() => {
    const element = videoRef.current;
    if (!element || !stream || stream.kind !== "hls") return;
    let hls: Hls | undefined;
    let cancelled = false;
    if (element.canPlayType("application/vnd.apple.mpegurl")) {
      element.src = stream.url;
    } else {
      void import("hls.js")
        .then(({ default: Hls }) => {
          if (cancelled) return;
          if (!Hls.isSupported()) {
            setError(
              "This browser does not support HLS playback. Try an MP4 quality or the Windows app.",
            );
            return;
          }
          hls = new Hls({
            maxBufferLength: 30,
            maxMaxBufferLength: 60,
            xhrSetup: (xhr) => {
              xhr.withCredentials = false;
            },
          });
          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (data.fatal && !cancelled) {
              setError(
                "The HLS stream could not be played. Try another quality or retry.",
              );
              hls?.destroy();
            }
          });
          hls.loadSource(stream.url);
          hls.attachMedia(element);
        })
        .catch(() => {
          if (!cancelled)
            setError("Could not load the HLS player. Please retry.");
        });
    }
    return () => {
      cancelled = true;
      hls?.destroy();
      element.removeAttribute("src");
      element.load();
    };
  }, [stream, videoRef]);
  const loading = remote && !playback && !error;
  return (
    <>
      <div className="video-container">
        {(!remote || stream) && (
          <video
            key={`${video.id}:${quality}:${attempt}`}
            ref={videoRef}
            controls
            autoPlay
            playsInline
            poster={image(video.image)}
            src={
              !remote
                ? sampleUrl
                : stream?.kind !== "hls"
                  ? stream?.url
                  : undefined
            }
            onPlay={onPlay}
            onPause={onPause}
            onEnded={onEnded}
            onError={() =>
              setError(
                (current) =>
                  current ||
                  (remote
                    ? stream?.kind === "hls"
                      ? "The HLS stream could not be played. Try another quality or retry."
                      : "This stream could not be played. Try another quality or retry the connection."
                    : "The local demo clip could not be played in this browser."),
              )
            }
          />
        )}
        {loading && (
          <div className="stream-status" role="status">
            <LoaderCircle className="spinning" size={27} />
            <strong>Finding your stream…</strong>
            <span>Connecting directly to {mediaSourceName(video)}</span>
          </div>
        )}
        {error && (
          <div className="stream-status stream-error" role="alert">
            <Radio size={26} />
            <strong>Playback is unavailable.</strong>
            <p>{error}</p>
            <button
              className="secondary-button"
              onClick={() => {
                setError("");
                setAttempt((n) => n + 1);
              }}
            >
              <RotateCcw size={14} />
              Retry playback
            </button>
          </div>
        )}
        {!loading && !error && (
          <span className="sample-label">
            {remote
              ? video.source?.kind === "youtube"
                ? "YOUTUBE · EXTRACTED STREAM"
                : "PEERTUBE · DIRECT STREAM"
              : "DEMO PLAYBACK"}
          </span>
        )}
      </div>
      {remote ? (
        <>
          <div className="stream-toolbar">
            <span>
              <Radio size={13} />
              {mediaSourceName(video)} ·{" "}
              {video.source?.kind === "youtube"
                ? "External extractor"
                : "No P2P sharing"}
            </span>
            {playback && (
              <label>
                Quality
                <select
                  aria-label="Playback quality"
                  value={quality}
                  onChange={(e) => {
                    setError("");
                    setQuality(Number(e.target.value));
                  }}
                >
                  {playback.streams.map((s, i) => (
                    <option key={`${s.url}:${i}`} value={i}>
                      {s.label} · {s.kind.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {playback && (
            <div className="live-video-info">
              <span>{playback.license}</span>
              {playback.description && (
                <details>
                  <summary>About this video</summary>
                  <p>{playback.description}</p>
                </details>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="demo-notice">
          <ShieldCheck size={15} />
          <p>
            You’re watching <strong>Big Buck Bunny</strong>, a local sample
            clip. The selected video’s live stream is not connected.
          </p>
        </div>
      )}
    </>
  );
}
