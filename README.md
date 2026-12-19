# Folio

[Open the gallery](https://folio-photo-selection-kp.kai9987kai.chatgpt.site/)

Folio is a browser-based photo library for choosing images, comparing details and exporting a shortlist. It opens with **Photo 12** and **Photo 11** selected. Choose **Compare** and drag the **Slider** to see where the framing changes.

## Run locally

From the repository root, serve the files with any static web server. With Python 3 installed, run

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000/). The app uses plain HTML, CSS and JavaScript. All photos and fonts are included. Serving the files over HTTP gives the browser a consistent origin for image analysis and storage.

## Make a single offline file

With Node.js 18 or later, run

```sh
node scripts/build-offline.cjs
```

Open the generated `Folio-Mockup.html` directly in a browser. The script bundles the app, 19 images, fonts and font licences. It uses only built-in Node modules and checks the combined JavaScript and asset references. The generated file is excluded from Git.

## Review a selection

- **Browse** the full library or switch to Portfolio, Reference board or Field journal. Search descriptions and filter by source, favourites or selection.
- **Compare** two or more photos side by side or one at a time. Pan and zoom together, or choose exactly two for the draggable slider.
- **Find similar** in a photo preview ranks images by colour and spatial layout. It compares a 48 × 48 pixel sample in OKLab using a 4 × 4 grid, the overall colour and a five-colour palette. Similar subjects can rank differently under different lighting.
- **Contact sheet** downloads a PNG with 1–40 selected photos, their labels and swatches in selection order.

## Personal photos

Use **Add photos** or drop images into the gallery. Folio accepts JPEG, PNG, WebP, AVIF and GIF files up to 40 MiB each, subject to browser decoding support. It stores imports in IndexedDB and favourites in local storage. Neither is included in the offline build or uploaded to a server. If storage is blocked or full, imports may last only until the tab closes. Keep the originals separately.

## Source and credits

| Path | Purpose |
| --- | --- |
| [index.html](index.html) and [style.css](style.css) | Responsive layout and controls |
| [folio.js](folio.js) | Gallery, search, selection, comparison and browser storage |
| [colour-tools.js](colour-tools.js) | Palette extraction and similarity scoring |
| [sheet.js](sheet.js) | Canvas-based PNG export |
| [stock.js](stock.js) | Stock catalogue, dimensions, descriptions and source links |
| [scripts/build-offline.cjs](scripts/build-offline.cjs) | Standalone HTML builder |

[Photos 11–17](photos/) are the seven images supplied for Folio. Photos 18–29 are CC0 stock images from Rawpixel, distributed with the WordPress [Twenty Twenty-Four](https://github.com/WordPress/wordpress-develop/blob/trunk/src/wp-content/themes/twentytwentyfour/readme.txt) and [Twenty Twenty-Five](https://github.com/WordPress/wordpress-develop/blob/trunk/src/wp-content/themes/twentytwentyfive/readme.txt) themes. Each stock preview links to its source.

[DM Sans](fonts/dm-sans-LICENSE.txt) and [Fraunces](fonts/fraunces-LICENSE.txt) are distributed under the SIL Open Font License 1.1.
