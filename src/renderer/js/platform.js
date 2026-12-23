// Tauri 2 native bridge. All privileged file operations stay in Rust commands.
const invoke = window.__TAURI__?.core?.invoke;
if (typeof invoke !== 'function') {
  throw new Error('ORVEX Tauri bridge is unavailable. Please restart the application.');
}
const asBytes = (value) => value instanceof Uint8Array ? Array.from(value) : Array.from(value || []);
window.orvex = Object.freeze({
  openPdf: async () => {
    const file = await invoke('open_pdf');
    return file ? { ...file, bytes: new Uint8Array(file.bytes) } : null;
  },
  savePdf: (payload) => invoke('save_pdf', { payload: { ...payload, bytes: asBytes(payload.bytes) } }),
  saveImageZip: (payload) => invoke('save_image_zip', { payload: { ...payload, bytes: asBytes(payload.bytes) } }),
  saveArchive: (payload) => invoke('save_archive', { payload: { ...payload, bytes: asBytes(payload.bytes) } }),
  saveImage: (payload) => invoke('save_image', { payload: { ...payload, bytes: asBytes(payload.bytes) } }),
  saveText: (payload) => invoke('save_text', { payload }),
  saveHtml: (payload) => invoke('save_html', { payload }),
  getAppInfo: () => invoke('app_info'),
  saveRecovery: (payload) => invoke('save_recovery', { payload: { ...payload, bytes: asBytes(payload.bytes) } }),
  loadRecovery: async () => {
    const file = await invoke('load_recovery');
    return file ? { ...file, bytes: new Uint8Array(file.bytes) } : null;
  },
  clearRecovery: () => invoke('clear_recovery'),
  openUpdateUrl: (url) => invoke('open_update_url', { url })
});
