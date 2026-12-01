const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktop", {
  youtubeStatus: () => ipcRenderer.invoke("youtube:status"),
  youtubeConfigure: (tool) => ipcRenderer.invoke("youtube:configure", tool),
  youtubeReset: () => ipcRenderer.invoke("youtube:reset"),
  youtubeRequest: (request) => ipcRenderer.invoke("youtube:request", request),
  youtubeCancel: (requestId) => ipcRenderer.send("youtube:cancel", requestId),
  mediaRequest: (request) => ipcRenderer.invoke("media:peertube", request),
  windowAction: (action) => {
    if (["minimize", "maximize", "close"].includes(action))
      ipcRenderer.send("window:action", action);
  },
});
