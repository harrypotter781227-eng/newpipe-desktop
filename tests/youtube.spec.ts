import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import path from "node:path";
const videoId = "BaW_jenozKc";
const raw = (extra = {}) => ({
  id: videoId,
  title: "A public YouTube video",
  channel: "Independent Creator",
  channel_id: "UCabcdefghijklmnopqrstuv",
  duration: 62,
  view_count: 1234,
  thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  availability: "public",
  age_limit: 0,
  ...extra,
});
const detail = () =>
  raw({
    url: "https://r1.googlevideo.com/videoplayback?sig=private-stream-token",
    protocol: "https",
    ext: "mp4",
    vcodec: "avc1",
    acodec: "mp4a",
    height: 360,
  });
type Request = {
  requestId: string;
  operation: string;
  query?: string;
  videoId?: string;
};
async function nativeFixture(
  page: Page,
  handler?: (request: Request) => Promise<unknown> | unknown,
) {
  const requests: Request[] = [];
  const cancellations: string[] = [];
  await page.exposeFunction("testYouTubeRequest", async (request: Request) => {
    requests.push(request);
    return handler
      ? handler(request)
      : {
          ok: true,
          data:
            request.operation === "search" ? { entries: [raw()] } : detail(),
        };
  });
  await page.exposeFunction("testYouTubeCancel", (id: string) => {
    cancellations.push(id);
  });
  await page.addInitScript(() => {
    const w = window as unknown as {
      testYouTubeRequest: (request: unknown) => Promise<unknown>;
      testYouTubeCancel: (id: string) => void;
    };
    Object.assign(window, {
      desktop: {
        windowAction: () => {},
        youtubeStatus: async () => ({
          supported: true,
          configured: true,
          runtimeConfigured: true,
          version: "2026.11.30",
          runtimeVersion: "2.6.0",
        }),
        youtubeRequest: (r: unknown) => w.testYouTubeRequest(r),
        youtubeCancel: (id: string) => w.testYouTubeCancel(id),
      },
    });
  });
  await page.route(/^https:\/\/[a-z0-9.-]+\.googlevideo\.com\//, (route) =>
    route.fulfill({
      path: path.resolve("public/sample.mp4"),
      headers: {
        "content-type": "video/mp4",
        "access-control-allow-origin": "*",
      },
    }),
  );
  await page.route("https://i.ytimg.com/**", (route) =>
    route.fulfill({
      path: path.resolve("public/images/forest.webp"),
      headers: {
        "content-type": "image/webp",
        "access-control-allow-origin": "*",
      },
    }),
  );
  return { requests, cancellations };
}
async function chooseYouTube(page: Page) {
  await page.getByRole("button", { name: "Media source", exact: true }).click();
  await page
    .locator(".service-dropdown button")
    .filter({ hasText: "Live · Windows tools" })
    .click();
}
async function chooseDemo(page: Page) {
  await page.getByRole("button", { name: "Media source", exact: true }).click();
  await page
    .locator(".service-dropdown button")
    .filter({ hasText: "Offline demo" })
    .click();
}
async function search(page: Page, query = "nature") {
  const input = page.getByRole("textbox", {
    name: "Search videos, channels, and playlists",
  });
  await input.fill(query);
  await input.press("Enter");
}

