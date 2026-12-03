import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
let mainWindow;
const MAX_PDF_BYTES = 512 * 1024 * 1024;
const isDev = process.argv.includes('--dev');

function isTrustedSender(event) {
  const frameUrl = event.senderFrame?.url ?? '';
  return frameUrl.startsWith('file://') && frameUrl.includes('/src/renderer/index.html');
}

function assertTrusted(event) {
  if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 900,
    minHeight: 640,
    backgroundColor: '#f4f1eb',
    show: false,
    webPreferences: {
      preload: path.join(here, '../preload/index.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.loadFile(path.join(here, '../renderer/index.html'));
  if (isDev) mainWindow.webContents.openDevTools({ mode: 'detach' });
  mainWindow.on('closed', () => { mainWindow = null; });
}

function registerIpc() {
  ipcMain.handle('orvex:open-pdf', async (event) => {
    assertTrusted(event);
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Open PDF',
      properties: ['openFile'],
      filters: [{ name: 'PDF documents', extensions: ['pdf'] }]
    });
    if (result.canceled || !result.filePaths[0]) return null;
    const filePath = result.filePaths[0];
    const stat = await fs.stat(filePath);
    if (!stat.isFile() || stat.size > MAX_PDF_BYTES) throw new Error('The PDF is too large (maximum 512 MB).');
    const data = await fs.readFile(filePath);
    if (data.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('The selected file is not a valid PDF.');
    return { name: path.basename(filePath), bytes: new Uint8Array(data) };
  });

  ipcMain.handle('orvex:save-pdf', async (event, payload) => {
    assertTrusted(event);
    if (!payload || typeof payload.name !== 'string' || !(payload.bytes instanceof Uint8Array)) {
      throw new Error('Invalid PDF export payload.');
    }
    if (payload.bytes.byteLength < 5 || payload.bytes.byteLength > MAX_PDF_BYTES) throw new Error('Invalid export size.');
    if (String.fromCharCode(...payload.bytes.subarray(0, 5)) !== '%PDF-') throw new Error('Export is not a PDF document.');
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save PDF',
      defaultPath: payload.name.replace(/\.pdf$/i, '') + '-orvex.pdf',
      filters: [{ name: 'PDF documents', extensions: ['pdf'] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    const target = result.filePath.toLowerCase().endsWith('.pdf') ? result.filePath : `${result.filePath}.pdf`;
    const temp = `${target}.${process.pid}.tmp`;
    await fs.writeFile(temp, payload.bytes, { flag: 'wx' });
    await fs.rename(temp, target);
    return { canceled: false, path: target };
  });

  ipcMain.handle('orvex:app-info', (event) => {
    assertTrusted(event);
    return { version: app.getVersion(), platform: process.platform };
  });
}

app.whenReady().then(() => {
  app.setAppUserModelId('com.orvex.pdfstudio');
  registerIpc();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
