# File Inspector

A small client-side tool that reads and displays metadata from images and PDFs — file size, MIME type, dimensions, modification date, and (for images) EXIF camera data including GPS coordinates. Everything runs in the browser; no file is ever uploaded to a server.

![Empty state](screenshots/01-empty-state.png)

## Features

- **Drag-and-drop or click-to-browse** upload, supporting multiple files at once
- **Browser File API** metadata for every file: name, size, MIME type, last-modified date
- **Image dimensions** (width, height, aspect ratio), read via an in-memory `Image` probe
- **EXIF metadata** for images, via [EXIF.js](https://github.com/exif-js/exif-js): camera make/model, lens, date taken, exposure time, aperture, ISO, focal length
- **GPS coordinates**, converted from EXIF's degree/minute/second format to decimal, with a direct link to view the location on OpenStreetMap
- Graceful fallback messaging when a file has no EXIF data (common for screenshots, or images that have been re-saved/stripped by messaging apps) or when a PDF is uploaded (PDFs don't carry EXIF, so only File API details are shown)

## Live demo

_Add your deployment link here after publishing, e.g. via GitHub Pages, Netlify, or Vercel — see "Deploying" below._

## Screenshots

| Empty state | Multiple specimens loaded |
|---|---|
| ![Empty state](screenshots/01-empty-state.png) | ![Three specimens](screenshots/02-three-specimens.png) |

| EXIF + GPS detail | No EXIF found | PDF (File API only) |
|---|---|---|
| ![EXIF detail](screenshots/03-exif-detail.png) | ![No EXIF](screenshots/04-no-exif-detail.png) | ![PDF detail](screenshots/05-pdf-detail.png) |

## Getting started

This is a static site with no build step and no dependencies to install.

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/file-inspector.git
cd file-inspector
```

### 2. Run it locally

Browsers block `file://` pages from loading local scripts via `<script src>` in some configurations, so serve the folder over HTTP rather than double-clicking `index.html`:

```bash
# Python 3
python3 -m http.server 8080

# or Node (no install needed)
npx serve .

# or VS Code
# install the "Live Server" extension, then right-click index.html → "Open with Live Server"
```

Then open `http://localhost:8080` (or whatever port your tool prints) in your browser.

### 3. Try it out

Sample files are included in `samples/` if you want something to test with immediately:

- `samples/photo-with-gps-exif.jpg` — a JPEG with camera make/model, lens, exposure settings, and GPS coordinates embedded
- `samples/plain-image-no-exif.png` — a plain PNG with no EXIF data, to see the fallback state
- `samples/sample-report.pdf` — a basic PDF, to see the PDF (File-API-only) path

Drag any of them onto the drop zone, or click it to browse.

## How it works

| Concern | API used |
|---|---|
| File name, size, MIME type, last-modified date | Browser [File API](https://developer.mozilla.org/en-US/docs/Web/API/File) (`file.name`, `file.size`, `file.type`, `file.lastModified`) |
| Image preview | `URL.createObjectURL(file)` |
| Image dimensions | Loading the object URL into an in-memory `Image` and reading `naturalWidth` / `naturalHeight` |
| Camera EXIF data + GPS | [EXIF.js](https://github.com/exif-js/exif-js), vendored locally in `lib/exif.js` |

EXIF.js is vendored in `lib/exif.js` rather than pulled from a CDN, so the app keeps working even if a CDN is unreachable or blocked. It's the unmodified v2.3.0 build from the [exif-js npm package](https://www.npmjs.com/package/exif-js).

## Project structure

```
file-inspector/
├── index.html          # markup + <template> for each result card
├── styles.css           # design system (colors, type, layout)
├── script.js            # all app logic: File API, EXIF parsing, rendering
├── lib/
│   └── exif.js           # vendored EXIF.js library
├── samples/              # test files (see "Try it out")
├── screenshots/          # demo screenshots used in this README
└── README.md
```

## Publishing this repo to GitHub

If you're starting from these files locally (rather than an existing clone), push them to a new GitHub repository:

```bash
cd file-inspector
git init
git add .
git commit -m "Initial commit: file inspector app"
git branch -M main
git remote add origin https://github.com/<your-username>/file-inspector.git
git push -u origin main
```

(Create the empty repository on GitHub first via "New repository" — don't initialize it with a README so there's nothing to conflict with the push above.)

## Deploying

Because this is a static site, any static host works. A couple of the quickest options:

**GitHub Pages**
1. Push this repo to GitHub.
2. Repo Settings → Pages → Source: deploy from the `main` branch, root folder.
3. Your app will be live at `https://<your-username>.github.io/file-inspector/`.

**Netlify / Vercel**
1. Import the GitHub repo in either dashboard.
2. Leave the build command empty and set the output/publish directory to the repo root.
3. Deploy.

## Browser support

Uses standard File API, `URL.createObjectURL`, and vanilla ES6+ JavaScript — works in all current versions of Chrome, Firefox, Safari, and Edge. No transpilation or bundler required.

## Limitations

- EXIF parsing depends on the browser fully reading the file's binary headers — extremely large files may take a moment on slower machines.
- Some platforms (Instagram, WhatsApp, and most screenshot tools) strip EXIF data before you ever download the image, which is expected — the app will report "No EXIF data found" rather than fail.
- PDF metadata is limited to what the File API exposes (size, type, modified date). Reading a PDF's internal document properties (Author, Producer, creation date embedded in the file itself) would require a PDF-parsing library such as `pdf.js`, which is out of scope for this version but a natural next step.
