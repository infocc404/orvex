import { app, BrowserWindow, dialog, ipcMain, shell, session } from 'electron';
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
    minWidth: 360,
    minHeight: 560,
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


  ipcMain.handle('orvex:save-image-zip', async (event, payload) => {
    assertTrusted(event);
    if (!payload || typeof payload.name !== 'string' || !(payload.bytes instanceof Uint8Array)) throw new Error('Invalid image archive payload.');
    if (payload.bytes.byteLength < 22 || payload.bytes.byteLength > MAX_PDF_BYTES ||
        payload.bytes[0] !== 0x50 || payload.bytes[1] !== 0x4b || payload.bytes[2] !== 0x03 || payload.bytes[3] !== 0x04) {
      throw new Error('Invalid ZIP archive.');
    }
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save page images',
      defaultPath: payload.name.replace(/\\.zip$/i, '') + '-images.zip',
      filters: [{ name: 'ZIP archives', extensions: ['zip'] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    const target = result.filePath.toLowerCase().endsWith('.zip') ? result.filePath : result.filePath + '.zip';
    const temp = target + '.' + process.pid + '.tmp';
    await fs.writeFile(temp, payload.bytes, { flag: 'wx' });
    await fs.rename(temp, target);
    return { canceled: false, path: target };
  });

  ipcMain.handle('orvex:save-image', async (event, payload) => {
    assertTrusted(event);
    if (!payload || typeof payload.name !== 'string' || !(payload.bytes instanceof Uint8Array) ||
        !['image/png', 'image/jpeg'].includes(payload.mimeType)) throw new Error('Invalid image export payload.');
    const png = payload.mimeType === 'image/png';
    const valid = png
      ? payload.bytes.length > 8 && payload.bytes[0] === 0x89 && payload.bytes[1] === 0x50 && payload.bytes[2] === 0x4e && payload.bytes[3] === 0x47
      : payload.bytes.length > 3 && payload.bytes[0] === 0xff && payload.bytes[1] === 0xd8 && payload.bytes[payload.bytes.length - 2] === 0xff && payload.bytes[payload.bytes.length - 1] === 0xd9;
    if (!valid || payload.bytes.byteLength > MAX_PDF_BYTES) throw new Error('Invalid or oversized image file.');
    const extension = png ? 'png' : 'jpg';
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save page image',
      defaultPath: payload.name.replace(/\\.(png|jpe?g)$/i, '') + '.' + extension,
      filters: [{ name: png ? 'PNG images' : 'JPEG images', extensions: [extension] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    const target = result.filePath.toLowerCase().endsWith('.' + extension) ? result.filePath : result.filePath + '.' + extension;
    const temp = target + '.' + process.pid + '.tmp';
    await fs.writeFile(temp, payload.bytes, { flag: 'wx' });
    await fs.rename(temp, target);
    return { canceled: false, path: target };
  });

  ipcMain.handle('orvex:save-text', async (event, payload) => {
    assertTrusted(event);
    if (!payload || typeof payload.name !== 'string' || typeof payload.text !== 'string' || payload.text.length > 20_000_000) {
      throw new Error('Invalid text export payload.');
    }
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save recognized text',
      defaultPath: payload.name.replace(/\\.pdf$/i, '') + '-ocr.txt',
      filters: [{ name: 'Text documents', extensions: ['txt'] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    const target = result.filePath.toLowerCase().endsWith('.txt') ? result.filePath : result.filePath + '.txt';
    const temp = target + '.' + process.pid + '.tmp';
    await fs.writeFile(temp, payload.text, { encoding: 'utf8', flag: 'wx' });
    await fs.rename(temp, target);
    return { canceled: false, path: target };
  });

  ipcMain.handle('orvex:save-recovery', async (event, payload) => {
    assertTrusted(event);
    if (!payload || typeof payload.name !== 'string' || !(payload.bytes instanceof Uint8Array)) throw new Error('Invalid recovery payload.');
    if (payload.bytes.byteLength < 5 || payload.bytes.byteLength > MAX_PDF_BYTES || String.fromCharCode(...payload.bytes.subarray(0, 5)) !== '%PDF-') throw new Error('Invalid recovery PDF.');
    const directory = app.getPath('userData');
    await fs.mkdir(directory, { recursive: true });
    const pdfTemp = path.join(directory, 'recovery.pdf.tmp');
    const metaTemp = path.join(directory, 'recovery.json.tmp');
    await fs.writeFile(pdfTemp, payload.bytes);
    await fs.writeFile(metaTemp, JSON.stringify({ name: path.basename(payload.name).slice(0, 255), savedAt: new Date().toISOString() }));
    await fs.rename(pdfTemp, path.join(directory, 'recovery.pdf'));
    await fs.rename(metaTemp, path.join(directory, 'recovery.json'));
    return { saved: true };
  });

  ipcMain.handle('orvex:load-recovery', async (event) => {
    assertTrusted(event);
    try {
      const directory = app.getPath('userData');
      const [bytes, meta] = await Promise.all([
        fs.readFile(path.join(directory, 'recovery.pdf')),
        fs.readFile(path.join(directory, 'recovery.json'), 'utf8')
      ]);
      if (bytes.byteLength < 5 || bytes.byteLength > MAX_PDF_BYTES || bytes.subarray(0, 5).toString('ascii') !== '%PDF-') return null;
      const details = JSON.parse(meta);
      return { name: typeof details.name === 'string' ? details.name : 'Recovered document.pdf', savedAt: details.savedAt, bytes: new Uint8Array(bytes) };
    } catch (error) {
      if (error.code !== 'ENOENT') console.error('Recovery read failed:', error);
      return null;
    }
  });

  ipcMain.handle('orvex:clear-recovery', async (event) => {
    assertTrusted(event);
    const directory = app.getPath('userData');
    await Promise.all([
      fs.rm(path.join(directory, 'recovery.pdf'), { force: true }),
      fs.rm(path.join(directory, 'recovery.json'), { force: true }),
      fs.rm(path.join(directory, 'recovery.pdf.tmp'), { force: true }),
      fs.rm(path.join(directory, 'recovery.json.tmp'), { force: true })
    ]);
    return { cleared: true };
  });

  ipcMain.handle('orvex:app-info', (event) => {
    assertTrusted(event);
    return { version: app.getVersion(), platform: process.platform };
  });
}

app.whenReady().then(() => {
  app.setAppUserModelId('com.orvex.pdfstudio');
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const trusted = webContents.getURL().startsWith('file://') && webContents.getURL().includes('/src/renderer/index.html');
    callback(trusted && permission === 'media');
  });
  session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
    const trusted = webContents?.getURL?.().startsWith('file://') && webContents.getURL().includes('/src/renderer/index.html');
    return Boolean(trusted && permission === 'media');
  });
  registerIpc();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
