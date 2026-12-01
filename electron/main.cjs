const { app, BrowserWindow, ipcMain, shell, session } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const isDev = process.argv.includes("--dev") && !app.isPackaged;
const rendererUrl = isDev
  ? "http://localhost:5173/"
  : pathToFileURL(path.join(__dirname, "../dist/index.html")).href;
let mainWindow;
const safeExternal = (url) => {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "github.com" &&
      parsed.pathname.startsWith("/TeamNewPipe/")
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
    mainWindow = null;
  });
  void mainWindow.loadURL(rendererUrl);
}
app.whenReady().then(async () => {
  const { requestPeerTube } = await import("./peertube.mjs");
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
