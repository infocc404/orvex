import { PDFDocument, StandardFonts, rgb, degrees } from '../../../node_modules/pdf-lib/dist/pdf-lib.esm.js';

const MAX_PAGES = 2000;
const validIndex = (index, count) => Number.isInteger(index) && index >= 0 && index < count;
const safeColor = (hex = '#222222') => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error('Color must be a six-digit hex value.');
  const value = Number.parseInt(match[1], 16);
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
};

async function load(bytes) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  if (doc.getPageCount() > MAX_PAGES) throw new Error('This document exceeds the page limit.');
  return doc;
}

export async function mergePdfDocuments(documents) {
  if (!Array.isArray(documents) || documents.length < 2) throw new Error('Choose at least two PDF files to merge.');
  const output = await PDFDocument.create();
  for (const bytes of documents) {
    const source = await load(bytes);
    const pages = await output.copyPages(source, source.getPageIndices());
    pages.forEach(page => output.addPage(page));
    if (output.getPageCount() > MAX_PAGES) throw new Error('The merged document exceeds the page limit.');
  }
  return new Uint8Array(await output.save({ useObjectStreams: true }));
}

export async function extractPdfPages(bytes, indexes) {
  const source = await load(bytes);
  if (!Array.isArray(indexes) || indexes.length === 0 || indexes.some(i => !validIndex(i, source.getPageCount()))) {
    throw new Error('Select one or more valid pages.');
  }
  const output = await PDFDocument.create();
  const pages = await output.copyPages(source, indexes);
  pages.forEach(page => output.addPage(page));
  return new Uint8Array(await output.save({ useObjectStreams: true }));
}

export async function reorderPdfPages(bytes, order) {
  const source = await load(bytes);
  if (!Array.isArray(order) || order.length !== source.getPageCount() ||
      order.some(i => !validIndex(i, source.getPageCount())) ||
      new Set(order).size !== source.getPageCount()) {
    throw new Error('Page order must contain every page exactly once.');
  }
  const output = await PDFDocument.create();
  const pages = await output.copyPages(source, order);
  pages.forEach(page => output.addPage(page));
  return new Uint8Array(await output.save({ useObjectStreams: true }));
}

