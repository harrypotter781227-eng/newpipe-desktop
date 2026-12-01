const {
  app,
  BrowserWindow,
  ipcMain,
  shell,
  session,
  dialog,
} = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const isDev = process.argv.includes("--dev") && !app.isPackaged;
const rendererUrl = isDev
  ? "http://localhost:5173/"
  : pathToFileURL(path.join(__dirname, "../dist/index.html")).href;
let mainWindow;
let youtube;
let selectingTool = false;
const trustedSender = (event) =>
  mainWindow &&
  !mainWindow.isDestroyed() &&
  event.sender === mainWindow.webContents &&
  event.senderFrame === mainWindow.webContents.mainFrame &&
  event.senderFrame.url === rendererUrl;
const safeExternal = (url) => {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      !parsed.username &&
      !parsed.password &&
      !parsed.port &&
      parsed.hostname === "github.com" &&
      (parsed.pathname.startsWith("/TeamNewPipe/") ||
        ["/yt-dlp/yt-dlp/releases", "/denoland/deno/releases"].some(
          (prefix) =>
            parsed.pathname === prefix ||
            parsed.pathname.startsWith(prefix + "/"),
        ))
    );
  } catch {
    return false;
  }
};
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 980,
    minWidth: 820,
    minHeight: 620,
    title: "NewPipe Desktop — Community edition",
    icon: path.join(__dirname, isDev ? "../public/app.ico" : "../dist/app.ico"),
    backgroundColor: "#fafaf7",
    frame: false,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (safeExternal(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url !== rendererUrl) {
      event.preventDefault();
      if (safeExternal(url)) void shell.openExternal(url);
    }
  });
  mainWindow.webContents.on("will-attach-webview", (event) =>
    event.preventDefault(),
  );
  mainWindow.on("closed", () => {
    youtube?.cancelAll();
    mainWindow = null;
  });
  void mainWindow.loadURL(rendererUrl);
}
app.whenReady().then(async () => {
  const { requestPeerTube } = await import("./peertube.mjs");
  const { createYouTubeService } = await import("./youtube.mjs");
  youtube = createYouTubeService({
    configPath: path.join(app.getPath("userData"), "youtube-tools.json"),
  });
  const denied = () => ({
    ok: false,
    error: "This operation is only available to the application window.",
  });
  ipcMain.handle("youtube:status", (event) =>
    trustedSender(event) ? youtube.getStatus() : null,
  );
  ipcMain.handle("youtube:request", (event, request) =>
    trustedSender(event) ? youtube.request(request) : denied(),
  );
  ipcMain.handle("youtube:reset", (event) =>
    trustedSender(event) ? youtube.reset() : denied(),
  );
  ipcMain.on("youtube:cancel", (event, requestId) => {
    if (trustedSender(event)) youtube.cancel(requestId);
  });
  ipcMain.handle("youtube:configure", async (event, tool) => {
    if (!trustedSender(event)) return denied();
    if (!["extractor", "runtime"].includes(tool) || selectingTool)
      return { ok: false, error: "Finish the current setup dialog first." };
    if (!(await youtube.getStatus()).supported)
      return {
        ok: false,
        error: "YouTube extraction currently requires the Windows desktop app.",
      };
    selectingTool = true;
    try {
      const owner = mainWindow;
      if (!owner || owner.isDestroyed()) return denied();
      const name = tool === "extractor" ? "yt-dlp.exe" : "deno.exe";
      const selection = await dialog.showOpenDialog(owner, {
        title: `Choose official ${name}`,
        properties: ["openFile"],
        filters: [{ name: "Windows executable", extensions: ["exe"] }],
      });
      if (selection.canceled || !selection.filePaths[0] || owner.isDestroyed())
        return { ok: true, data: await youtube.getStatus() };
      const trust = await dialog.showMessageBox(owner, {
        type: "warning",
        title: "Trust this external program?",
        message: `Approve and run ${name}?`,
        detail: `Only approve an official binary you downloaded and verified. It runs with your Windows account permissions, outside the renderer sandbox. The app will execute it to check its version and later to extract public videos. It will not download or update tools automatically.\n\nSelected file: ${selection.filePaths[0]}`,
        buttons: ["Cancel", "Trust and verify"],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
      });
      if (trust.response !== 1 || owner.isDestroyed())
        return { ok: true, data: await youtube.getStatus() };
      return youtube.approveExecutable(tool, selection.filePaths[0]);
    } catch {
      return {
        ok: false,
        error: "Could not complete the tool-selection dialog.",
      };
    } finally {
      selectingTool = false;
    }
  });
  app.on("before-quit", () => youtube.cancelAll());
  ipcMain.handle("media:peertube", (event, request) => {
    if (
      !mainWindow ||
      event.sender !== mainWindow.webContents ||
      event.senderFrame !== mainWindow.webContents.mainFrame ||
      event.senderFrame.url !== rendererUrl
    ) {
      return {
        ok: false,
        error:
          "Media requests are only available to the main application window.",
      };
    }
    return requestPeerTube(request);
  });
  session.defaultSession.setPermissionRequestHandler(
    (_contents, _permission, callback) => callback(false),
  );
  session.defaultSession.setPermissionCheckHandler(() => false);
  if (!isDev) {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) =>
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          "Content-Security-Policy": [
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; media-src 'self' blob: https:; connect-src https:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-src 'none'",
          ],
        },
      }),
    );
  }
  ipcMain.on("window:action", (event, action) => {
    if (
      !mainWindow ||
      event.sender !== mainWindow.webContents ||
      event.senderFrame !== mainWindow.webContents.mainFrame
    )
      return;
    if (action === "minimize") mainWindow.minimize();
    else if (action === "maximize")
      mainWindow.isMaximized()
        ? mainWindow.unmaximize()
        : mainWindow.maximize();
    else if (action === "close") mainWindow.close();
  });
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
