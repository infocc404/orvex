// Electron's context-isolated preload exposes the only supported native bridge.
// Keep filesystem access and privileged operations in src/preload/index.cjs.
if (!window.orvex) {
  throw new Error('ORVEX Electron preload bridge is unavailable. Restart the desktop application.');
}
