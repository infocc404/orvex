import { PDFDocument, StandardFonts, rgb } from '../../../node_modules/pdf-lib/dist/pdf-lib.esm.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export async function addPageNumbers(bytes, options = {}) {
  const doc = await PDFDocument.load(bytes);
  const start = Number.isInteger(options.startAt) ? options.startAt : 1;
  const size = clamp(Number(options.size) || 10, 6, 24);
  const colorHex = /^#[0-9a-f]{6}$/i.test(options.color || '') ? options.color : '#555555';
  const n = Number.parseInt(colorHex.slice(1), 16);
  const color = rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  pages.forEach((page, index) => {
    const label = String(start + index);
    const width = font.widthOfTextAtSize(label, size);
    const { width: pageWidth } = page.getSize();
    page.drawText(label, { x: (pageWidth - width) / 2, y: 22, size, font, color });
  });
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function cropPdfPages(bytes, margins = {}) {
  const doc = await PDFDocument.load(bytes);
  const top = Math.max(0, Number(margins.top) || 0);
  const right = Math.max(0, Number(margins.right) || 0);
  const bottom = Math.max(0, Number(margins.bottom) || 0);
  const left = Math.max(0, Number(margins.left) || 0);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    if (left + right >= width || top + bottom >= height) {
      throw new Error('Crop margins must leave a visible area on every page.');
    }
    const current = page.getCropBox();
    page.setCropBox(current.x + left, current.y + bottom, current.width - left - right, current.height - top - bottom);
  }
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export function createPdfHtmlDocument(pages, title = 'ORVEX PDF export') {
  const escape = value => String(value).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
  const body = pages.map((page, index) => '<section class="page"><h2>Page ' + (index + 1) + '</h2><pre>' + escape(page) + '</pre></section>').join('\n');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + escape(title) + '</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:900px;margin:2rem auto;padding:0 1rem;color:#222}.page{page-break-after:always;border-bottom:1px solid #ddd;padding:1rem 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}</style></head><body>' + body + '</body></html>';
}
