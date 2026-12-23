# Truck Route Card Web App

A browser-based tool for entering truck route details, managing route legs,
previewing the card, and printing or saving it as a PDF.

## Create a card

1. Enter the journey details and select miles or kilometres.
2. Add route legs and enter grid references, distance, direction and descriptions.
3. Check the preview, select **Print / Save as PDF**, and choose A4 portrait or
   landscape in the browser's print dialog. Check long cards and page breaks.

Changing the selected distance unit does not convert existing distance values.

The app does not verify references, vehicle restrictions or route suitability.
Check these independently before travelling.

One draft is automatically saved in this browser when local storage is
available; it is not a backup and may be removed by browser settings. **Clear
card** asks for confirmation. The app sends no route details to an application
server, but a hosting provider may log visits. Offline use is not guaranteed.

## Requirements

- Node.js
- npm

## Run locally

```powershell
npm ci
npm start
```

Open `http://localhost:3000`.

## Test and build

```powershell
npm test -- --watchAll=false
npm run build
```

The production bundle is written to `build/`.

## Deployment

The repository's GitHub Actions workflow builds and publishes the app to
GitHub Pages. See the [root README](../../README.md#github-pages) for setup,
the configured URL and project-subpath considerations.
