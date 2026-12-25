# Material Flask

A responsive product landing page and front-end configurator for the Material Flask concept.

## Stack

- React 19 and TypeScript
- Vite 8
- GSAP / ScrollTrigger
- Lenis smooth scrolling
- WebGL2 hero background with a 2D canvas product illustration

## Requirements

- Node.js 22 or newer
- npm 10 or newer

## Local development

```bash
npm install
npm run dev
```

Vite starts the development server on [http://localhost:3000](http://localhost:3000).

## Checks and production build

```bash
npm run typecheck
npm run build
npm run preview
```

The production output is written to `dist/`.

## Current behaviour

- Finish and capacity selections update the product preview and sample price.
- The bag supports multiple variants, quantity changes and removal.
- Bag contents and the light/dark theme are persisted in the current browser using a versioned `localStorage` record.
- Showcase stages and the thermal comparison are keyboard operable.
- Canvas rendering pauses while its element is outside the viewport or the document is hidden. Reduced-motion preferences are respected.

## Commerce status

This repository is currently a front-end demonstration, not a live store.

- The displayed prices and product claims are sample content and must be confirmed before sale.
- The bag is browser-local; it is not an order record and is not synchronized between devices.
- Checkout is deliberately disabled. No payment, tax, shipping, inventory reservation or order creation is performed.
- Do not enable payments until a trusted backend or hosted commerce provider validates product IDs and prices server-side.

## Assets and deployment

The current product photography is loaded from remote `gstatic.com` starter-app URLs. Before a commercial launch, confirm usage rights and availability, then move approved assets to a controlled image host with responsive variants.

Run `npm run build` and deploy the contents of `dist/` to a static host. For a project site served from a subpath, set Vite's `base` option to that exact deployment path before building. The current configuration assumes the site is served from the domain root.
