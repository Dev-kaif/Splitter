# Hearth

Hearth is a household bill tracker for the person who collects payments. Create a bill in rupees, split it among the people who share it, and see what each person still owes. You record payments after they happen outside Hearth. Household members are entries in your ledger and do not need accounts.

- **Home** shows what you’ve collected, who still owes money, and recent bills and payments. Mark a person’s outstanding shares paid together, or undo a recorded payment.
- **Bills** lets you search by title, filter by payment status, and see every share. Split a bill among everyone or choose the members yourself.
- **People** lets you add, search, rename, and archive members. Each person’s history shows their shares and lifetime totals.
- **Households** are private to the account that creates them. You can switch between households, and Hearth remembers your selection in the browser.

```text
Create a household and add Asha, Ben, and Riya in that order.
Add a ₹1,000.00 electricity bill and split it among all three.
Hearth assigns ₹333.34 to Asha and ₹333.33 each to Ben and Riya.
Record Asha’s payment. Home now shows ₹666.66 still to collect.
```

## Contents

- [Demo](#demo)
- [Run locally](#run-locally)
- [How the ledger works](#how-the-ledger-works)
- [Architecture](#architecture)
- [Data and transaction decisions](#data-and-transaction-decisions)
- [Idempotency and Undo](#idempotency-and-undo)
- [API routes](#api-routes)
- [Development commands](#development-commands)
- [Deployment](#deployment)

## Demo

[Watch the 20-second product demo](https://drive.google.com/file/d/1hyOwcS9QnSoLx1F64PgVhMhkcE9Ozvqj/view?usp=sharing) to see a household get set up, split its first bill, and record payments.

![Hearth landing page](public/Landing.png)

![Hearth dashboard showing collection totals, outstanding shares, and recent activity](public/Dashboard.png)

## Run locally

Use Node.js 24 or newer, pnpm 11, and a MongoDB replica set. The commands below use Docker to start a local MongoDB 8 replica set. You can also use an existing replica set or MongoDB Atlas and supply its connection string.

Clone the project and install dependencies from the workspace root.

```bash
git clone https://github.com/Dev-kaif/Splitter.git
cd Splitter
pnpm install --frozen-lockfile
```

Start MongoDB and initialize the replica set once.

```bash
docker run -d --name hearth-mongo -p 127.0.0.1:27017:27017 mongo:8 --replSet rs0 --bind_ip_all
docker exec hearth-mongo mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
docker exec hearth-mongo mongosh --quiet --eval 'db.hello().isWritablePrimary'
```

If the container is still starting when you initialize it, wait and retry the initialization command. Once initialized, repeat only the last command until it prints `true`. On later runs, start the existing container with `docker start hearth-mongo`.

Copy the environment template and generate a secret for Better Auth.

```bash
cp api/.env.example api/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the generated value into `BETTER_AUTH_SECRET` in `api/.env`. The other template values work with the local replica set above. Start the API and the web app together.

```bash
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173) and create an account. The app walks you through creating your first household. You can check whether the API started at [http://localhost:8787/api/health](http://localhost:8787/api/health), which returns `{"status":"ok"}` without a session.

| API variable         | What it controls                                          | Local value                                 |
| -------------------- | --------------------------------------------------------- | ------------------------------------------- |
| `MONGODB_URI`        | Required connection string for the replica set            | `mongodb://127.0.0.1:27017/?replicaSet=rs0` |
| `MONGODB_DB`         | Database used by the ledger and Better Auth               | `hearth`                                    |
| `BETTER_AUTH_SECRET` | Required secret of at least 32 characters                 | Generate it with the command above          |
| `BETTER_AUTH_URL`    | Base URL for Better Auth                                  | `http://localhost:8787`                     |
| `FRONTEND_URL`       | Browser origin trusted by Better Auth and allowed by CORS | `http://localhost:5173`                     |
| `PORT`               | Express listen port                                       | `8787`                                      |

Vite uses a fixed port of `5173` and proxies `/api` to port `8787`. If you change the API port, update the proxy in [`web/vite.config.ts`](web/vite.config.ts). If login reports an invalid origin, use the exact frontend URL configured in `FRONTEND_URL`, including the hostname, scheme and port.

## How the ledger works

| Screen                        | What you can do                                                                                                                                                                                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Landing, signup and login** | Create an email and password account, sign in, or continue to the dashboard when already signed in.                                                                                                                                                                 |
| **Household setup**           | Name a household, add the people you split bills with, then create your first bill. The sidebar or mobile menu lets you create and switch households.                                                                                                               |
| **Home**                      | See collected and outstanding totals, collection progress, and the number of people who owe money. Open a member’s payment action directly from the list, sorted by amount. Recent activity shows new bills and recorded payments, with Undo for eligible payments. |
| **Bills**                     | Search by title, switch between All, Pending and Settled, and browse bills grouped by month. Select shares with the same payment status to mark them paid or undo their payments. Select all uses the status of your current selection.                             |
| **Add bill**                  | Enter a title and rupee amount, then choose Everyone or search for specific members. The preview shows each share, including uneven paise splits.                                                                                                                   |
| **People**                    | Add one name or paste multiple names separated by commas. Search by name or filter by who owes money. Select a member to see only the bills they share. Rename members or archive them after confirmation to exclude them from future bills and keep their history. |

**Bills** fetches 20 at a time. Search and status filters cover the whole household, including bills you haven’t loaded yet. **People** shows 25 members at first, and **Recent activity** shows 8 entries. All three lists reveal more as you scroll and offer a **Load more** button.

People searches the household data already loaded in the browser. Home and People still fetch the full ledger for totals, payment actions, and member history. Showing fewer rows there reduces the work the browser does when it first draws the list.

Search updates 320 ms after typing stops. On narrow screens, the sidebar becomes a drawer and bill details open in a full screen sheet. Lists show loading placeholders, and motion respects the device’s reduced motion setting.

## Architecture

```mermaid
flowchart LR
    Browser["React app"] --> API["Express API under /api"]
    API --> Auth["Better Auth"]
    API --> Ledger["Ledger routes and Mongoose models"]
    Auth --> Mongo[("MongoDB replica set")]
    Ledger --> Mongo
```

The browser uses relative `/api` URLs. In development Vite proxies those requests to Express. In production your web host forwards the same paths to the Node service, so the browser can use the app and API on one origin. The [backend README](api/README.md) covers API-only setup, request bodies, and transaction internals.

| Area                         | Where to look                                                                                                                                                                                                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Routing and server state** | [`web/src/routes/`](web/src/routes) contains TanStack Router routes. [`web/src/hooks/`](web/src/hooks) holds TanStack Query hooks for loading data, invalidating it after writes, and handling payments.                                                        |
| **UI**                       | [`web/src/components/`](web/src/components) contains pages, dialogs, and shadcn/ui components backed by Radix. Tailwind CSS and the app styles handle layout and motion. Sonner shows feedback and payment Undo actions.                                        |
| **Browser state**            | [`HouseholdContext.tsx`](web/src/components/HouseholdContext.tsx) stores the selected household ID in localStorage and checks that it still belongs to the signed-in account. Ledger data stays in the in-memory query cache, which is cleared on sign out.     |
| **HTTP and auth**            | [`api/src/index.ts`](api/src/index.ts) sets up Express, CORS, auth and error handling. [`api/src/routes/`](api/src/routes) contains the resource routes. Better Auth handles sessions with its native MongoDB adapter.                                          |
| **Persistence**              | [`api/src/db.ts`](api/src/db.ts) provides the shared MongoDB connection and transaction options. [`api/src/models/`](api/src/models) contains Mongoose schemas. [`api/src/utils/`](api/src/utils) contains validation, split math, idempotency, and migrations. |
| **Tests**                    | [`api/test/`](api/test) exercises the real Express routes and Mongoose models against an isolated replica set, including concurrent writes, retries and Undo.                                                                                                   |

## Data and transaction decisions

**Money uses integer paise.** The browser parses rupee input to paise and the API validates the result as a positive safe integer. The API owns the split calculation. It divides the paise evenly, then gives one extra paisa to each of the first members in household insertion order until the remainder is exhausted. Selected members keep that order even if the request lists them differently. Zero-paise shares count as settled without a payment.

**Members and shares are embedded.** A home stores its members in order. A bill stores the shares that were created for it, including each member’s ID and name at the time. Renaming a member updates their current display name without changing the original split. Archiving excludes the member from future bills and preserves existing shares, including outstanding ones. Duplicate names are checked case-insensitively after trimming. The household and bill documents are subject to MongoDB’s document size limit.

**Validation happens at the API and model layers.** Zod validates inputs such as names, bill amounts and selected member IDs. Mongoose enforces required fields, safe-integer amounts, unique IDs and positions within a home, and unique members and share IDs on a bill. A bill’s shares must add up to its total. Native database writes bypass Mongoose validation, which is why that distinction matters when writing a migration.

**Concurrent changes share a write boundary.** Creating a bill increments the household revision in the same transaction that inserts the bill. Member writes update that same household document, so concurrent bill creation and membership changes encounter a write conflict rather than silently splitting against a stale member list. Duplicate-name checks and member positions are evaluated inside those transactions.

**Ledger transactions use snapshot reads and majority write acknowledgment.** A batch validates its targets before writing and saves affected bills sequentially within one session. Payment changes, events and replay records commit together. The balances endpoint reads the household and its bills from one snapshot. Better Auth’s middleware supplies the session user ID, and ledger routes use it to scope household, bill, share and event access.

**Startup handles data upgrades.** The API creates its collections and indexes before listening. It renames legacy MongoDB cents fields to paise without changing the stored numbers, attaches event IDs to older paid shares, and splits older grouped payment events so individual shares can be undone. The startup migrations do not import records from the former D1 database.

## Idempotency and Undo

The **`Idempotency-Key`** header identifies one intended submission. It is required for single and batch payment requests and both Undo endpoints. Bill creation accepts it, and the browser sends one. When retrying an uncertain submission, send the same key with the same operation and JSON payload.

The API scopes the key to the signed-in user and stores a SHA-256 fingerprint of the operation and payload, the original JSON response, and a timestamp for expiry. The key reservation and the operation run in the same MongoDB transaction. Successful results stay available for at least 24 hours. A matching request replays the original response. Using the same key for a different request returns `422`.

That distinction matters after Undo. If a delayed retry of Mark paid arrives after the payment was undone, the API returns the original payment response without marking the share paid again. The browser keeps the submission key consistent across automatic retries and refreshes bill data after successful mutations.

Undo targets a **payment event ID**. Batch payments record a parent event and an event for each changed share. You can undo a payment from Recent activity on Home or undo selected paid shares in the Bills detail panel. A repeated Undo has no additional effect, and an old event cannot undo a later payment for the same share. Batch Undo commits all selected events in one transaction. Batch payment and Undo responses report each covered share and a `changed` flag.

Older single payments that were already undone before full response caching was added may return `409` on retry. The legacy record prevents the payment from being reapplied, but it has no original response to replay.

## API routes

Application routes require a Better Auth session. Missing sessions return `401`. A resource that is missing or belongs to another account returns `404` on owner-scoped requests. Ledger errors use a JSON `error` field.

The bills endpoint accepts `limit` to return one page. See [Bill pagination](api/README.md#bill-pagination) for search, filters, and cursor handling.

| Method    | Route                                    | Request or behavior                                                                |
| --------- | ---------------------------------------- | ---------------------------------------------------------------------------------- |
| GET       | `/api/health`                            | Public service health                                                              |
| GET, POST | `/api/auth/*`                            | Better Auth endpoints                                                              |
| GET       | `/api/homes`                             | List owned active households                                                       |
| POST      | `/api/homes`                             | Create a household with `{ name }`                                                 |
| GET       | `/api/homes/:homeId`                     | Get household details and members in insertion order                               |
| POST      | `/api/homes/:homeId/members`             | Add a member with `{ name }`                                                       |
| PATCH     | `/api/homes/:homeId/members/:memberId`   | Rename with `{ name }` or archive with `{ archive: true }`                         |
| GET       | `/api/homes/:homeId/bills`               | List the household’s bills and shares                                              |
| POST      | `/api/homes/:homeId/bills`               | Create a bill with `{ title, totalPaise, memberIds? }`                             |
| POST      | `/api/bills/:billId/shares/:shareId/pay` | Record one share as paid                                                           |
| POST      | `/api/shares/pay`                        | Record shares from an array of `{ billId, shareId }` targets                       |
| POST      | `/api/shares/undo`                       | Reverse one event with `{ eventId }`                                               |
| POST      | `/api/shares/undo-batch`                 | Reverse events together with `{ eventIds }`                                        |
| GET       | `/api/homes/:homeId/balances`            | Get outstanding paise by member. The web app displays balances on Home and People. |

## Development commands

Run these from the workspace root.

| Command          | What it does                                                  |
| ---------------- | ------------------------------------------------------------- |
| `pnpm dev`       | Start the API and web dev servers                             |
| `pnpm check`     | Check Prettier formatting and run Biome lint                  |
| `pnpm check:fix` | Format with Prettier and apply Biome fixes                    |
| `pnpm format`    | Format source files and docs                                  |
| `pnpm lint`      | Run Biome lint                                                |
| `pnpm typecheck` | Check TypeScript in both packages                             |
| `pnpm test`      | Run the API and ledger tests with Vitest                      |
| `pnpm build`     | Build the API into `api/dist` and the web app into `web/dist` |

The test runner starts a temporary MongoDB replica set and uses a real Better Auth session. Its first run may need network access to download the MongoDB binary.

## Deployment

[Hearth runs at hearth.devkaif.in](https://hearth.devkaif.in). Railway hosts the API, and Cloudflare Pages hosts the frontend and forwards `/api` requests to Railway. Deploy both services from your local checkout using their CLIs. GitHub integration is optional.

### Backend on Railway

#### Initial setup

Install the Railway CLI on macOS and sign in.

```bash
brew install railway
railway login
```

From the repository root, create a project and an empty API service.

```bash
railway init
railway add --service Splitter
```

Set these values in the Railway service settings. The root directory gives the build access to the pnpm workspace and lockfile.

| Setting          | Value                                   |
| ---------------- | --------------------------------------- |
| Root Directory   | `/`                                     |
| Build Command    | `pnpm --filter bill-splitter-api build` |
| Start Command    | `pnpm --filter bill-splitter-api start` |
| Healthcheck Path | `/api/health`                           |

Set the production variables on the `Splitter` service.

| Variable             | Value                                                 |
| -------------------- | ----------------------------------------------------- |
| `MONGODB_URI`        | Your production MongoDB replica set connection string |
| `MONGODB_DB`         | `hearth`                                              |
| `BETTER_AUTH_SECRET` | A generated secret of at least 32 characters          |
| `BETTER_AUTH_URL`    | `https://hearth.devkaif.in`                           |
| `FRONTEND_URL`       | `https://hearth.devkaif.in`                           |

The API listens on the `PORT` Railway supplies. Both URL variables use the public frontend origin because browsers reach the API through the Pages proxy.

Deploy the API and generate its public HTTPS domain. Use that domain for the frontend’s `API_ORIGIN`.

```bash
railway up --service Splitter
railway domain --service Splitter
```

#### Deploy updates

From the repository root, run the following.

```bash
railway up --service Splitter
```

If this checkout needs to be linked, run `railway link` and select the existing project and production environment first. See the [Railway CLI deployment guide](https://docs.railway.com/cli/deploying).

### Frontend on Cloudflare Pages

#### Initial setup

Install Wrangler, sign in, and create the Pages project.

```bash
npm install -g wrangler
wrangler login
wrangler pages project create hearth --production-branch master
```

In the Pages project’s **Production** settings, add `API_ORIGIN` as a text variable under **Variables and secrets**. Use the Railway service’s public HTTPS origin without a path, such as `https://<railway-api-domain>`.

#### Deploy updates

Deploy the Railway API first when releasing the paginated Bills page. Then start the frontend deployment from the repository root.

```bash
pnpm --filter bill-splitter-web build
cd web
wrangler pages deploy dist --project-name hearth --branch master
```

**Run Wrangler from `web/`.** It looks for `functions/` relative to the working directory. Running `wrangler pages deploy web/dist` from the repository root uploads the static site without the [API proxy](web/functions/api/%5B%5Bpath%5D%5D.ts). See the [Cloudflare Pages Functions setup guide](https://developers.cloudflare.com/pages/functions/get-started/).

### Verify deployment

```bash
curl https://hearth.devkaif.in/api/health
```

The response should be `{"status":"ok"}`. If you get the Hearth HTML page, check that Wrangler deployed from `web/` and included the Pages Function.
