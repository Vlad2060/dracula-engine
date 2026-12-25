const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dracula', {
  gpuInfo: () => ipcRenderer.invoke('gpu-info'),
  spotifyArtist: id => ipcRenderer.invoke('spotify-artist', id),
  aiStatus: () => ipcRenderer.invoke('ai-status'),
  aiInstall: () => ipcRenderer.invoke('ai-install'),
  aiCancelInstall: () => ipcRenderer.invoke('ai-cancel-install'),
  aiGenerate: o => ipcRenderer.invoke('ai-generate', o),
  aiCancel: () => ipcRenderer.invoke('ai-cancel'),
  aiOpenFolder: () => ipcRenderer.invoke('ai-open-folder'),
  aiReveal: p => ipcRenderer.invoke('ai-save', p),
  onAiProgress: cb => ipcRenderer.on('ai-progress', (_e, p) => cb(p))
});
