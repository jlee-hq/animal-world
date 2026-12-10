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
- Four ambient ground animals walking the meadow, two ambient Pteranodons flying in the sky, and session-only creations that appear in place with a brief fade. All motion uses the same slower, gentler pace. Narrow screens show three ground animals.
- Coloring for six species (white by default), a freehand palette, one-step undo, per-part mask-clipped export, and release-to-world loop.
- Responsive layout intended for touch-first use; no accounts, backend, analytics, or remote art assets.

## Adding animal art

Place a transparent RGBA source PNG in `art/animals/<id>.png`, centered in the shared `1536x1024` authoring space. Describe it in `src/animalSpecs.ts`, including its name, `ground` or `sky` habitat, articulated parts, and motion data. Run `npm run bake` to derive the `768x512` working assets and picker thumbnail.

Each articulated `PartSpec` defines a region (an image-pixel polygon, or a cut line through the joint with a side and optional bounding box), pivot, motion kind, phase, and layer. The bake downsamples source art by one half before deriving layers and masks. The implicit body uses the remaining alpha. Parts on the `behind` layer draw before the body; `front` parts draw afterward. Include enough overlap at a joint for the limb or wing to rotate without opening a gap. Triceratops legs use a 24-pixel belly overlap, pivots at `y=358` in working pixels, and alternating diagonal phases. Pteranodon wings use cut lines at the shoulders, a small flap amplitude, and a static feathered root patch behind each wing to hide gaps revealed by rotation.

The bake produces a color original, fixed outlines and eye highlights, multiply shading, screen highlights, cropped part masks, and a picker thumbnail for each animal. Runtime composition uses canvas composite operations; it does not derive raster layers or create thumbnails on the picker. Editor strokes map from `600x400` to `768x512` at `1.28×`, preserving the brush's on-screen width. Light details such as horns, beaks, and claws remain paintable. Precache every generated animal file, the scene background, and sprite files in `public/service-worker.js`, and bump `CACHE_NAME` when assets change.

## Art sources

The valley background, Triceratops and Pteranodon art, and fern sprite were generated with Scenario (GPT Image 2.6). Stegosaurus, Brachiosaurus, Velociraptor, and T. rex were generated with Scenario; the Brachiosaurus extra leg was removed and its front legs separated by inpainting. The ocean background, Sea Turtle, Crab, Shark, Whale, Octopus, and Jellyfish were generated with Scenario (GPT Image 2.6 Sunburst). Source animal PNGs are kept in `art/animals/`; their runtime versions are baked to WebP. The water, clouds, bubbles, and other scene-life effects are SVG drawn in code.

## Deploy

Build the static site with `npm run build` and deploy the generated `dist/` directory to Vercel. No server-side environment variables are required. Configure the deployment to serve the app over HTTPS so browser installation and service-worker features are available.
