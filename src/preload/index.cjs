const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('orvex', Object.freeze({
  openPdf: () => ipcRenderer.invoke('orvex:open-pdf'),
  savePdf: (payload) => ipcRenderer.invoke('orvex:save-pdf', payload),
  getAppInfo: () => ipcRenderer.invoke('orvex:app-info'),
  saveRecovery: (payload) => ipcRenderer.invoke('orvex:save-recovery', payload),
  loadRecovery: () => ipcRenderer.invoke('orvex:load-recovery'),
  clearRecovery: () => ipcRenderer.invoke('orvex:clear-recovery')
}));
