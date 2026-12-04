# PDFora ideas adapted for ORVEX

This document records the migration of useful PDFora concepts into ORVEX's existing offline-first Electron architecture.

## Architecture decision

- ORVEX remains Electron + vanilla HTML/CSS/JavaScript.
- PDFora's React/Vite frontend is not copied because ORVEX does not use React.
- PDFora's Express/MongoDB authentication backend is not copied. It would add a separate server, database, account system and network dependency to a local-first desktop application.
- PDFora's 30-tool catalog, plus ORVEX's existing open/read action, is adapted into `src/renderer/js/tool-catalog.js`, with explicit availability states and links to existing ORVEX actions.
- No tool is labelled available unless ORVEX has an actual action for it.

## Reused or adapted ideas

| PDFora concept | ORVEX implementation | Status |
|---|---|---|
| Open and read PDF | Existing PDF.js viewer, search and navigation | Available |
| Merge PDF | Existing local pdf-lib merge action | Available |
| Split / extract | Existing selected-page extraction; multiple-output splitting remains future work | Limited |
| Rotate | Existing page rotation | Available |
| Compress | Renamed accurately as structural optimization; true image compression remains future work | Limited |
| Image to PDF | Existing camera/image scanner adds pages to a PDF | Available |
| Edit PDF | Existing annotations, image insertion and drawing; existing text replacement is not supported | Limited |
| Watermark | Existing customizable watermark | Available |
| Reorder pages | Existing page movement controls | Available |
| Signature | Existing typed signature only | Limited |
| Find & Replace | Search only; replacing existing PDF text is not supported | Limited |
| PDF forms | Existing discovery and supported interactive field filling | Limited |
| PDF to images | PDF.js local rendering to PNG/JPEG; multi-page output is a ZIP archive | Available |\n| Printed Arabic/English OCR | Tesseract.js on-demand runtime, local recognition, low-confidence review list and editable TXT export | Limited; searchable PDF and handwriting remain future work |\n| Office conversion, page numbering, web capture, page crop, password security, print, cloud, secure sharing, page resizing and batch processing | Catalog entries only; no fake actions are exposed | Planned |

## What was intentionally excluded

- PDFora's React components and React Router.
- The Express/Mongoose backend, MongoDB user model and JWT login flow.
- Axios calls to a localhost API.
- PDFora's localStorage-only login state, which is not a secure authentication implementation.
- PDFora's claim that all 30 cards are working. In the supplied source, the tool cards are presentation-only and there is no PDF processing engine for those actions.

## Privacy and packaging

ORVEX remains usable offline. The PDFora backend and its MongoDB configuration are not required. The catalog itself adds no runtime dependencies and does not upload document contents.

## Next implementation stages

1. Complete the Windows GUI regression pass for the existing editor and scanner.
2. Implement real PDF-to-image export and image downsampling with size/quality controls.
3. Add OCR as an optional local engine with Arabic/English language packs, confidence scores and review of uncertain words.
4. Implement password encryption/decryption only with a maintained engine that supports the required PDF security standard.
5. Add batch operations after individual operations have stable tests.
