# ORVEX scanner and image editor

## Available in this branch
- Live camera capture through the Chromium media API when a camera is available and permission is granted.
- Import an image from disk or gallery.
- Rotate by 90 degrees.
- Brightness and contrast adjustments.
- Grayscale and black-and-white threshold modes.
- Manual crop rectangle using source-image pixel coordinates.
- Add the processed image as a page in the current PDF, or start a new scanned PDF when no document is open.
- Export uses the original image resolution; the on-screen preview is scaled separately.

## Current limitations
- Automatic paper-edge detection and perspective correction are not implemented.
- Crop is numeric/manual rather than draggable corner handles.
- The camera workflow has not yet been verified on a physical webcam in this environment.
- OCR is not included in this scanner module. Printed OCR and handwriting recognition require separately tested optional model packs.
- The Electron desktop app remains the supported desktop runtime. A dedicated Android package is a separate deliverable and must not be labelled as an Electron APK.

## Camera permissions
The Electron main process grants the `media` permission only to the trusted local ORVEX renderer. The scanner requests video only and never requests microphone access. If permission is denied, the user can still import an image file.

## Image handling
The source image is retained in memory until the user adds it to the PDF. The scanner does not upload the source image. The preview is downscaled for responsiveness; the exported scan is processed at source resolution.
