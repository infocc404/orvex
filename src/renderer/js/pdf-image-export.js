import * as pdfjs from '../../../node_modules/pdfjs-dist/build/pdf.mjs';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../../../node_modules/pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;

export async function renderPdfPagesToImages(bytes, options = {}, onProgress = () => {}) {
  const format = options.format === 'jpeg' ? 'jpeg' : 'png';
  const scale = Math.max(1, Math.min(3, Number(options.scale) || 2));
  const quality = Math.max(0.5, Math.min(1, Number(options.quality) || 0.9));
  const currentOnly = options.currentPage != null;
  const loading = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await loading.promise;
  const indexes = currentOnly ? [Number(options.currentPage)] : Array.from({ length: pdf.numPages }, (_, i) => i);
  if (!indexes.length || indexes.some(i => !Number.isInteger(i) || i < 0 || i >= pdf.numPages)) {
    await pdf.destroy(); throw new Error('Choose a valid page to export.');
  }
  if (indexes.length > 500) { await pdf.destroy(); throw new Error('Image export is limited to 500 pages at a time.'); }
  const files = [];
  let totalPixels = 0;
  try {
    for (let i = 0; i < indexes.length; i++) {
      const pageNumber = indexes[i] + 1;
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale });
      const pixels = Math.ceil(viewport.width) * Math.ceil(viewport.height);
      totalPixels += pixels;
      if (pixels > 45_000_000 || totalPixels > 260_000_000) throw new Error('This export is too large. Choose a lower image scale.');
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Could not create an image canvas.');
      context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: context, viewport, background: '#ffffff' }).promise;
      const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
      const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Could not encode page image.')), mimeType, quality));
      files.push({
        name: 'page-' + String(pageNumber).padStart(4, '0') + (format === 'jpeg' ? '.jpg' : '.png'),
        mimeType, bytes: new Uint8Array(await blob.arrayBuffer())
      });
      canvas.width = 1; canvas.height = 1;
      onProgress({ completed: i + 1, total: indexes.length, page: pageNumber });
    }
    return files;
  } finally {
    await pdf.destroy();
  }
}