test("browser preview discloses desktop-only extraction and never substitutes demo results", async ({
  page,
}) => {
  await page.goto("/");
  await chooseYouTube(page);
  await expect(
    page.getByRole("heading", { name: "A new window into YouTube." }),
  ).toBeVisible();
  await expect(page.locator(".video-card")).toHaveCount(0);
  await search(page);
  await expect(page.getByRole("alert")).toContainText("Windows desktop app");
  await expect(page.locator(".video-card")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Set up YouTube tools", exact: true })
    .click();
  const setup = page.getByRole("region", { name: "YouTube extractor setup" });
  await expect(
    setup.getByText(/browser preview cannot execute tools/),
  ).toBeVisible();
  await expect(
    setup.getByRole("button", { name: "Choose yt-dlp.exe" }),
  ).toBeDisabled();
  await expect(
    setup.getByRole("link", { name: "Official yt-dlp releases" }),
  ).toHaveAttribute("href", "https://github.com/yt-dlp/yt-dlp/releases");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("native source searches public records and resolves a compatible stream on selection", async ({
  page,
}) => {
  const { requests } = await nativeFixture(page);
  await page.goto("/");
  await chooseYouTube(page);
  expect(requests).toHaveLength(0);
  await search(page, "nature & science");
  await expect(page.locator(".video-card")).toHaveCount(1);
  expect(requests[0].operation).toBe("search");
  expect(requests[0].query).toBe("nature & science");
  await expect(page.locator(".source-tag")).toHaveText("YouTube");
  await page.locator(".thumbnail").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("YOUTUBE · EXTRACTED STREAM")).toBeVisible();
  await expect(dialog.locator("video")).toHaveAttribute(
    "src",
    /https:\/\/r1\.googlevideo\.com/,
  );
  await expect(dialog.locator("video")).toHaveJSProperty("readyState", 4, {
    timeout: 15000,
  });
  await expect(
    dialog.getByRole("combobox", { name: "Playback quality" }),
  ).toContainText("360p");
  expect(
    requests.some((r) => r.operation === "video" && r.videoId === videoId),
  ).toBe(true);
  expect(
    requests.every((r) => !("path" in r) && !("args" in r) && !("url" in r)),
  ).toBe(true);
  expect(
    await page.evaluate(() => localStorage.getItem("np:catalog")),
  ).not.toContain("private-stream-token");
});

test("pasted links become canonical video IDs while arbitrary hosts are rejected before IPC", async ({
  page,
}) => {
  const { requests } = await nativeFixture(page);
  await page.goto("/");
  await chooseYouTube(page);
  await search(page, `https://youtu.be/${videoId}?t=5&list=ignored`);
  await expect(page.locator(".video-card")).toHaveCount(1);
  expect(requests[0].operation).toBe("video");
  expect(requests[0].videoId).toBe(videoId);
  expect("query" in requests[0]).toBe(false);
  const count = requests.length;
  await search(page, "https://127.0.0.1/private");
  await expect(page.getByRole("alert")).toContainText("Other URL hosts");
  expect(requests).toHaveLength(count);
  await search(page, "documentary");
  await expect(page.locator(".video-card")).toHaveCount(1);
  expect(requests.at(-1)?.operation).toBe("search");
});

test("YouTube records remain in Watch later after source switching and reload", async ({
  page,
}) => {
  await nativeFixture(page);
  await page.goto("/");
  await chooseYouTube(page);
  await search(page);
  await page
    .locator(".video-card")
    .first()
    .getByRole("button", { name: /More options/ })
    .click();
  await page
    .locator(".card-dropdown")
    .getByRole("button", { name: "Watch later", exact: true })
    .click();
  await chooseDemo(page);
  await page.reload();
  await page
    .getByRole("navigation", { name: "Your library" })
    .getByRole("button", { name: /Watch later/ })
    .click();
  await expect(page.locator(".video-card")).toHaveCount(4);
  await page
    .getByRole("button", { name: "A public YouTube video", exact: true })
    .click();
  await expect(
    page.getByRole("dialog").getByText("YOUTUBE · EXTRACTED STREAM"),
  ).toBeVisible();
});

test("mixed demo and YouTube queues resolve the correct source when advancing", async ({
  page,
}) => {
  await nativeFixture(page);
  await page.goto("/");
  await chooseYouTube(page);
  await search(page);
  await page
    .locator(".video-card")
    .first()
    .getByRole("button", { name: /More options/ })
    .click();
  await page.getByRole("button", { name: "Add to queue", exact: true }).click();
  await chooseDemo(page);
  await page.locator(".thumbnail").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("DEMO PLAYBACK")).toBeVisible();
  await dialog.getByRole("button", { name: "Play next in queue" }).click();
  await expect(dialog.getByText("YOUTUBE · EXTRACTED STREAM")).toBeVisible();
});

test("a newer search cancels the old extraction and ignores its late response", async ({
  page,
}) => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { requests, cancellations } = await nativeFixture(page, async (r) => {
    if (r.query === "slow") await gate;
    return {
      ok: true,
      data: {
        entries: [
          raw({ title: r.query === "slow" ? "Stale video" : "Current video" }),
        ],
      },
    };
  });
  await page.goto("/");
  await chooseYouTube(page);
  await search(page, "slow");
  await expect(page.getByRole("status")).toContainText(
    "trusted YouTube extractor",
  );
  await search(page, "current");
  await expect(page.getByText("Current video", { exact: true })).toBeVisible();
  await expect
    .poll(() => cancellations.includes(requests[0].requestId))
    .toBe(true);
  release();
  await expect(page.getByText("Stale video", { exact: true })).toHaveCount(0);
});

