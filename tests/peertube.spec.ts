import { test, expect } from "@playwright/test";
import type { Page, Route } from "@playwright/test";
import path from "node:path";

const uuid = (n: number) =>
  `11111111-1111-4111-8111-${String(n).padStart(12, "0")}`;
const rawVideo = (n: number, title = `Independent video ${n}`) => ({
  uuid: uuid(n),
  name: title,
  duration: 123,
  views: 12400,
  publishedAt: "2026-11-20T00:00:00.000Z",
  nsfw: false,
  thumbnailPath: "/static/thumbnails/cover.jpg",
  channel: {
    name: "independent",
    displayName: "Independent Creator",
    host: "tilvids.com",
  },
  category: { id: 15, label: "Education" },
});
const rawDetails = (n = 1) => ({
  ...rawVideo(n),
  description:
    "A real service record supplied by the test fixture, not the offline catalog.",
  licence: { id: 1, label: "Attribution" },
  files: [
    {
      resolution: { id: 720, label: "720p" },
      hasAudio: true,
      hasVideo: true,
      fileUrl: `https://tilvids.com/static/web-videos/${uuid(n)}.mp4`,
    },
  ],
  streamingPlaylists: [],
});
const headers = {
  "access-control-allow-origin": "*",
  "content-type": "application/json",
};
async function json(route: Route, body: unknown, status = 200) {
  await route.fulfill({ status, headers, body: JSON.stringify(body) });
}
async function mediaFixture(
  page: Page,
  handler?: (route: Route, url: URL) => Promise<boolean>,
) {
  await page.route("https://tilvids.com/**", async (route) => {
    const url = new URL(route.request().url());
    if (handler && (await handler(route, url))) return;
    if (
      url.pathname === "/api/v1/videos" ||
      url.pathname === "/api/v1/search/videos"
    )
      return json(route, { total: 2, data: [rawVideo(1), rawVideo(2)] });
    if (url.pathname.startsWith("/api/v1/videos/"))
      return json(route, rawDetails(Number(url.pathname.slice(-12))));
    if (url.pathname.startsWith("/static/web-videos/"))
      return route.fulfill({
        path: path.resolve("public/sample.mp4"),
        headers: {
          "content-type": "video/mp4",
          "access-control-allow-origin": "*",
        },
      });
    if (url.pathname.startsWith("/static/thumbnails/"))
      return route.fulfill({
        path: path.resolve("public/images/forest.webp"),
        headers: {
          "content-type": "image/webp",
          "access-control-allow-origin": "*",
        },
      });
    return route.abort();
  });
}
async function selectPeerTube(page: Page) {
  await page.getByRole("button", { name: "Media source", exact: true }).click();
  await page
    .locator(".service-dropdown button")
    .filter({ hasText: "PeerTube" })
    .click();
}
async function selectDemo(page: Page) {
  await page.getByRole("button", { name: "Media source", exact: true }).click();
  await page
    .locator(".service-dropdown button")
    .filter({ hasText: "Offline demo" })
    .click();
}

