import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('every visible button has a click handler', async () => {
  const html = await readFile(new URL('../src/renderer/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../src/renderer/js/app.js', import.meta.url), 'utf8');
  const scanner = await readFile(new URL('../src/renderer/js/scanner-editor.js', import.meta.url), 'utf8');
  const ids = [...html.matchAll(/<button[^>]*id="([^"]+)"/g)].map(match => match[1]);
  const missing = ids.filter(id => !app.includes("$('" + id + "').addEventListener") && !scanner.includes("$('" + id + "').addEventListener"));
  assert.deepEqual(missing, [], 'Buttons without click handlers: ' + missing.join(', '));
});

test('all drawing tools are enabled with an open document', async () => {
  const app = await readFile(new URL('../src/renderer/js/app.js', import.meta.url), 'utf8');
  const match = app.match(/const controls = \[([^\]]+)\]/);
  assert.ok(match, 'Document controls list must exist');
  const controls = [...match[1].matchAll(/'([^']+)'/g)].map(item => item[1]);
  for (const id of ['rectangleButton', 'ellipseButton', 'lineButton', 'penButton']) {
    assert.ok(controls.includes(id), id + ' must be enabled when a PDF is open');
  }
});


test('image export and OCR controls are wired to real workflows', async () => {
  const app = await readFile(new URL('../src/renderer/js/app.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../src/renderer/index.html', import.meta.url), 'utf8');
  for (const id of ['exportImagesButton', 'ocrButton', 'imageExportStart', 'imageExportCancel', 'imageExportClose', 'ocrRun', 'ocrSave', 'ocrClose', 'ocrCancel']) {
    assert.ok(html.includes('id="' + id + '"'), id + ' must exist');
    assert.ok(app.includes("$('" + id + "').addEventListener"), id + ' must have an event handler');
  }
  assert.match(app, /renderPdfPagesToImages/);
  assert.match(app, /Tesseract\.createWorker/);
  assert.match(app, /worker\.recognize/);
  assert.match(app, /saveText/);
});

test('batch PDF tool has a file input and change handler', async () => {
  const html = await readFile(new URL('../src/renderer/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../src/renderer/js/app.js', import.meta.url), 'utf8');
  assert.match(html, /id="batchInput"[^>]*multiple/);
  assert.match(app, /\$\('batchInput'\)\.addEventListener\('change'/);
  assert.match(app, /case 'batch': \$\('batchInput'\)\.click\(\)/);
});
