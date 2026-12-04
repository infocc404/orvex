# ORVEX OCR architecture and packaging decision

## Implemented first stage: printed text

- Printed Arabic (`ara`) and English (`eng`) recognition is available through Tesseract.js 7 (Apache-2.0).
- The runtime, WebAssembly core and selected language data are fetched only after the user opens OCR and starts recognition. The PDF itself is rendered and recognized locally in a browser worker; document bytes are not sent to the model host.
- Tesseract.js stores language data in IndexedDB. Once required files are cached, later recognition may work offline. The first setup requires internet access.
- The user can recognize the current page or up to 100 pages in one batch, edit the extracted text, see low-confidence words in a red review list and save corrected UTF-8 TXT.
- This first stage does not yet create a searchable PDF text layer or DOCX file. The source PDF is not modified by OCR.
- Confidence is a review signal, not proof of correctness. The user should review the result.

## Handwriting

Handwriting recognition remains separate and is not supported by this first-stage OCR. A candidate Arabic/English handwriting model is `sherif1313/Arabic-English-handwritten-OCR-v3` (Apache-2.0, repository approximately 7.55 GB). It is based on Qwen2.5-VL-3B and requires a compatible local inference runtime. Hardware requirements and practical accuracy must be tested before ORVEX advertises it as supported.

Nuqta OCR's 560 MB 4-bit model is an Arabic printed-document OCR model, not handwriting OCR. Its companion vision projector is an additional 205 MB. It may be evaluated separately for printed Arabic.

## Packaging and privacy

- Keep handwriting model weights out of Git history, Git LFS and the standard installer.
- Printed OCR runtime and language packs are fetched on demand; no OCR model is bundled in the standard installer.
- Keep document images local. Only public OCR engine/model assets are downloaded.
- Keep the base PDF editor usable if no OCR runtime is available or the device is offline.
- Do not claim handwriting support until end-to-end Windows tests cover Arabic and English handwriting samples, mixed text, low-quality scans and uncertain-word marking.

## Remaining implementation gates

1. Verify PDF-to-image exports and ZIP archives on Windows.
2. Add a searchable PDF text layer with a correctly embedded Arabic font.
3. Add OCR text correction and confidence overlays directly on the scanned page.
4. Evaluate the optional handwriting runtime/model and hardware requirements.
5. Test Arabic and English printed documents end-to-end on Windows, including offline operation after model caching.
