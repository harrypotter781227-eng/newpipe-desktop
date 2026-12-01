import { useEffect, useState } from "react";
import type { Video } from "../data";
import { searchYouTube } from "../providers/youtube";
const empty = { videos: [] as Video[], loading: false, error: "" };
export function useYouTubeFeed(
  enabled: boolean,
  query: string,
  setupRevision: number,
) {
  const [state, setState] = useState({ ...empty, key: "" });
  const [attempt, setAttempt] = useState(0);
  const key = `${query}:${setupRevision}:${attempt}`;
  useEffect(() => {
    const abort = new AbortController();
    if (enabled) {
      setState({ ...empty, key, loading: true });
      void searchYouTube(query, abort.signal)
        .then((videos) => {
          if (!abort.signal.aborted)
            setState({ key, videos, loading: false, error: "" });
        })
        .catch((error) => {
          if (!abort.signal.aborted)
            setState({
              ...empty,
              key,
              error:
                error instanceof Error
                  ? error.message
                  : "YouTube extraction failed.",
            });
        });
    }
    return () => abort.abort();
  }, [enabled, query, key]);
  const visible = state.key === key ? state : { ...empty, loading: enabled };
  return {
    ...visible,
    total: visible.videos.length,
    nextStart: null,
    pageError: false,
    loadMore: () => {},
    retry: () => setAttempt((a) => a + 1),
  };
}
