# ORVEX

**A lightweight, offline-first PDF workspace for Windows.** ORVEX helps you scan, organize, annotate and export documents while keeping your files on your device.

## Available features

- Open, view, search and navigate PDF documents.
- Add, delete, duplicate, rotate and reorder pages.
- Merge PDFs and extract selected page ranges.
- Add text notes, labels, typed signatures, highlights, shapes, freehand pen strokes and configurable watermarks.
- Insert PNG/JPEG images.
- Scan a document using a connected camera or import an image; rotate, crop, adjust brightness/contrast, and apply grayscale or black-and-white processing.
- Export one or all PDF pages as PNG/JPEG at 1×, 2× or 3× resolution; multi-page exports are packaged as ZIP.
- Printed Arabic and English OCR with local text correction, low-confidence word highlighting and UTF-8 TXT export. OCR engine and language data are downloaded on first use; after caching, recognition runs locally.
- Edit PDF metadata, fill supported form fields, optimize PDF output and recover recent work after a crash.
- Arabic/English interface, right-to-left layout and light/dark themes.

## Download

The Windows installer is built by GitHub Actions. Open the [latest successful Windows build](https://github.com/infocc404/orvex/actions/workflows/bootstrap.yml) and download the `ORVEX-Tauri-Windows` artifact from its run. Workflow artifacts are temporary and expire; a tagged public GitHub Release is the intended permanent distribution channel.

## Build from source

Requirements: Node.js 22+ and Rust stable.

```bash
npm install
npm run check
npm run build
npm run tauri:build
```

The verified CI target is the Windows NSIS installer. macOS and Linux bundle targets are not yet verified.

## Not implemented yet

- Automatic paper-edge detection, perspective correction, denoise and deskew.
- Handwriting recognition (OCR currently targets printed text).
- Searchable PDF text-layer export.
- Android application / APK.
- Editing arbitrary text already embedded in PDF pages.
- PDF password encryption and permissions.
- Full undo/redo history and advanced batch processing.
- Cloud sync, accounts and automatic in-app installation of updates.

## Privacy and security

- PDF editing and export are performed locally.
- OCR uses a local Tesseract engine after its runtime and language data are downloaded on demand; document images are not uploaded by ORVEX.
- The desktop shell is Tauri 2; privileged file operations are exposed through Rust commands.
- Recovery files are stored in the app's private local data folder and are not encrypted by ORVEX.
- Never commit credentials, `.env` files, Supabase service-role keys, or build outputs.
