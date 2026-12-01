import { useCallback, useEffect, useRef, useState } from "react";
import type { InstanceId } from "../../shared/peertube-policy.mjs";
import { fetchPeerTubePage } from "../providers/peertube";
import type { Video } from "../data";

type FeedState = {
  key: string;
  videos: Video[];
  total: number;
  nextStart: number | null;
  loading: boolean;
  error: string;
  pageError: boolean;
};
const empty: FeedState = {
  key: "",
  videos: [],
  total: 0,
  nextStart: null,
  loading: false,
  error: "",
  pageError: false,
};
export function usePeerTubeFeed(
  enabled: boolean,
  instance: InstanceId,
  operation: "browse" | "trending" | "search",
  query: string,
) {
  const key = `${instance}:${operation}:${operation === "search" ? query : ""}`;
  const [state, setState] = useState<FeedState>(empty);
  const controller = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const pending = useRef(false);
  const requestPage = useCallback(
    async (start: number, append: boolean) => {
      controller.current?.abort();
      const abort = new AbortController();
      controller.current = abort;
      const current = ++generation.current;
      pending.current = true;
      setState((previous) => ({
        ...(append && previous.key === key ? previous : empty),
        key,
        loading: true,
        error: "",
        pageError: false,
      }));
      try {
        const page = await fetchPeerTubePage(
          { instance, operation, query, start },
          abort.signal,
        );
        if (abort.signal.aborted || current !== generation.current) return;
        setState((previous) => ({
          key,
          videos: [
            ...new Map(
              [
                ...(append && previous.key === key ? previous.videos : []),
                ...page.videos,
              ].map((v) => [v.id, v]),
            ).values(),
          ],
          total: page.total,
          nextStart: page.nextStart,
          loading: false,
          error: "",
          pageError: false,
        }));
      } catch (error) {
        if (abort.signal.aborted || current !== generation.current) return;
        setState((previous) => ({
          ...previous,
          key,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : "Could not load videos. Please retry.",
          pageError: append,
        }));
      } finally {
        if (current === generation.current) pending.current = false;
      }
    },
    [key, instance, operation, query],
  );
  useEffect(() => {
    if (enabled) void requestPage(0, false);
    return () => {
      controller.current?.abort();
      generation.current++;
      pending.current = false;
    };
  }, [enabled, requestPage]);
  const visible =
    state.key === key ? state : { ...empty, key, loading: enabled };
  return {
    ...visible,
    loadMore: () => {
      if (!pending.current && visible.nextStart !== null)
        void requestPage(visible.nextStart, true);
    },
    retry: () => {
      if (!pending.current)
        void requestPage(
          visible.pageError ? (visible.nextStart ?? 0) : 0,
          visible.pageError,
        );
    },
  };
}