export async function rotatePdfPage(bytes, index, angle = 90) {
  const doc = await load(bytes);
  if (!validIndex(index, doc.getPageCount())) throw new Error('Invalid page number.');
  if (!Number.isFinite(angle) || angle % 90 !== 0) throw new Error('Rotation must be a multiple of 90 degrees.');
  const page = doc.getPage(index);
  page.setRotation(degrees((page.getRotation().angle + angle + 360) % 360));
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function addTextToPdfPage(bytes, index, text, options = {}) {
  const doc = await load(bytes);
  if (!validIndex(index, doc.getPageCount())) throw new Error('Invalid page number.');
  if (typeof text !== 'string' || !text.trim() || text.length > 4000) throw new Error('Enter text (up to 4,000 characters).');
  const page = doc.getPage(index);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = Math.max(6, Math.min(96, Number(options.size) || 16));
  page.drawText(text, { x: Number(options.x) || 48, y: Number(options.y) || 48, size, font, color: safeColor(options.color) });
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function addWatermarkToPdf(bytes, text, options = {}) {
  const doc = await load(bytes);
  if (typeof text !== 'string' || !text.trim() || text.length > 200) throw new Error('Enter a watermark (up to 200 characters).');
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const size = Math.max(12, Math.min(120, Number(options.size) || 48));
  const color = safeColor(options.color || '#888888');
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    page.drawText(text, { x: width * 0.12, y: height * 0.48, size, font, color, opacity: 0.22, rotate: degrees(-35) });
  }
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function addImageToPdfPage(bytes, index, imageBytes, mimeType, options = {}) {
  const doc = await load(bytes);
  if (!validIndex(index, doc.getPageCount())) throw new Error('Invalid page number.');
  if (!(imageBytes instanceof Uint8Array) || imageBytes.byteLength > 20 * 1024 * 1024) throw new Error('Image must be smaller than 20 MB.');
  const image = mimeType === 'image/png' ? await doc.embedPng(imageBytes) :
    mimeType === 'image/jpeg' ? await doc.embedJpg(imageBytes) : null;
  if (!image) throw new Error('Only PNG and JPEG images are supported.');
  const page = doc.getPage(index);
  const width = Math.max(12, Math.min(page.getWidth(), Number(options.width) || 160));
  const height = width * image.height / image.width;
  page.drawImage(image, { x: Number(options.x) || 48, y: Number(options.y) || 48, width, height });
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function addShapeToPdfPage(bytes, index, shape, options = {}) {
  const doc = await load(bytes);
  if (!validIndex(index, doc.getPageCount())) throw new Error('Invalid page number.');
  const page = doc.getPage(index);
  const color = safeColor(options.color || '#f0c419');
  const opacity = Math.max(0.05, Math.min(1, Number(options.opacity) || 0.45));
  const x = Number(options.x) || 60, y = Number(options.y) || 60;
  const width = Math.max(2, Math.min(page.getWidth(), Number(options.width) || 140));
  const height = Math.max(2, Math.min(page.getHeight(), Number(options.height) || 36));
  if (shape === 'highlight') page.drawRectangle({ x, y, width, height, color, opacity });
  else if (shape === 'rectangle') page.drawRectangle({ x, y, width, height, borderColor: color, borderWidth: Math.max(1, Number(options.thickness) || 2), opacity: 0 });
  else if (shape === 'line') page.drawLine({ start: { x, y }, end: { x: x + width, y: y + height }, color, thickness: Math.max(1, Number(options.thickness) || 2), opacity });
  else if (shape === 'ellipse') page.drawEllipse({ x: x + width / 2, y: y + height / 2, xScale: width / 2, yScale: height / 2, borderColor: color, borderWidth: Math.max(1, Number(options.thickness) || 2), opacity: 0 });
  else throw new Error('Unsupported drawing tool.');
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function updatePdfMetadata(bytes, metadata = {}) {
  const doc = await load(bytes);
  if (metadata.title !== undefined) doc.setTitle(String(metadata.title).slice(0, 300));
  if (metadata.author !== undefined) doc.setAuthor(String(metadata.author).slice(0, 200));
  if (metadata.subject !== undefined) doc.setSubject(String(metadata.subject).slice(0, 500));
  if (metadata.keywords !== undefined) doc.setKeywords(String(metadata.keywords).split(',').map(s => s.trim()).filter(Boolean).slice(0, 30));
  if (metadata.creator !== undefined) doc.setCreator(String(metadata.creator).slice(0, 200));
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function listPdfFormFields(bytes) {
  const doc = await load(bytes);
  return doc.getForm().getFields().map(field => ({ name: field.getName(), type: field.constructor.name }));
}

export async function fillPdfForm(bytes, values = {}) {
  const doc = await load(bytes);
  const form = doc.getForm();
  for (const [name, value] of Object.entries(values)) {
    const field = form.getField(name);
    if (field.setText) field.setText(String(value));
    else if (field.check && value === true) field.check();
    else if (field.uncheck && value === false) field.uncheck();
    else if (field.select && typeof value === 'string') field.select(value);
  }
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function optimizePdf(bytes) {
  const doc = await load(bytes);
  return new Uint8Array(await doc.save({ useObjectStreams: true, objectsPerTick: 50 }));
}

export async function replacePdfPageWithImage(bytes, index, imageBytes, mimeType = 'image/png') {
  const doc = await load(bytes);
  if (!validIndex(index, doc.getPageCount())) throw new Error('Invalid page number.');
  if (!(imageBytes instanceof Uint8Array) || imageBytes.byteLength > 40 * 1024 * 1024) throw new Error('Enhanced page image is too large.');
  const image = mimeType === 'image/png' ? await doc.embedPng(imageBytes) :
    mimeType === 'image/jpeg' ? await doc.embedJpg(imageBytes) : null;
  if (!image) throw new Error('Only PNG and JPEG images are supported.');
  const oldPage = doc.getPage(index);
  const { width, height } = oldPage.getSize();
  const rotation = oldPage.getRotation();
  doc.removePage(index);
  const page = doc.insertPage(index, [width, height]);
  page.setRotation(rotation);
  page.drawImage(image, { x: 0, y: 0, width, height });
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function splitPdfIntoFiles(bytes) {
  const source = await load(bytes);
  const files = [];
  for (let index = 0; index < source.getPageCount(); index++) {
    const output = await PDFDocument.create();
    const [page] = await output.copyPages(source, [index]);
    output.addPage(page);
    const number = String(index + 1).padStart(3, '0');
    files.push({ name: 'page-' + number + '.pdf', bytes: new Uint8Array(await output.save({ useObjectStreams: true })) });
  }
  return files;
}
