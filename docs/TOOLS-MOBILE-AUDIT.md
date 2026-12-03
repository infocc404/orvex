# ORVEX tools and mobile readiness audit

Audit baseline: `main` at `c4b97ed06ddb359ac6d896a4c9bfd55999e55f93` (2026-12-03).

## Verified findings

### Existing PDF foundation
- PDF.js is used for rendering, thumbnails and text search.
- pdf-lib is used for page operations, annotations, metadata, forms and export.
- Automated tests cover PDF merge/extract/reorder/rotate, annotations, metadata, forms and image-page replacement.
- The current UI wiring test checks that visible buttons have click handlers; it does not exercise those handlers in a real browser or native webview.

### Defects and usability gaps
- `rectangleButton` and `lineButton` have click handlers but were omitted from the `controls` array. Since they start disabled in the HTML, they remain unavailable after opening a document. This branch fixes that omission and adds a regression test.
- The home-screen scan card currently opens a PDF and displays a hint. It does not access a camera or scan a paper document.
- Scan enhancement currently provides brightness/contrast adjustment only. It rasterizes the selected page, so selectable/searchable text on that page is lost.
- PDF form filling currently asks the user to enter a JSON object through a prompt instead of presenting appropriate form controls.
- Text, mark, extract, metadata and some other actions use browser prompts; these need accessible in-app dialogs and localized validation.
- The current tests do not provide end-to-end GUI coverage for tool interactions, camera access, large files, malformed PDFs, or mobile layouts.

## Requested features — implementation gates

### 1. Phone document scanner
- Camera permission flow and live camera preview on supported Android devices.
- Capture, retake and multi-page scan queue.
- Document-edge detection with manual corner adjustment.
- Perspective correction, rotation, crop, grayscale and black/white enhancement.
- Export scans as multi-page PDF or image files.
- Handle permission denial, camera unavailable, low storage and device rotation.

### 2. Image editor
- Import from camera or gallery.
- Crop, rotate, flip, resize and perspective correction.
- Brightness, contrast, grayscale and black/white filters with before/after preview.
- Preserve original until the user confirms export.

### 3. Printed OCR and handwriting recognition
- Separate printed Arabic/English OCR from handwriting recognition.
- Optional, user-selected offline language/model packs; never bundle multi-gigabyte models in the base installer.
- Confidence-aware review: uncertain words shown in red with editable placeholders.
- Human correction before exporting TXT or searchable PDF.
- Do not claim handwriting recognition support until Arabic and English handwriting samples pass end-to-end accuracy and performance tests.

### 4. Mobile app
- Build as a Tauri v2 Android client, not Electron and not a wrapped desktop installer.
- Add mobile-specific navigation, touch targets, file picker, camera permissions and lifecycle handling.
- Test on real Android devices at different screen sizes.
- Keep shared PDF operations where possible, while implementing mobile-native file and camera integration.

## Recommended sequence
1. Fix verified existing defects and add end-to-end UI tests.
2. Replace prompt-based workflows with accessible localized dialogs.
3. Implement scanner and image editing as a reusable mobile-first workflow.
4. Integrate optional printed OCR, then evaluate handwriting models separately.
5. Build and test Android package; only then publish a phone release.

## Scope and safety
- Do not add model weights, secrets, or private user documents to Git.
- Keep local processing as the default.
- Clearly warn when an operation rasterizes a page and removes searchable text.
- Do not advertise a feature until its tests pass.
