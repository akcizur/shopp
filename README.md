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

## Front-end demo checkout

The checkout is an intentionally simulated front-end flow so the storefront can be tested end to end without a payment provider.

- The demo includes contact/address details, standard or express delivery, simulated card or cash-on-delivery selection, order review and a confirmation screen.
- Completing checkout creates a local demo order reference and clears the current bag.
- The last 10 demo orders are stored in this browser under `material-flask:demo-orders:v1`. Contact and address form values are not written to that order history.
- No card number or payment credentials are requested.
- No payment is processed, no real order is submitted, no inventory is reserved and no parcel is shipped.
- Prices, delivery fees and product claims are sample UI data and must not be used as commercial terms.

A real payment provider and server-side order validation are deliberately out of scope until the storefront demo is approved.

## GitHub Pages deployment

The site is published at [https://akcizur.github.io/shopp/](https://akcizur.github.io/shopp/).

The `.github/workflows/deploy.yml` workflow runs on every push to `main` (and can also be started manually from the Actions tab). It:

1. Installs the npm dependencies.
2. Runs the TypeScript check.
3. Builds the production site with Vite.
4. Uploads the generated `dist/` directory as a Pages artifact.
5. Deploys that artifact to GitHub Pages.

Vite uses `/shopp/` as its public base path only in the GitHub Actions build for this repository. Local development and local builds continue to use `/`.

**One-time repository setting:** open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**. After that, pushes to `main` build and deploy automatically; there is no need to commit the `dist/` folder or maintain a separate `gh-pages` branch.

## Assets

The current product photography is loaded from remote `gstatic.com` starter-app URLs. Before a commercial launch, confirm usage rights and availability, then move approved assets to a controlled image host with responsive variants.