test("closing a pending player cancels native stream resolution", async ({
  page,
}) => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { requests, cancellations } = await nativeFixture(page, async (r) => {
    if (r.operation === "video") {
      await gate;
      return { ok: true, data: detail() };
    }
    return { ok: true, data: { entries: [raw()] } };
  });
  await page.goto("/");
  await chooseYouTube(page);
  await search(page);
  await page.locator(".thumbnail").first().click();
  await expect(page.getByRole("dialog").getByRole("status")).toContainText(
    "Finding your stream",
  );
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect
    .poll(() =>
      cancellations.includes(
        requests.find((r) => r.operation === "video")!.requestId,
      ),
    )
    .toBe(true);
  release();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("unplayable extracted formats show errors instead of the sample", async ({
  page,
}) => {
  await nativeFixture(page, (r) => ({
    ok: true,
    data:
      r.operation === "search"
        ? { entries: [raw()] }
        : raw({ formats: [{ ...detail(), acodec: "none" }] }),
  }));
  await page.goto("/");
  await chooseYouTube(page);
  await search(page);
  await page.locator(".thumbnail").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toContainText("DASH merging");
  await expect(dialog.locator("video")).toHaveCount(0);
  await expect(dialog.getByText("DEMO PLAYBACK")).toHaveCount(0);
});

test("setup uses tool identifiers only, reports versions, and can forget trust", async ({
  page,
}) => {
  const operations: string[] = [];
  await page.exposeFunction("fixtureConfigure", (tool?: string) => {
    operations.push(tool || "reset");
    return {
      ok: true,
      data: {
        supported: true,
        configured: tool !== undefined,
        runtimeConfigured: tool === "runtime",
        version: tool ? "2026.11.30" : undefined,
        runtimeVersion: tool === "runtime" ? "2.6.0" : undefined,
      },
    };
  });
  await page.addInitScript(() => {
    const w = window as unknown as {
      fixtureConfigure: (tool?: string) => Promise<unknown>;
    };
    Object.assign(window, {
      desktop: {
        windowAction: () => {},
        youtubeStatus: async () => ({
          supported: true,
          configured: false,
          runtimeConfigured: false,
        }),
        youtubeConfigure: (tool: string) => w.fixtureConfigure(tool),
        youtubeReset: () => w.fixtureConfigure(),
      },
    });
  });
  await page.goto("/");
  await chooseYouTube(page);
  await page
    .getByRole("button", { name: "Set up YouTube tools", exact: true })
    .click();
  const setup = page.getByRole("region", { name: "YouTube extractor setup" });
  await setup.getByRole("button", { name: "Choose yt-dlp.exe" }).click();
  await expect(
    setup.getByText("Version 2026.11.30", { exact: true }),
  ).toBeVisible();
  await setup.getByRole("button", { name: "Choose deno.exe" }).click();
  await expect(setup.getByText(/Tools selected/)).toBeVisible();
  await setup.getByRole("button", { name: "Forget selected tools" }).click();
  await expect(
    setup.getByText(
      "Both tools must be selected before live search and playback.",
    ),
  ).toBeVisible();
  expect(operations).toEqual(["extractor", "runtime", "reset"]);
});

test("extractor failures retry without source substitution or automatic installation", async ({
  page,
}) => {
  let fail = true;
  await nativeFixture(page, () =>
    fail
      ? {
          ok: false,
          error:
            "Set up trusted yt-dlp and Deno executables in Source settings first.",
        }
      : { ok: true, data: { entries: [raw()] } },
  );
  await page.goto("/");
  await chooseYouTube(page);
  await search(page);
  await expect(page.getByRole("alert")).toContainText("Set up trusted");
  await expect(page.locator(".video-card")).toHaveCount(0);
  fail = false;
  await page.getByRole("button", { name: "Retry connection" }).click();
  await expect(page.locator(".video-card")).toHaveCount(1);
  await expect(
    page.getByText("YouTube · Windows", { exact: true }),
  ).toBeVisible();
});

test("YouTube does not fabricate a trending feed or offer sample downloads for live records", async ({
  page,
}) => {
  const downloads: string[] = [];
  page.on("download", (d) => downloads.push(d.suggestedFilename()));
  const { requests } = await nativeFixture(page);
  await page.goto("/");
  await chooseYouTube(page);
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Trending", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "YouTube trending is not connected." }),
  ).toBeVisible();
  expect(requests).toHaveLength(0);
  await search(page);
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
  expect(downloads).toHaveLength(0);
});
