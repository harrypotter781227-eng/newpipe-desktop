import type { PeerTubeRequest } from "../shared/peertube-policy.mjs";

declare global {
  interface Window {
    desktop?: {
      windowAction: (action: string) => void;
      mediaRequest: (
        request: PeerTubeRequest,
      ) => Promise<{ ok: true; data: unknown } | { ok: false; error: string }>;
    };
  }
}
export {};
