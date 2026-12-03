# ORVEX OCR architecture and packaging decision

## Product behavior

ORVEX OCR is a local-first workflow: import an image or scanned PDF, improve the scan, recognize text, review uncertain spans, correct them, then export editable text or a searchable PDF. The original image/page remains available beside the recognized text.

Uncertain text must never be silently guessed. The review layer will render each uncertain span as a red, editable placeholder such as **[غير واضحة — أدخل الكلمة]**. Export is allowed only after the user either corrects or explicitly accepts each unresolved span.

## Separate engines

### Printed text

Use a compact Arabic/English OCR engine and language data for ordinary printed documents. This is the default OCR path. Language data is installed separately from the base ORVEX installer and cached locally.

### Handwriting

Handwriting recognition is a separate optional engine because its model and runtime are substantially larger. It must not be bundled into the normal Windows installer, and must never be downloaded automatically without the user's choice.

A candidate Arabic/English handwriting model is `sherif1313/Arabic-English-handwritten-OCR-v3` (Apache-2.0, model repository approximately 7.55 GB). It is based on Qwen2.5-VL-3B and requires a compatible local inference runtime. Hardware requirements and practical accuracy must be tested before ORVEX advertises it as supported.

Important: Nuqta OCR's 560 MB 4-bit model is an Arabic **printed-document** OCR model, not a handwriting-recognition model. Do not label it as handwriting OCR. Its companion vision projector is an additional 205 MB. It may be evaluated separately for printed Arabic.

## Packaging and privacy

- Keep OCR model weights out of Git history, Git LFS, and the standard ORVEX installer.
- Host optional model downloads as versioned external assets with verified SHA-256 checksums and license notices.
- Download only after explicit user action; show exact size, disk-space estimate, and hardware compatibility first.
- Store model files in the user's application data directory, not inside the application install directory.
- Verify the model checksum before enabling it.
- Process source images locally; never upload user documents to model hosts or cloud OCR services.
- Keep the base PDF editor usable if no OCR model is installed or the device is offline.
- Do not claim handwriting support until end-to-end Windows tests cover Arabic and English samples, mixed text, low-quality scans, and uncertain-word marking.

## Review and export

The OCR result should preserve paragraphs and reading order where possible. Recognition confidence is not proof of correctness; uncertain spans and low-confidence lines must be shown for human review. The corrected text can be exported as TXT/DOCX and as a searchable PDF with a selectable text layer while preserving the original page image.

## Implementation gates

1. Add the OCR workspace and image/PDF input flow.
2. Integrate printed-text OCR and validate Arabic/English language packs.
3. Add the optional handwriting runtime and model manager.
4. Add confidence-aware red placeholders and inline correction.
5. Add searchable-PDF export and regression tests.
6. Publish a new Windows build only after all gates pass.