test("switching sources loads real API records without mixing the demo catalog", async ({
  page,
}) => {
  const requests: URL[] = [];
  await mediaFixture(page, async (_route, url) => {
    if (url.pathname.startsWith("/api/")) requests.push(url);
    return false;
  });
  await page.goto("/");
  expect(requests).toHaveLength(0);
  await selectPeerTube(page);
  await expect(page.locator(".video-card")).toHaveCount(2);
  await expect(
    page.getByText("Independent video 1", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".hero-card")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Education", exact: true }),
  ).toBeVisible();
  expect(requests[0].searchParams.get("nsfw")).toBe("false");
  expect(requests[0].searchParams.get("isLocal")).toBe("true");
  await selectDemo(page);
  await expect(page.locator(".video-card")).toHaveCount(8);
  await expect(page.getByText("Offline demo", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("live search sends an encoded query and displays only returned results", async ({
  page,
}) => {
  let received = "";
  await mediaFixture(page, async (route, url) => {
    if (url.pathname !== "/api/v1/search/videos") return false;
    received = url.searchParams.get("search") || "";
    await json(route, {
      total: 1,
      data: [rawVideo(3, "Science from a live source")],
    });
    return true;
  });
  await page.goto("/");
  await selectPeerTube(page);
  const search = page.getByRole("textbox", {
    name: "Search videos, channels, and playlists",
  });
  await search.fill("science & nature");
  await search.press("Enter");
  await expect(page.locator(".video-card")).toHaveCount(1);
  await expect(
    page.getByText("Science from a live source", { exact: true }),
  ).toBeVisible();
  expect(received).toBe("science & nature");
  await expect(
    page.getByRole("heading", { name: "Results for “science & nature”" }),
  ).toBeVisible();
});

test("live MP4 resolves on selection, plays a remote URL, and offers quality metadata", async ({
  page,
}) => {
  let detailRequests = 0;
  await mediaFixture(page, async (_route, url) => {
    if (url.pathname.startsWith("/api/v1/videos/")) detailRequests++;
    return false;
  });
  await page.goto("/");
  await selectPeerTube(page);
  await expect(page.locator(".video-card")).toHaveCount(2);
  expect(detailRequests).toBe(0);
  await page.locator(".thumbnail").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("PEERTUBE · DIRECT STREAM")).toBeVisible();
  await expect(
    dialog.getByRole("combobox", { name: "Playback quality" }),
  ).toContainText("720p");
  await expect(dialog.locator("video")).toHaveAttribute(
    "src",
    `https://tilvids.com/static/web-videos/${uuid(1)}.mp4`,
  );
  await expect(dialog.locator("video")).toHaveJSProperty("readyState", 4, {
    timeout: 15000,
  });
  await expect(dialog.getByText("DEMO PLAYBACK")).toHaveCount(0);
  await expect(dialog.getByText("Attribution", { exact: true })).toBeVisible();
  expect(detailRequests).toBeGreaterThan(0);
  const catalog = await page.evaluate(
    () => localStorage.getItem("np:catalog") || "",
  );
  expect(catalog).not.toContain("fileUrl");
  expect(catalog).not.toContain("streams");
});

test("saved live records survive source switching and reload without a fresh API response", async ({
  page,
}) => {
  await mediaFixture(page);
  await page.goto("/");
  await selectPeerTube(page);
  await page
    .locator(".video-card")
    .first()
    .getByRole("button", { name: /More options/ })
    .click();
  await page
    .locator(".card-dropdown")
    .getByRole("button", { name: "Watch later", exact: true })
    .click();
  await selectDemo(page);
  await page.reload();
  await page
    .getByRole("navigation", { name: "Your library" })
    .getByRole("button", { name: /Watch later/ })
    .click();
  await expect(page.locator(".video-card")).toHaveCount(4);
  await expect(
    page.getByText("Independent video 1", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Independent video 1", exact: true })
    .click();
  await expect(
    page.getByRole("dialog").getByText("PEERTUBE · DIRECT STREAM"),
  ).toBeVisible();
});

test("connection errors can retry without silently substituting demo results", async ({
  page,
}) => {
  let fail = true;
  await mediaFixture(page, async (route, url) => {
    if (url.pathname !== "/api/v1/videos" || !fail) return false;
    await json(route, { error: "Unavailable" }, 503);
    return true;
  });
  await page.goto("/");
  await selectPeerTube(page);
  await expect(page.getByRole("alert")).toContainText("HTTP 503");
  await expect(page.locator(".video-card")).toHaveCount(0);
  await expect(page.getByText("Offline demo", { exact: true })).toHaveCount(0);
  fail = false;
  await page.getByRole("button", { name: "Retry connection" }).click();
  await expect(page.locator(".video-card")).toHaveCount(2);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("load more retains existing videos on failure and deduplicates successful pages", async ({
  page,
}) => {
  let failMore = true;
  await mediaFixture(page, async (route, url) => {
    if (url.pathname !== "/api/v1/videos") return false;
    if (url.searchParams.get("start") === "12") {
      if (failMore) await json(route, {}, 503);
      else await json(route, { total: 14, data: [rawVideo(1), rawVideo(13)] });
    } else
      await json(route, {
        total: 14,
        data: Array.from({ length: 12 }, (_, i) => rawVideo(i + 1)),
      });
    return true;
  });
  await page.goto("/");
  await selectPeerTube(page);
  await expect(page.locator(".video-card")).toHaveCount(12);
  await page.getByRole("button", { name: "Load more videos" }).click();
  await expect(page.getByRole("alert")).toContainText("HTTP 503");
  await expect(page.locator(".video-card")).toHaveCount(12);
  failMore = false;
  await page.getByRole("button", { name: "Retry loading more" }).click();
  await expect(page.locator(".video-card")).toHaveCount(13);
  await expect(
    page.getByRole("button", { name: "Load more videos" }),
  ).toHaveCount(0);
});

test("late requests cannot replace results after a new search or source switch", async ({
  page,
}) => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await mediaFixture(page, async (route, url) => {
    if (url.pathname === "/api/v1/videos") {
      await gate;
      await json(route, {
        total: 1,
        data: [rawVideo(1, "Stale result")],
      }).catch(() => {});
      return true;
    }
    if (url.pathname === "/api/v1/search/videos") {
      await json(route, { total: 1, data: [rawVideo(2, "Current result")] });
      return true;
    }
    return false;
  });
  await page.goto("/");
  await selectPeerTube(page);
  await expect(page.getByRole("status")).toContainText("Connecting");
  const search = page.getByRole("textbox", {
    name: "Search videos, channels, and playlists",
  });
  await search.fill("current");
  await search.press("Enter");
  await expect(page.getByText("Current result", { exact: true })).toBeVisible();
  release();
  await expect(page.getByText("Stale result", { exact: true })).toHaveCount(0);
  await selectDemo(page);
  await expect(page.locator(".video-card")).toHaveCount(8);
});

test("unsupported streams show an error, never the local sample", async ({
  page,
}) => {
  await mediaFixture(page, async (route, url) => {
    if (!url.pathname.startsWith("/api/v1/videos/")) return false;
    await json(route, { ...rawDetails(), files: [], streamingPlaylists: [] });
    return true;
  });
  await page.goto("/");
  await selectPeerTube(page);
  await page.locator(".thumbnail").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toContainText(
    "No supported MP4 or HLS",
  );
  await expect(dialog.locator("video")).toHaveCount(0);
  await expect(dialog.getByText("DEMO PLAYBACK")).toHaveCount(0);
  await expect(
    dialog.getByRole("button", { name: "Retry playback" }),
  ).toBeVisible();
});

test("PeerTube download action does not download the unrelated sample", async ({
  page,
}) => {
  const downloads: string[] = [];
  page.on("download", (item) => downloads.push(item.suggestedFilename()));
  await mediaFixture(page);
  await page.goto("/");
  await selectPeerTube(page);
  await page
    .locator(".video-card")
    .first()
    .getByRole("button", { name: /More options/ })
    .click();
  await page
    .getByRole("button", { name: "Downloads unavailable", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "No sample will be downloaded",
  );
  expect(downloads).toEqual([]);
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("np:downloads") || "[]"),
    ),
  ).toEqual([]);
});

test("switching instances persists and rejects malformed stored configuration", async ({
  page,
}) => {
  await mediaFixture(page);
  await page.route("https://framatube.org/api/v1/**", (route) =>
    json(route, { total: 1, data: [rawVideo(3, "From Framatube")] }),
  );
  await page.goto("/");
  await selectPeerTube(page);
  await page.getByRole("button", { name: "Media source", exact: true }).click();
  await page
    .getByRole("button", { name: "Source settings", exact: true })
    .click();
  await page.getByLabel("PeerTube instance").selectOption("framatube");
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect(page.getByText("From Framatube", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("From Framatube", { exact: true })).toBeVisible();
  await page.evaluate(() =>
    localStorage.setItem(
      "np:source",
      JSON.stringify({ provider: "peertube", instance: "localhost" }),
    ),
  );
  await page.reload();
  await expect(page.getByText("Offline demo", { exact: true })).toBeVisible();
  await expect(page.locator(".video-card")).toHaveCount(8);
});

test("desktop bridge uses structured operations rather than renderer-supplied URLs", async ({
  page,
}) => {
  const requests: Record<string, unknown>[] = [];
  await page.exposeFunction(
    "fixtureMediaRequest",
    (request: Record<string, unknown>) => {
      requests.push(request);
      return {
        ok: true,
        data:
          request.operation === "details"
            ? rawDetails()
            : { total: 1, data: [rawVideo(1)] },
      };
    },
  );
  await page.addInitScript(() => {
    Object.assign(window, {
      desktop: {
        windowAction: () => {},
        mediaRequest: (request: unknown) =>
          (
            window as unknown as {
              fixtureMediaRequest: (r: unknown) => Promise<unknown>;
            }
          ).fixtureMediaRequest(request),
      },
    });
  });
  await mediaFixture(page);
  await page.goto("/");
  await selectPeerTube(page);
  await expect(page.locator(".video-card")).toHaveCount(1);
  await page.locator(".thumbnail").first().click();
  await expect(
    page.getByRole("dialog").getByText("PEERTUBE · DIRECT STREAM"),
  ).toBeVisible();
  expect(
    requests.some((r) => r.operation === "browse" && r.instance === "tilvids"),
  ).toBe(true);
  expect(
    requests.some((r) => r.operation === "details" && r.videoId === uuid(1)),
  ).toBe(true);
  expect(requests.every((r) => !("url" in r))).toBe(true);
});

test("HLS-only streams use the HLS player and report invalid manifests without fallback", async ({
  page,
}) => {
  await mediaFixture(page, async (route, url) => {
    if (url.pathname.startsWith("/api/v1/videos/")) {
      await json(route, {
        ...rawDetails(),
        files: [],
        streamingPlaylists: [
          { type: 1, playlistUrl: "https://tilvids.com/hls/master.m3u8" },
        ],
      });
      return true;
    }
    if (url.pathname === "/hls/master.m3u8") {
      await route.fulfill({
        headers: {
          "content-type": "application/vnd.apple.mpegurl",
          "access-control-allow-origin": "*",
        },
        body: "#EXTM3U\nnot-a-valid-playlist",
      });
      return true;
    }
    return false;
  });
  await page.goto("/");
  await selectPeerTube(page);
  await page.locator(".thumbnail").first().click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("combobox", { name: "Playback quality" }),
  ).toContainText("HLS");
  await expect(dialog.getByRole("alert")).toContainText(
    "HLS stream could not be played",
    { timeout: 15000 },
  );
  await expect(dialog.locator("video")).not.toHaveAttribute(
    "src",
    /sample\.mp4/,
  );
});

test("a mixed-source playback queue resolves the live video when it becomes next", async ({
  page,
}) => {
  await mediaFixture(page);
  await page.goto("/");
  await selectPeerTube(page);
  await page
    .locator(".video-card")
    .first()
    .getByRole("button", { name: /More options/ })
    .click();
  await page.getByRole("button", { name: "Add to queue", exact: true }).click();
  await selectDemo(page);
  await page.locator(".thumbnail").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("DEMO PLAYBACK")).toBeVisible();
  await dialog.getByRole("button", { name: "Play next in queue" }).click();
  await expect(dialog.getByText("PEERTUBE · DIRECT STREAM")).toBeVisible();
  await expect(dialog.locator(".player-title")).toHaveText(
    "Independent video 1",
  );
  await expect(dialog.locator("video")).toHaveAttribute(
    "src",
    `https://tilvids.com/static/web-videos/${uuid(1)}.mp4`,
  );
});

test("live videos save into local playlists without changing collection order", async ({
  page,
}) => {
  await mediaFixture(page);
  await page.goto("/");
  await selectPeerTube(page);
  await page
    .locator(".video-card")
    .first()
    .getByRole("button", { name: /More options/ })
    .click();
  await page
    .getByRole("button", { name: "Save to playlist", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /The slow lane/ })
    .click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await selectDemo(page);
  await page.reload();
  await page
    .getByRole("navigation", { name: "Your library" })
    .getByRole("button", { name: "Playlists", exact: true })
    .click();
  await page
    .locator(".playlist-card")
    .filter({
      has: page.getByRole("heading", { name: "The slow lane", exact: true }),
    })
    .locator(".playlist-cover")
    .click();
  await expect(page.locator(".video-card")).toHaveCount(7);
  await expect(page.locator(".video-title").last()).toHaveText(
    "Independent video 1",
  );
  await expect(page.locator(".video-title").first()).toHaveText(
    "Somewhere, nothing is happening. And that’s everything.",
  );
});

test("quality selection recovers from a failed HLS stream using MP4", async ({
  page,
}) => {
  await mediaFixture(page, async (route, url) => {
    if (url.pathname.startsWith("/api/v1/videos/")) {
      await json(route, {
        ...rawDetails(),
        streamingPlaylists: [
          { type: 1, playlistUrl: "https://tilvids.com/hls/master.m3u8" },
        ],
      });
      return true;
    }
    if (url.pathname === "/hls/master.m3u8") {
      await route.fulfill({
        headers: {
          "content-type": "application/vnd.apple.mpegurl",
          "access-control-allow-origin": "*",
        },
        body: "#EXTM3U\ninvalid",
      });
      return true;
    }
    return false;
  });
  await page.goto("/");
  await selectPeerTube(page);
  await page.locator(".thumbnail").first().click();
  const dialog = page.getByRole("dialog");
  const quality = dialog.getByRole("combobox", { name: "Playback quality" });
  await quality.selectOption("1");
  await expect(dialog.getByRole("alert")).toContainText(
    "HLS stream could not be played",
  );
  await quality.selectOption("0");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(dialog.locator("video")).toHaveAttribute(
    "src",
    `https://tilvids.com/static/web-videos/${uuid(1)}.mp4`,
  );
  await expect(dialog.locator("video")).toHaveJSProperty("readyState", 4, {
    timeout: 15000,
  });
});
