# StayFund web · Phase 2 complete

Browse animals ranked by need at `/` or open a listing at `/animals/:id`. The app is read-only. Sponsorship controls are disabled.

## Install and run

Use Node.js 20+ and npm. Run these commands from the repository root.

```sh
cd web
npm ci
npm run dev
```

For live listings, start the seeded [Phase 1 API](../api/README.md) in a separate terminal. Open the local URL Vite prints. The acceptance run used `http://localhost:5173` for the web app and `http://localhost:4000` for the API.

Leave `VITE_API_URL` unset or empty. No web secrets or local environment file are needed. Vite forwards `/api` requests to `http://localhost:4000` with `changeOrigin: true` and preserves the path. If the API port changes, update the proxy target in `vite.config.js`. The API sends no CORS headers, so keep browser requests on the web origin.

## Test and build

From `web/`, run `npm test` for Vitest and `npm run build` to produce `dist/`. Tests mock fetch using the committed API responses and synthetic variants. They require no running services or fixture regeneration.

The Phase 2 acceptance run passed all 34 automated tests. The grader confirmed the M-2 human review of the long-wait page.

## Render static site

Use `web` as the root directory, `npm ci && npm run build` as the build command and `dist` as the publish directory. Keep `VITE_API_URL` empty.

- **Production:** the Render static site that serves `web/dist/` carries **two rewrite rules, in this order** (A-21): **(1)** a rewrite/proxy rule mapping `/api/*` to the API service's origin, path preserved, so the deployed page and the API share an origin from the browser's perspective; **(2)** an SPA fallback — every other path rewrites to `/index.html` with a 200 (a rewrite, **not** a redirect), so a direct navigation or refresh of `/animals/:id` serves the app and the client router resolves the route. Rule (1) must take precedence over rule (2) for `/api/*` paths.

| Order | Source | Destination | Action |
| --- | --- | --- | --- |
| 1 | `/api/*` | `<API_ORIGIN>/api/*` | Rewrite |
| 2 | `/*` | `/index.html` | Rewrite (200) |

Replace `<API_ORIGIN>` with the API service’s HTTPS origin without a trailing slash. Phase 2 ran locally only. No production API origin was assigned or used in this build.
