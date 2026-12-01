import type {
  ExtractorResult,
  ExtractorStatus,
  ExtractorTool,
  YouTubeRequest,
} from "../shared/youtube-policy.mjs";
import type { PeerTubeRequest } from "../shared/peertube-policy.mjs";

declare global {
  interface Window {
    desktop?: {
      youtubeStatus?: () => Promise<ExtractorStatus | null>;
      youtubeConfigure?: (
        tool: ExtractorTool,
      ) => Promise<ExtractorResult<ExtractorStatus>>;
      youtubeReset?: () => Promise<ExtractorResult<ExtractorStatus>>;
      youtubeRequest?: (request: YouTubeRequest) => Promise<ExtractorResult>;
      youtubeCancel?: (requestId: string) => void;
      windowAction: (action: string) => void;
      mediaRequest: (
        request: PeerTubeRequest,
      ) => Promise<{ ok: true; data: unknown } | { ok: false; error: string }>;
    };
  }
}
export {};
