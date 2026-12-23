# ORVEX delivery roadmap

## Phase 1 — offline PDF foundation

- [x] Local PDF open/render/export with original page copying.
- [x] Page thumbnails, search, zoom and fit.
- [x] Add/delete/duplicate/rotate/reorder pages.
- [x] Merge PDFs and extract selected pages.
- [x] Text, mark, typed-signature, highlight, shape and watermark annotations.
- [x] PNG/JPEG insertion and PDF metadata editing.
- [x] Interactive form-field inventory and supported field filling.
- [x] Local crash recovery and restore prompt.
- [x] Arabic/English interface, RTL and themes.
- [x] Secure Electron IPC and restrictive renderer policy.
- [x] Automated PDF-operation tests and Windows CI packaging.
- [ ] Manual GUI regression on real scanned, encrypted, large and form-heavy PDFs.
- [ ] Undo/redo, keyboard-accessible page reorder and autosave recovery UX polish.

## Phase 2 — offline document tools

- [x] OCR workspace and PDF import flow.
- [ ] OCR import of standalone image files.
- [ ] Printed Arabic/English OCR with optional local language packs.
- [ ] Optional Arabic/English handwriting model manager (separate download; never part of the base installer).
- [x] Confidence-aware red boxes and click-to-correct low-confidence word review; searchable PDF text overlay remains planned.
- [ ] Searchable PDF export with the original page image preserved.
- [ ] End-to-end OCR validation on real Arabic/English printed and handwritten samples.
- [x] Documented OCR engine separation, privacy, licensing and packaging strategy in `docs/OCR-ARCHITECTURE.md`.
- [x] Brightness/contrast enhancement for selected scanned pages with an explicit rasterization warning.
- [ ] Advanced scan cleanup (denoise, deskew and perspective correction).
- [x] Split a PDF into one file per page and export the files as a ZIP archive.
- [x] Batch-optimize up to 100 PDFs locally and export the results as a ZIP archive.
- [x] Export selectable PDF text to a safe HTML document.
- [x] Add sequential page numbers and crop page viewports by margins.
- [ ] Batch conversion beyond PDF optimization and batch image export.
- [ ] Password protection/decryption using a maintained native PDF engine.
- [ ] More form controls, digital signatures and accessibility checks.
- [ ] Robust compression with image downsampling controls.

## Phase 3 — optional cloud

- [ ] Supabase Auth with email confirmation and password reset.
- [ ] RLS-protected profiles and preferences; no client-controlled role grants.
- [ ] Client-side encrypted, opt-in backup/sync; local files remain usable without an account.
- [ ] Storage lifecycle, deletion, export, recovery and quota controls.
- [ ] Cross-device conflict resolution and encrypted key recovery design.

## Phase 4 — distribution and optional intelligence

- [ ] Windows signed installer and portable build; verify SmartScreen/signing options.
- [ ] macOS signing/notarization and Linux packages.
- [ ] Android as a separate mobile client, not an Electron APK.
- [ ] Release automation, update integrity and accessibility.
- [ ] Optional AI assistance only after offline tools and privacy/security review are complete.
