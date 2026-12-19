# Hearth — Shared Bill Splitter

A TypeScript pnpm workspace with an Express 5 API on Node.js, MongoDB with Mongoose, and a React/Vite frontend. API routes remain under `/api`; the Vite proxy forwards them to port 8787. Authentication uses Better Auth with its MongoDB adapter.

## Setup

Use Node.js 22.13+ and pnpm. MongoDB must be a replica set (MongoDB Atlas also works), because bill creation and payments use transactions.

For a local MongoDB instance:

```bash
docker run -d --name hearth-mongo -p 127.0.0.1:27017:27017 mongo:8 --replSet rs0 --bind_ip_all
docker exec hearth-mongo mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
```

Wait until `docker exec hearth-mongo mongosh --eval 'db.hello().isWritablePrimary'` returns true, then:

```bash
cp api/.env.example api/.env
# Set BETTER_AUTH_SECRET to a random secret of at least 32 characters.
pnpm install
pnpm dev
```

Open http://localhost:5173. Vite uses this fixed port so it matches the configured auth origin; if the port is occupied, stop the other dev server before restarting. The API listens on http://localhost:8787 and `/api/health` returns `{ "status": "ok" }`. Sign up in the web app before creating homes. Environment settings are documented in `api/.env.example`. For production, set the public API URL, frontend origin, database connection and secret explicitly. Serve the web app and proxy `/api` to the Node server on the same origin.

## Commands

```bash
pnpm test         # API tests against an isolated MongoDB replica set
pnpm format       # Format source files with Prettier
pnpm check        # Check Prettier formatting and run Biome lint
pnpm check:fix    # Format with Prettier and apply Biome lint fixes
pnpm typecheck    # API and frontend TypeScript
pnpm build        # Compile API and build frontend
pnpm --filter bill-splitter-api start # Run the compiled Node API
```

Tests download a MongoDB binary on first use through `mongodb-memory-server`; they require network access for that initial download. Tests set the database environment before loading the shared connection and sign in through Better Auth. They use real sessions without an authentication bypass.

## Structure

- `api/src/server.ts`: Node startup, database connection and shutdown.
- `api/src/index.ts`: Express app, route mounting and JSON error handling.
- `api/src/routes/`: Auth, homes, members, bills, payments and balances.
- `api/src/middleware/`: Session authorization.
- `api/src/utils/`: Authentication configuration, validation and response helpers.
- `api/src/db.ts`: Shared Mongoose connection and native MongoDB client for Better Auth.
- `api/src/models/`: Explicit Mongoose schemas and models for homes, embedded members, bills, embedded shares and payment keys.
- `api/src/types.ts`: TypeScript document types. Routes import models directly and export plain Express routers.
- `api/test/`: Endpoint tests and isolated MongoDB/Node test setup.
- `web/`: React application; its existing API contract is preserved.

## API

All application routes require a session. A home belongs to its authenticated creator; inaccessible homes and shares return 404.

| Method    | Path                                     | Behavior                             |
| --------- | ---------------------------------------- | ------------------------------------ |
| GET       | `/api/health`                            | Public health check                  |
| GET, POST | `/api/auth/*`                            | Better Auth                          |
| GET, POST | `/api/homes`                             | List or create homes                 |
| GET       | `/api/homes/:homeId`                     | Home details and ordered members     |
| POST      | `/api/homes/:homeId/members`             | Add a member                         |
| GET, POST | `/api/homes/:homeId/bills`               | List or create bills and shares      |
| POST      | `/api/bills/:billId/shares/:shareId/pay` | Pay with an `Idempotency-Key` header |
| GET       | `/api/homes/:homeId/balances`            | Ordered outstanding balances         |

All amounts use INR. Enter rupees in the app; the API stores positive safe integer paise (₹1 = 100 paise). Bill totals use `totalPaise`, shares use `amountPaise`, and balances use `outstandingPaise`. Remainder paise go to members in insertion order. A payment retry with the same key returns the original timestamp; another key for a paid share returns 409. Reusing a key for another share also returns 409. Errors return JSON with an `error` string.

## Decisions

1. Members are embedded in homes so a transaction can validate and save each member addition in insertion order. Shares are embedded in each bill so a complete split is inserted as one document. MongoDB's 16 MiB document limit bounds the size of each home and bill.
2. Bill creation writes the home within a transaction, serializing it with concurrent member additions. Payments update the bill and reserve a globally unique payment key in one transaction. MongoDB retries write conflicts; its unique `_id` index prevents key reuse across shares.
3. Express routes retain the original folder layout and frontend response shapes. Better Auth mounts before the JSON body parser, and authorization checks preserve owner isolation.

This migration replaces the D1 schema and Workers runtime. Existing D1 data is not automatically imported; use a fresh MongoDB database or a separately planned data migration.

## Mongoose schemas

Application writes use Mongoose models with required fields, defaults, length limits and safe integer paise validation. Embedded schemas preserve the existing member/share IDs. Home validation rejects duplicate member IDs or positions; bill validation requires unique shares and members, and a split that adds up to the bill total. A paid share must have a payment key. Indexes are declared on the home and bill schemas; payment keys retain MongoDB’s unique `_id` index.

The models use the existing collection names and string IDs, so existing INR data does not need another migration. Better Auth manages its own collections through its MongoDB adapter using the same connection pool. Mongoose validation applies to model writes; direct database writes bypass it.
