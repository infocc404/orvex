# ORVEX

**Offline-first PDF workspace.** ORVEX is being rebuilt from the supplied Tech N0 project as a clean, secure, lightweight desktop application. Core document work is local; cloud features are optional and will never be required to open or save a PDF.

## Current baseline (0.1.0)

- Open and render PDF files locally with PDF.js.
- Export using pdf-lib by copying original pages rather than converting every page to a bitmap.
- Add blank pages, delete pages, rotate pages, zoom, thumbnails, and search extracted page text.
- English and Arabic UI with RTL support; light and dark themes.
- Electron sandbox, context isolation, disabled Node integration, restrictive CSP, sender-checked IPC, PDF type/size checks, and atomic file writes.
- Windows NSIS/portable, macOS DMG/ZIP, and Linux AppImage/deb build targets are defined. Only Windows packaging is planned for first verification.

## Requirements

- Node.js 22 LTS or newer (Electron 45 embeds Node 24).
- npm 10 or newer.

## Development

```bash
npm install
npm run dev
```

## Tests and builds

```bash
npm test
npm run check
npm run build:win
```

The PDF.js and pdf-lib dependencies are pinned. The CI workflow installs the exact top-level versions and validates the app. A generated lockfile should be committed after the first online dependency resolution. Do not commit `node_modules`, build outputs, credentials, `.env` files, or service-role/secret keys.

## Scope and limitations

This is the first functional baseline, not a claim that all planned product features are complete. Existing page content is preserved through PDF page copying where supported by pdf-lib. Editing arbitrary text already embedded in a PDF, OCR, handwriting recognition, AI, account authentication, encrypted cloud sync, Android packaging, signing/notarization, and automatic updates are not implemented yet. Cloud features must remain optional and separate from local PDF operations.

## Security

Never put Supabase `service_role` or secret API keys in renderer code, public repository files, or client-side environment variables. Authorization must use trusted server-side data and RLS; user-editable metadata must not grant roles.
