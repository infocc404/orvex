# ORVEX delivery roadmap

## Phase 1 — verified local PDF core
- [x] Replace the broken split document state with one page-order model.
- [x] Local PDF open/render/export baseline.
- [x] Page add/delete/rotate, zoom, thumbnails, and text search.
- [x] Arabic/English shell and light/dark themes.
- [x] Secure IPC and restrictive renderer policy.
- [ ] Verify package install, automated tests, and Windows installer/portable build on CI.
- [ ] Add undo/redo, drag reorder, autosave/recovery, and annotation editor.

## Phase 2 — document tools
- [ ] Text and image overlays, drawing, highlights, stamps, signatures.
- [ ] Merge, split, extract, reorder, rotate, compress, protect, and convert tools.
- [ ] Form fields and metadata workflows.
- [ ] Offline OCR engine and batch processing.

## Phase 3 — optional cloud
- [ ] Supabase Auth with email confirmation and password reset.
- [ ] RLS-protected profiles and preferences; no client-controlled role grants.
- [ ] Encrypted, opt-in backup/sync; local files remain usable without an account.
- [ ] Storage lifecycle, deletion, export, and recovery controls.

## Phase 4 — distribution
- [ ] Windows signed installer and portable build.
- [ ] macOS signing/notarization and Linux packages.
- [ ] Android as a separate mobile client, not an Electron APK.
- [ ] Release automation, update integrity, accessibility, and full regression suite.
