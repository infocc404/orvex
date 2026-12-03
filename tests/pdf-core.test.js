import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

test('pdf-lib can create a valid PDF with multiple pages and text', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('ORVEX offline PDF test', { x: 48, y: 740, size: 18, font, color: rgb(0.1, 0.1, 0.1) });
  doc.addPage([612, 792]);
  const bytes = await doc.save();
  const reopened = await PDFDocument.load(bytes);
  assert.equal(reopened.getPageCount(), 2);
  assert.ok(bytes.length > 100);
});
