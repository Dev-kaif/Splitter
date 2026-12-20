# Hearth API

The API creates household ledgers, splits bills into shares, and records payments and reversals. It runs on Express and Node.js. Mongoose stores the ledger in MongoDB, and Better Auth handles email and password sessions through its MongoDB adapter.

## Run the API

Follow the [local setup guide](../README.md#run-locally) to install the workspace and start a MongoDB replica set. Copy [`.env.example`](.env.example) to `api/.env` if you haven’t already, and set `BETTER_AUTH_SECRET` to a random value of at least 32 characters. A standalone MongoDB instance cannot run the ledger transactions.

From the repository root, start just the backend and check that it is listening.

```bash
pnpm --filter bill-splitter-api dev
```

In another terminal:

```bash
curl --fail http://localhost:8787/api/health
# {"status":"ok"}
```

The dev script watches `api/src` and reads `api/.env`. For a compiled run, use `pnpm --filter bill-splitter-api build` followed by `pnpm --filter bill-splitter-api start`. The [environment table](../README.md#run-locally) explains the database, port and auth settings.

## Request contracts

All ledger routes are under `/api` and require a Better Auth session. Use the app to sign in, or obtain a session through `POST /api/auth/sign-in/email` and send its cookie with subsequent requests. The app’s browser origin must match `FRONTEND_URL`. Use `Content-Type: application/json` for JSON writes. Express limits ledger request bodies to 100 KB.

| Method and path                               | Body or result                                                                  |
| --------------------------------------------- | ------------------------------------------------------------------------------- |
| `GET /api/health`                             | Public service health                                                           |
| `GET, POST /api/auth/*`                       | Better Auth endpoints                                                           |
| `GET /api/homes`                              | Owned, active households                                                        |
| `POST /api/homes`                             | `{ name }`                                                                      |
| `GET /api/homes/:homeId`                      | Household and its ordered members                                               |
| `POST /api/homes/:homeId/members`             | `{ name }`                                                                      |
| `PATCH /api/homes/:homeId/members/:memberId`  | `{ name }` to rename or `{ archive: true }` to archive                          |
| `GET /api/homes/:homeId/bills`                | Bills with embedded shares, newest first                                        |
| `POST /api/homes/:homeId/bills`               | `{ title, totalPaise, memberIds? }`. Omit `memberIds` to use all active members |
| `GET /api/homes/:homeId/balances`             | `{ balances: [{ memberId, name, outstandingPaise }] }` in member order          |
| `POST /api/bills/:billId/shares/:shareId/pay` | Pay one share and return its updated record, including `billId`                 |
| `POST /api/shares/pay`                        | Array of `{ billId, shareId }` targets                                          |
| `POST /api/shares/undo`                       | `{ eventId }`                                                                   |
| `POST /api/shares/undo-batch`                 | `{ eventIds }`                                                                  |

For example, send the following request with a valid session cookie and a real household ID. A total of `10001` paise is ₹100.01. If there are two active members, their shares will be `5001` and `5000` paise in insertion order.

```http
POST /api/homes/<household-id>/bills
Content-Type: application/json
Idempotency-Key: example-electricity-01

{"title":"Electricity","totalPaise":10001}
```

Bill creation returns `201` and the bill with its shares. Batch pay and single Undo return `{ eventId, changes }`. Batch Undo returns `{ changes }`. Each change includes `billId`, `shareId`, `paidAt`, `paymentEventId` and `changed`.

Ledger errors use `{ error: string }`. An absent session returns `401`. Missing or inaccessible ledger records return `404`. Examples of `409` include duplicate member names or a batch that mixes paid and pending shares. A malformed batch or missing required key returns `400`. Invalid bill details and conflicting key reuse return `422`.

### Bill pagination

`GET /api/homes/:homeId/bills` without query parameters returns `{ bills }` for the full household ledger. Add `limit` to request a page.

| Parameter | Value                                                                                              |
| --------- | -------------------------------------------------------------------------------------------------- |
| `limit`   | Required for pagination. An integer from 1 to 50.                                                  |
| `filter`  | `All` (default), `Pending`, or `Settled`. A pending bill has at least one unpaid share above zero. |
| `search`  | Optional title substring. Matching ignores case and normalizes Unicode and whitespace.             |
| `cursor`  | Omit for the first page. For later pages, pass the previous response’s `nextCursor` unchanged.     |

```http
GET /api/homes/<household-id>/bills?limit=20&filter=Pending&search=electricity
```

Each page returns `{ bills, nextCursor }`. Bills include their shares and sort newest first, using the bill ID to break timestamp ties. Search and status filters apply before the page limit. Keep the same household, filter, and search when reusing a cursor. A `null` cursor means there are no more results. Invalid page options or cursors return `400`.

## Transactions and retries

- **Splits and membership.** [`src/routes/bills.ts`](src/routes/bills.ts) increments the household revision and inserts the bill in one transaction. [`src/routes/members.ts`](src/routes/members.ts) updates the same household document when adding, renaming or archiving members. Concurrent writes are resolved at that document, keeping active membership and insertion order consistent with the new bill.
- **Pay and Undo.** [`src/utils/payment-events.ts`](src/utils/payment-events.ts) loads the target bills and saves them sequentially in the session. Batch pay creates a parent event for the action and individual events for changed shares. Undo only reverses a share if it still points to the event being undone. This leaves newer payments intact.
- **Replay.** [`src/utils/idempotency.ts`](src/utils/idempotency.ts) reserves the key per user and saves the request fingerprint and original response in the same transaction as the write. Payment and Undo endpoints require a key. Bill creation accepts one, and the web app sends it. Reuse the same key and payload to retry a submission. Successful results replay for at least 24 hours. An old payment retry therefore cannot reapply a payment after Undo.
- **Read consistency.** [`src/db.ts`](src/db.ts) sets snapshot read concern, majority write acknowledgment, and primary read preference for transactions. The balances route reads members and bills in the same transaction.

## Code map and storage

- [`src/server.ts`](src/server.ts) initializes MongoDB before listening and closes the connection at shutdown. [`src/index.ts`](src/index.ts) mounts Better Auth before the JSON parser and protects the ledger routes with the session middleware.
- [`src/models/`](src/models) defines the `homes` and `bills` collections and their embedded members and shares. Mongoose validates required fields, safe-integer money, member and share identities, and that the shares add up to the bill total.
- The `paymentEvents` collection tracks payments and their Undo state. `paymentRequests` stores replay records and has an expiry index. `paymentKeys` remains available for older single-payment requests.
- Startup runs the [paise migration](src/utils/migrate-inr.ts) and [payment event migrations](src/utils/migrate-payment-events.ts). These upgrade existing MongoDB records. The old D1 database requires a separate import.

## Checks

Run these commands from the repository root.

```bash
pnpm --filter bill-splitter-api typecheck
pnpm --filter bill-splitter-api test
pnpm check
```

Vitest starts an isolated MongoDB replica set, signs in through Better Auth, and exercises the Express endpoints. The first run may need to download a MongoDB binary. See [`test/setup.ts`](test/setup.ts) for the fixture and [`test/`](test) for coverage of ownership, splits, concurrent writes, retries, and reversals.
