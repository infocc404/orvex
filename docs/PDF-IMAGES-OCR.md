# PDF image export and local OCR

## PDF to images

- Uses the bundled PDF.js renderer to export the current PDF as PNG or JPEG.
- Supports current page or all pages, 1x–3x render scale, and JPEG quality.
- Multiple pages are written into a ZIP archive using the ZIP Store method; image files are already compressed.
- Export runs locally and does not upload PDF contents.
- Limits: 500 pages per batch, 45 MP per page, 260 MP total per export.

## OCR

- Uses Tesseract.js 7 (Apache-2.0) with Arabic (`ara`) and English (`eng`) LSTM data.
- The OCR runtime, WebAssembly core and language packs are fetched only after the user chooses OCR. The PDF/image itself is processed in the local worker; only public engine/model assets are downloaded.
- Tesseract.js caches language data in the browser's IndexedDB. After the assets have been cached, recognition may work offline; a first-time setup requires internet access.
- Users can recognize the current page or all pages, edit the resulting text and review low-confidence words highlighted in red.
- OCR currently exports reviewed text as UTF-8 TXT. A searchable PDF text layer and DOCX export remain separate follow-up tasks; the app must not imply that the image PDF itself has become searchable.
- OCR is designed for printed text. Handwriting OCR is not included and must not be represented as supported.
- OCR confidence is a review signal, not a guarantee of correctness.

## Privacy

Document pixels are passed to the local Tesseract worker. The app downloads the engine and language data from pinned public CDN endpoints only after explicit user action. It does not send the user's document to an OCR API.
