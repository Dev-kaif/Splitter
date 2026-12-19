# Hearth web app

The frontend uses React, TanStack Router, TanStack Query, and Vite. See the [main README](../README.md) for setup, features, architecture, and deployment.

Run `pnpm dev` from the repository root to start both packages. If the Express API is already running on port `8787`, use `pnpm --filter bill-splitter-web dev` to start only Vite. Open [http://localhost:5173](http://localhost:5173). Vite forwards `/api` to Express. The browser needs no API secrets.

- `src/routes` defines pages and route protection. Vite’s TanStack Router plugin regenerates `src/routeTree.gen.ts`.
- `src/components` holds the views, shared pieces, and shadcn/ui components in `src/components/ui`.
- `src/hooks` and `src/lib/api` cover queries, mutations, search, and payment retries.
- `src/styles.css`, `src/ledger.css`, and `src/motion.css` contain the shared styles, ledger layouts, and motion rules.

Use `pnpm --filter bill-splitter-web typecheck` or `pnpm --filter bill-splitter-web build` to check just this package. For Cloudflare Pages, the [deployment section](../README.md#deployment) explains how the optional API proxy connects the built frontend to Express.
