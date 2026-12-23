import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { addPageNumbers, cropPdfPages, createPdfHtmlDocument } from '../src/renderer/js/advanced-pdf-tools.js';
import { splitPdfIntoFiles } from '../src/renderer/js/pdf-operations.js';

async function sample() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 400]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('Source text', { x: 20, y: 350, size: 12, font });
  return new Uint8Array(await doc.save());
}

test('page numbering adds text to every page without changing page count', async () => {
  const source = await sample();
  const numbered = await addPageNumbers(source, { startAt: 7 });
  const doc = await PDFDocument.load(numbered);
  assert.equal(doc.getPageCount(), 1);
  assert.ok(numbered.length > source.length);
});

test('crop margins reduce the visible page box and reject invalid dimensions', async () => {
  const cropped = await cropPdfPages(await sample(), { top: 10, right: 20, bottom: 30, left: 40 });
  const doc = await PDFDocument.load(cropped);
  const box = doc.getPage(0).getCropBox();
  assert.equal(box.width, 240);
  assert.equal(box.height, 360);
  await assert.rejects(async () => cropPdfPages(await sample(), { left: 300 }), /visible area/);
});

test('HTML export escapes extracted content', () => {
  const html = createPdfHtmlDocument(['<script>alert("x")</script>'], 'Test & document');
  assert.match(html, /Test &amp; document/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;/);
});

test('split creates one valid PDF per source page', async () => {
  const sourceDoc = await PDFDocument.create();
  sourceDoc.addPage([200, 300]);
  sourceDoc.addPage([250, 350]);
  const files = await splitPdfIntoFiles(new Uint8Array(await sourceDoc.save()));
  assert.equal(files.length, 2);
  assert.deepEqual(files.map(file => file.name), ['page-001.pdf', 'page-002.pdf']);
  for (const file of files) assert.equal((await PDFDocument.load(file.bytes)).getPageCount(), 1);
});
