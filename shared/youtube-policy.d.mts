export type YouTubeRequest =
  | { requestId: string; operation: "search"; query: string }
  | { requestId: string; operation: "video"; videoId: string };
export type ExtractorTool = "extractor" | "runtime";
export type ExtractorStatus = {
  supported: boolean;
  configured: boolean;
  runtimeConfigured: boolean;
  version?: string;
  runtimeVersion?: string;
};
export type ExtractorResult<T = unknown> =
  { ok: true; data: T } | { ok: false; error: string };
export const YOUTUBE_ID: RegExp;
export const REQUEST_ID: RegExp;
export const YOUTUBE_LIMIT: number;
export function youtubeVideoId(input: unknown): string | null;
export function validateYouTubeRequest(request: unknown): YouTubeRequest;
export function youtubeArgs(
  request: YouTubeRequest,
  runtimePath: string,
): string[];
export function youtubeMediaUrl(
  value: unknown,
  type?: "thumbnail" | "stream",
): string | null;
