const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('orvex', Object.freeze({
  openPdf: () => ipcRenderer.invoke('orvex:open-pdf'),
  savePdf: (payload) => ipcRenderer.invoke('orvex:save-pdf', payload),
  getAppInfo: () => ipcRenderer.invoke('orvex:app-info')
}));
