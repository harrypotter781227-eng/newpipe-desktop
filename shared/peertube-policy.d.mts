export type InstanceId = "tilvids" | "framatube";
export type PeerTubeRequest =
  | {
      instance: InstanceId;
      operation: "browse" | "trending" | "search";
      query?: string;
      start?: number;
    }
  | { instance: InstanceId; operation: "details"; videoId: string };
export type PeerTubeInstance = {
  readonly id: InstanceId;
  readonly name: string;
  readonly origin: string;
  readonly description: string;
};
export const PEERTUBE_INSTANCES: readonly PeerTubeInstance[];
export const PAGE_SIZE: number;
export const MAX_RESPONSE_BYTES: number;
export const UUID_PATTERN: RegExp;
export function getInstance(id: unknown): PeerTubeInstance;
export function buildPeerTubeUrl(request: PeerTubeRequest): string;
export function publicHttpsUrl(value: unknown, base?: string): string | null;
export function readPeerTubeJson(response: Response): Promise<unknown>;
