# ORVEX

**Offline-first PDF workspace for Windows, macOS and Linux.** ORVEX keeps document work on the device. Opening, viewing, page organization, annotation and export do not require an account or an internet connection.

## Implemented local tools

- Open and render local PDF files with PDF.js.
- Page thumbnails, page navigation, text search, zoom and fit-to-width.
- Add blank pages, delete, duplicate, rotate and reorder pages.
- Merge multiple PDF files and extract selected page ranges into a new PDF.
- Add text notes, grade/mark labels, typed signatures, highlights, rectangles, ellipses, lines, freehand pen strokes and watermarks.
- Insert PNG/JPEG images into pages.
- Capture a document from a connected camera or import an image, then rotate, crop, adjust brightness/contrast, and apply grayscale or black-and-white processing before adding it as a PDF page.
- Edit PDF title and author metadata.
- Inspect and fill supported interactive PDF form fields.
- Optimize the PDF object structure when exporting.\n- Export the current PDF page or all pages as PNG/JPEG images at 1×, 2× or 3× scale; multi-page exports are packaged locally into a ZIP archive.\n- Printed Arabic and English OCR using Tesseract.js on demand. Recognition runs locally after the OCR engine/language data are downloaded, flags low-confidence words for review, allows text correction and exports UTF-8 TXT.
- Enhance scanned pages with local brightness/contrast controls; the selected page is explicitly rasterized and the app warns that text selection/search will be lost.
- Local crash recovery: ORVEX saves a recovery copy in the app's private user-data folder after edits and offers to restore it on next launch.
- Arabic/English interface, RTL layout and light/dark themes.

Text annotations are rendered locally to an image when exporting so Arabic glyphs can be included without a network font service. Original page content remains vector/text wherever pdf-lib can copy it; only the new text annotations and inserted images are raster images.

## Build and verify

Requirements: Node.js 22+ and npm 10+.

Commands: `npm ci`, `npm run dev`, `npm run check`, `npm run build:win`.

Windows CI produces an NSIS installer and a portable executable as workflow artifacts. The project also defines macOS DMG/ZIP and Linux AppImage/DEB targets, but those targets have not yet been verified on their respective operating systems.

## Not implemented yet

- Handwriting recognition (separate optional model/runtime; not implemented in this stage).
- Automatic paper-edge detection, draggable corner correction, perspective correction, denoise and deskew.
- Searchable PDF text-layer export with a correctly embedded Arabic font; OCR currently exports reviewed TXT only.\n- Handwriting OCR. Printed OCR does not claim to recognize handwriting.
- A dedicated Android application; the Electron desktop app is not an Android APK.
- Editing arbitrary text already embedded in a PDF page. This requires reconstruction of the page content and is not equivalent to adding a text annotation.
- Password encryption/decryption and permissions. pdf-lib does not provide PDF encryption; do not rely on metadata or UI locks as document security.
- Full undo/redo history and advanced batch processing.
- Supabase account sign-in, encrypted opt-in cloud backup/sync, and multi-device restore.
- Android app, signing/notarization, and automatic updates.

AI is deliberately not part of the current offline core and remains the final optional phase. The app must stay useful when completely disconnected.

## Security

- Electron renderer runs with Node integration disabled, context isolation and sandbox enabled.
- Renderer Content Security Policy allows only the pinned public OCR asset hosts after the user explicitly starts OCR; the PDF content is processed locally and is not uploaded.
- IPC calls validate the sender and validate PDF type and size.
- Recovery files are local, private to the OS user account, and are not encrypted by ORVEX.
- Never commit Supabase service-role or secret keys, credentials, `.env` files, `node_modules`, or build outputs.
