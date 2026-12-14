import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { renderPdfPagesToImages } from '../src/renderer/js/pdf-image-export.js';

test('image export rejects an invalid page index before rendering', async () => {
  const doc = await PDFDocument.create(); doc.addPage([100, 100]);
  const bytes = new Uint8Array(await doc.save());
  await assert.rejects(() => renderPdfPagesToImages(bytes, { currentPage: 3 }), /valid page/);
});

test('image export enforces scale and page-count bounds in source', async () => {
  const source = await (await import('node:fs/promises')).readFile(new URL('../src/renderer/js/pdf-image-export.js', import.meta.url), 'utf8');
  assert.match(source, /Math\.min\(3, Number\(options\.scale\)/);
  assert.match(source, /indexes\.length > 500/);
});
