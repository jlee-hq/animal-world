# Little Wild — Animal Worlds

A mobile-first coloring-to-world prototype built with React, TypeScript, and Vite. Dinosaur Valley lets you choose a Triceratops, Stegosaurus, Brachiosaurus, Velociraptor, T. rex, or Pteranodon, draw freely, undo the last stroke, then release your creation into a gently animated prehistoric scene. Creations live in memory only and reset when the page reloads.

## Run locally

```sh
npm install
npm run dev
```

Use the Vite URL on a phone or tablet connected to the same network to try touch drawing. Pointer Events support both touch and mouse input.

## Verify a production build

```sh
npm run lint
npm run build
npm run preview
```

The production build includes a web app manifest and a service worker. The service worker is registered in production only and caches the app shell and same-origin assets for later offline visits. Test install and offline behavior over HTTPS on the target mobile browsers; local development does not register the service worker.

## Current prototype scope

- Dinosaur Valley background with animated waterfall, mist and pond ripples, drifting clouds, butterflies, and swaying foreground ferns.
- Four ambient ground animals walking the meadow, two ambient Pteranodons flying in the sky, and session-only released creations that walk or fly in from the screen edge. Narrow screens show three ground animals.
- Coloring for six species (white by default), a freehand palette, one-step undo, per-part mask-clipped export, and release-to-world loop.
- Responsive layout intended for touch-first use; no accounts, backend, analytics, or remote art assets.

## Adding animal art

Add a transparent RGBA PNG centered in the shared `1536x1024` animal space; the editor maps strokes from `600x400` by a factor of `2.56`. Describe it with a `RasterAnimal` in `src/animals.ts`, including its name, source, and `ground` or `sky` habitat.

Each articulated `PartSpec` defines a region (an image-pixel polygon, or a cut line through the joint with a side and optional bounding box), pivot, motion kind, phase, and layer. The implicit body uses the remaining alpha. Parts on the `behind` layer draw before the body; `front` parts draw afterward. Include enough overlap at a joint for the limb or wing to rotate without opening a gap. Triceratops legs use a 24-pixel belly overlap, pivots at `y=716`, and alternating diagonal phases. Pteranodon wings use cut lines at the shoulders, a small flap amplitude, and a static feathered root patch behind each wing to hide gaps revealed by rotation.

At load time the raster pipeline derives alpha, part masks, fixed dark outlines and eye highlights, and multiply shading with optional screen highlights from source luminance. Light details such as horns, beaks, and claws are paintable and shaded like the body. Child paint is clipped to animal alpha and fixed details are composited last. Precache every animal PNG, the scene background, and sprite files in `public/service-worker.js`, and bump `CACHE_NAME` when assets change.

## Art sources

The valley background, animal images, and fern sprite were generated with Scenario (GPT Image 2.6) and post-processed locally (Triceratops extra leg removed by inpainting; Brachiosaurus extra leg removed and front legs separated by inpainting; images resized and converted to WebP where noted). The water, clouds, and butterflies are SVG drawn in code.

## Deploy

Build the static site with `npm run build` and deploy the generated `dist/` directory to Vercel. No server-side environment variables are required. Configure the deployment to serve the app over HTTPS so browser installation and service-worker features are available.
