// ORVEX native bridge. Electron remains available during the staged Tauri migration.
if (window.__TAURI__?.core?.invoke) {
  const invoke = window.__TAURI__.core.invoke;
  window.orvex = Object.freeze({
    openPdf: () => invoke('open_pdf'),
    savePdf: payload => invoke('save_pdf', { payload }),
    getAppInfo: () => invoke('app_info'),
    saveRecovery: payload => invoke('save_recovery', { payload }),
    loadRecovery: () => invoke('load_recovery'),
    clearRecovery: () => invoke('clear_recovery'),
    openUpdateUrl: url => invoke('open_update_url', { url })
  });
}
