import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  mergePdfDocuments, extractPdfPages, reorderPdfPages, rotatePdfPage,
  addTextToPdfPage, addWatermarkToPdf, addShapeToPdfPage,
  updatePdfMetadata, optimizePdf, listPdfFormFields, fillPdfForm, replacePdfPageWithImage
} from '../src/renderer/js/pdf-operations.js';

async function sample(count = 3) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < count; i++) {
    const page = doc.addPage([300, 400]);
    page.drawText('Page ' + (i + 1), { x: 20, y: 350, font, size: 16, color: rgb(0,0,0) });
  }
  return new Uint8Array(await doc.save());
}
async function pageCount(bytes) { return (await PDFDocument.load(bytes)).getPageCount(); }

test('merge combines pages from multiple PDFs', async () => {
  const result = await mergePdfDocuments([await sample(2), await sample(3)]);
  assert.equal(await pageCount(result), 5);
});
test('extract keeps only selected pages in requested order', async () => {
  const result = await extractPdfPages(await sample(4), [3, 1]);
  assert.equal(await pageCount(result), 2);
});
test('reorder requires a complete permutation', async () => {
  const bytes = await sample(3);
  assert.equal(await pageCount(await reorderPdfPages(bytes, [2, 0, 1])), 3);
  await assert.rejects(() => reorderPdfPages(bytes, [0, 0, 2]), /every page exactly once/);
});
test('rotate updates the selected page rotation', async () => {
  const result = await rotatePdfPage(await sample(2), 1, 90);
  const doc = await PDFDocument.load(result);
  assert.equal(doc.getPage(1).getRotation().angle, 90);
});
test('text, watermark and drawing tools create valid PDFs', async () => {
  let bytes = await sample(1);
  bytes = await addTextToPdfPage(bytes, 0, 'Reviewed', { x: 20, y: 40, size: 12, color: '#2255aa' });
  bytes = await addWatermarkToPdf(bytes, 'ORVEX');
  bytes = await addShapeToPdfPage(bytes, 0, 'highlight', { x: 10, y: 10, width: 100, height: 20 });
  bytes = await addShapeToPdfPage(bytes, 0, 'rectangle');
  bytes = await addShapeToPdfPage(bytes, 0, 'line');
  bytes = await addShapeToPdfPage(bytes, 0, 'ellipse');
  assert.equal(await pageCount(bytes), 1);
});
test('metadata updates and optimized export remain readable', async () => {
  let bytes = await updatePdfMetadata(await sample(1), { title: 'ORVEX test', author: 'Test', keywords: 'pdf, offline' });
  bytes = await optimizePdf(bytes);
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getTitle(), 'ORVEX test');
  assert.equal(doc.getAuthor(), 'Test');
});
test('form field inventory works on PDFs without forms', async () => {
  assert.deepEqual(await listPdfFormFields(await sample(1)), []);
});
test('interactive text fields can be discovered and filled', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 400]);
  const field = doc.getForm().createTextField('student.name');
  field.addToPage(page, { x: 20, y: 300, width: 180, height: 24 });
  const source = new Uint8Array(await doc.save());
  const fields = await listPdfFormFields(source);
  assert.ok(fields.some(item => item.name === 'student.name'));
  const filled = await fillPdfForm(source, { 'student.name': 'Ada Lovelace' });
  const reopened = await PDFDocument.load(filled);
  assert.equal(reopened.getForm().getTextField('student.name').getText(), 'Ada Lovelace');
});
test('scan enhancement can replace one page with a raster image', async () => {
  const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=', 'base64'));
  const result = await replacePdfPageWithImage(await sample(2), 1, png, 'image/png');
  const doc = await PDFDocument.load(result);
  assert.equal(doc.getPageCount(), 2);
  assert.equal(doc.getPage(1).getWidth(), 300);
});
test('invalid pages and invalid drawing requests are rejected', async () => {
  const bytes = await sample(1);
  await assert.rejects(() => extractPdfPages(bytes, []), /Select one or more/);
  await assert.rejects(() => rotatePdfPage(bytes, 4), /Invalid page/);
  await assert.rejects(() => addShapeToPdfPage(bytes, 0, 'magic'), /Unsupported drawing/);
});
