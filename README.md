# Second Spin — The 3D thrift market

**Good things deserve a second spin.** A full-stack marketplace for pre-loved furniture, fashion, retro tech and tiny treasures, where every find stands on its own plinth in a live 3D showroom ring — and anyone can sign up, list something of their own with photos, and sell it.

> **Demo notice:** checkout is simulated. No payment provider is connected, no card details are collected and nothing ships. In the full-stack app, accounts, listings, photo uploads, orders and sales are stored for real in a local SQLite database.

**Live browser demo:** <https://mmatinmobini.github.io/second-spin/>

---

## Live demo (GitHub Pages)

Every release publishes a **browser-only demo** of Second Spin to GitHub Pages. It runs the same React app with three.js showroom, selling, bag, simulated checkout and My stall — but there is no server:

- The API is implemented in the browser (`src/lib/demoMarket.ts`, `src/lib/demoApi.ts`), mirroring the Express routes, validation rules, status codes and error messages.
- Accounts, sessions, listings, orders and uploaded photos live in `localStorage` under `secondspin.demo.v1`, private to each visitor's browser. Uploaded photos are compressed to JPEG data URLs (max 800 px) so they survive reloads.
- A dark bar at the top says **Browser demo** and offers **Reset demo data**, which wipes the local market, signs you out, clears the bag and re-seeds the 9 finds.
- The demo account (`demo@secondspin.app` / `demo1234`) and all seed finds work exactly as in the full-stack app.

```bash
npm run dev:demo      # browser-only demo at http://localhost:5173/second-spin/ (next free port if busy)
npm run build:demo    # static demo build into dist/ (base path /second-spin/)
npm run preview:demo  # serve the built demo locally
```

`npm run dev` below still runs the real Express + SQLite backend; demo mode is only selected by Vite's `--mode demo` (used by `build:demo`, `dev:demo` and the GitHub Pages workflow).

---

## Quick start (full-stack, local)

Requires **Node.js 24+** (the API uses Node's built-in `node:sqlite` module). Tested on Node 24.21 with npm 11.

```bash
npm install
npm run dev
```

- Web app: <http://localhost:5173> (if that port is busy, Vite prints the next free port it picked)
- API: <http://localhost:8787> (Vite proxies `/api` and `/uploads` to it)

On first start the database is created at `data/second-spin.db` and seeded with 9 finds from 4 neighbours, plus the demo account:

| Email | Password | What it is |
| --- | --- | --- |
| `demo@secondspin.app` | `demo1234` | The "Just exploring?" demo account, one click away inside the sign-in dialog |

Seed sellers (`nina@`, `theo@`, `june@secondspin.app`) also exist so the showroom feels like a real market; you never need them to try the app.

### Production-style run

```bash
npm run build   # type-check + Vite production build into dist/
npm start       # Express serves the API, uploads and dist/ on http://localhost:8787
```

---

## What you can do

**Shop the 3D ring**
- The homepage showroom renders every active find as a collectible card on a plinth around a rotating ring, built with React Three Fiber. Each listing gets category-coloured staging and a hand-modelled memento (chair, camera, lamp, sneaker, turntable…).
- Flip with the arrow controls or keyboard arrow keys, click a plinth on the ring to bring it forward, toggle auto-spin, filter the ring by category, and open the detail drawer to read the story and add the find to your bag.
- The ring pauses when a drawer, dialog or the mobile menu is open, stops rendering when scrolled out of view, and falls back to a flat card if WebGL is unavailable. With `prefers-reduced-motion: reduce` the scenes stop all idle motion and switch from a continuous loop to rendering on demand (only when the ring, preview or viewport changes).
- Fresh listings appear as a regular card grid below the hero, where you can open any find directly.

**Browse & search**
- Full catalogue with free-text search (title, description, location, seller), category chips, condition filter and price/newest sorting.
- Category links in the footer jump straight to a pre-filtered browse view (`#/browse?category=music`).

**Sell your own things**
- Go to **Sell a find** (or hit *Sell a find* in the hero / impact section). Signed-out visitors are invited to sign in or create an account right there.
- The form collects 1–5 photos (click or drag-and-drop, pick the cover photo, remove photos), a title, category, condition, price, pickup location and description — with inline validation and live character/price feedback.
- A sticky **live 3D stall preview** updates as you type: title, price and condition appear on the card, the category sets the plinth colour and memento, and your cover photo is mapped onto the card itself.
- Publishing puts the find straight at the front of the 3D ring with a toast; the server is the source of truth for validation and file-type checks (magic bytes, size, count).

**My stall (account)**
- Two tabs: **My listings** (active, manually sold, and sold through an order) and **Purchases** (every demo order with its items and total).
- Mark a listing as sold, relist it when plans change, or remove it after a confirmation dialog. Listings that were bought through an order are kept for the buyer's records and are locked from relisting/removal (the API returns `409`).
- Session tokens are stored as SHA-256 digests; passwords are hashed with `scrypt`. When a session expires you are invited to sign in again, and a checkout that timed out picks up right where it left off.
- If you sign in as the seller of a find that is already in your bag (for example the demo account's lamp), the bag stays open, explains why and disables checkout until you remove it.

**Bag & demo checkout**
- The bag lives in `localStorage` and is reconciled against the live market on every load: finds that sold in the meantime are removed with a friendly toast.
- Checkout while signed out opens sign-in on top of the bag and continues automatically after you authenticate. You cannot buy your own listings.
- A successful order marks every item sold, records the purchase for the buyer, locks the sale for the seller, shows a receipt and offers to jump to **Purchases**.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API (`tsx watch server/index.ts`) + Vite dev server together (full-stack) |
| `npm run dev:demo` | Browser-only demo dev server under `/second-spin/` (no API server) |
| `npm run build` | Type-check client & server, then build the full-stack client into `dist/` |
| `npm run build:demo` | Type-check, then build the static browser demo into `dist/` (`/second-spin/` base) |
| `npm run preview:demo` | Serve the built demo with `vite preview` |
| `npm start` | Serve API + uploads + `dist/` from Express on port 8787 |
| `npm run typecheck` | `tsc --noEmit` for the app, the server and the release scripts |
| `npm run lint` | ESLint 10 (flat config, TypeScript + React Hooks rules) |
| `npm test` | Vitest suites: API (in-memory SQLite), release tooling and the browser-demo market |
| `npm run test:e2e` | Playwright suite in real Chrome (10 tests, full-stack) |
| `npm run test:e2e:demo` | Playwright suite against the built browser demo (2 tests, no API) |
| `npm run release:plan` | Preview what the next automatic release would be, based on commits since the last tag |
| `npm run release:patch` · `release:minor` · `release:major` | Cut a release by hand: checks, version bump, changelog entry, commit, tag, push and GitHub Release |
| `npm run release -- <patch\|minor\|major\|X.Y.Z> [flags]` | Same, with an explicit bump; supports `--dry-run`, `--no-push`, `--skip-checks`, `-m` |

### End-to-end tests

`npm run test:e2e` boots its own API on port **8799** (with a fresh in-memory database and `.tmp-e2e-uploads/`) and its own Vite server on port **5183**, so it can run in parallel with `npm run dev`. It uses the installed Chrome channel (`channel: 'chrome'`), so no browser download is required, and it emulates `prefers-reduced-motion: reduce` so the 3D scenes render on demand and the suite stays fast on machines without a strong GPU. Specs are numbered and run in order with a single worker:

1. `01-showroom` — hero, 3D canvas, ring controls, category filter, detail drawer, bag persistence, browse/search/sort and footer category links.
2. `02-checkout` — guest adds a find, signs in with the demo account mid-checkout, lands on the receipt and Purchases tab; signing in as the seller of a bag item keeps it in the bag with an explanation; bag reconciliation drops stale finds.
3. `03-sell` — new seller signs up at the Sell gate, validates the form, uploads two photos (and switches the cover), watches the preview, publishes, and finds the listing at the front of the ring and in My stall.
4. `04-account` — stall gate, sign-in, mark sold → relist → remove (with confirmation), lock on order-backed sales, keyboard tabs and sign-out.

`npm run test:e2e:demo` (`e2e-demo/demo.spec.ts`, config `playwright.demo.config.ts`) checks the artifact that ships to GitHub Pages: it builds the demo in `demo` mode, previews it with `vite preview` on port **5184** under `/second-spin/`, and verifies that the showroom, seed art and favicon load under the project path with zero `/api` requests. The second test signs up, lists a find with a real photo upload, reloads to prove persistence, signs in as the demo account, checks out, sees the purchase in My stall, and finally resets the demo data. CI runs both suites on every push and pull request.

### Environment variables

| Variable | Default | Used by |
| --- | --- | --- |
| `PORT` | `8787` | API server |
| `DATABASE_PATH` | `data/second-spin.db` | API server (`:memory:` works too) |
| `UPLOAD_DIR` | `uploads/` | API server |
| `SECOND_SPIN_API` | `http://localhost:8787` | Vite dev proxy target |

To reset the local full-stack demo, stop the server and delete `data/` and `uploads/`; the next start re-seeds the market. In the browser-only demo (live GitHub Pages or `npm run dev:demo`), use **Reset demo data** in the top bar, or clear the site's `localStorage`.

---

## Branching & versioning

Second Spin uses a small Git Flow-style model so every change or redesign ships as a clear, numbered version:

| Branch | Purpose |
| --- | --- |
| `main` | Stable line. Every commit on `main` is a release, tagged `vX.Y.Z` and published as a GitHub Release. |
| `develop` | Integration branch for the next release. Feature, fix and redesign branches merge here first. |
| `feature/<name>`, `fix/<name>` | Short-lived branches cut from `develop`, merged back with `--no-ff` and deleted once merged. |

A typical change or redesign:

```bash
git switch develop && git pull
git switch -c feature/gallery-redesign
# ...make the change, commit using Conventional Commits (see below), push...
gh pr create --base develop          # CI runs lint, typecheck, tests, build, e2e and demo e2e
gh pr merge --merge --delete-branch  # merge the feature into develop

# Ship it: merge develop into main and push. Done — the rest is automatic.
git switch main && git pull
git merge --no-ff develop && git push origin main
# CI runs on main → Auto release picks the bump, tags vX.Y.Z and publishes
# the GitHub Release → the GitHub Pages demo is rebuilt from that commit.
```

After the automated release lands on `main`, bring `develop` up to date:

```bash
git switch develop && git merge --no-ff main && git push origin develop
```

### Automatic releases (GitHub Actions)

`Auto release` (`.github/workflows/release.yml`) runs whenever the **CI** workflow completes for a **push to `main`** with a successful conclusion — never for pull requests. It can also be started by hand (see below). It:

1. Checks out `main` with full history and tags and runs `npm ci`.
2. Runs `scripts/release-plan.ts`, which finds the last `vX.Y.Z` tag and reads the commits since it. **Conventional Commits decide the bump** (the highest applicable rule wins):

   | Commits since the last release tag | SemVer bump |
   | --- | --- |
   | `type!:` in the subject, or a `BREAKING CHANGE:` / `BREAKING-CHANGE:` footer | **major** |
   | `feat:` or `feat(scope):` | **minor** |
   | Any other non-merge commit (`fix:`, `chore:`, `docs:`, `test:`, `ci:`, `refactor:`, … or a non-conventional subject) | **patch** |
   | Only merge commits and `chore(release):` commits, or nothing new since the tag | no release |

3. When a release is due, runs `scripts/release.ts <bump> --message "<bullets>"`. The bullets are generated from the commit descriptions since the last tag (prefix stripped, capitalised, deduplicated, merges and release commits skipped). The script checks lint/tests/build, bumps `package.json` + `package-lock.json`, inserts the dated `CHANGELOG.md` section, commits `chore(release): vX.Y.Z`, creates the annotated tag `vX.Y.Z`, pushes branch + tag atomically, and creates the GitHub Release with `gh release create`.
4. Calls the reusable `Deploy demo to GitHub Pages` workflow (`.github/workflows/pages.yml`) so the live browser demo is rebuilt from the release commit (the footer shows the new version).

The workflow uses `GITHUB_TOKEN` (with `permissions: contents: write` for the release job and `pages: write` / `id-token: write` for the deployment). Pushes made with `GITHUB_TOKEN` don't retrigger workflows, which is why Pages is called directly as a reusable workflow and why an automatic release doesn't loop; CI already passed on the exact code before the release commit, which only changes the version and changelog. A manual `npm run release:*` pushed to `main` is also safe: CI runs on the release commit, the planner finds nothing new to release, and no second release is cut.

**Writing commits.** Prefix commit subjects so the planner can pick the right bump — for example `feat(showroom): add a wishlist`, `fix(checkout): keep the bag in sync`, `docs: update the README`, or `feat(api)!: drop the v1 routes` for a breaking change.

**Forcing a release or message** (optional): run the workflow by hand from `main` — `auto` still infers the bump, while `patch`/`minor`/`major` force it:

```bash
gh workflow run release.yml --ref main -f bump=minor -f message="Redesign the gallery showroom"
```

You can preview exactly what the planner would do locally with `npm run release:plan` (or `npm run release:plan -- --bump minor`).

### Versioning

The version lives in **`package.json`** (mirrored in `package-lock.json`) and follows [Semantic Versioning](https://semver.org) (`MAJOR.MINOR.PATCH`). The automatic planner infers it from commits; you can also release by hand at any time with the same tooling:

| Kind of change | Commit style | Manual command (optional) | Example |
| --- | --- | --- | --- |
| Bug fix, copy tweak, small polish | `fix: …` (or any non-`feat` commit) | `npm run release:patch -- -m "Fix bag total rounding"` | `1.1.0` → `1.1.1` |
| New feature, view redesign, new integration | `feat: …` / `feat(scope): …` | `npm run release:minor -- -m "Redesign the showroom hero"` | `1.1.1` → `1.2.0` |
| Breaking rework of the API, data model or whole design language | `feat!: …` or a `BREAKING CHANGE:` footer | `npm run release:major -- -m "Second Spin 2.0"` | `1.2.0` → `2.0.0` |
| Explicit version (must be higher than the current one) | — | `npm run release -- 2.5.0 -m "…"` | any → `2.5.0` |

What a manual release command does (the automatic workflow calls the same script):

1. Refuses to run on a dirty working tree or a detached HEAD.
2. Runs `npm run lint`, `npm test` and `npm run build` (skip with `--skip-checks`).
3. Bumps `package.json` + `package-lock.json` and inserts a dated section at the top of `CHANGELOG.md` built from your `-m` message (multi-line text becomes bullet points).
4. Commits `chore(release): vX.Y.Z` and creates an annotated tag `vX.Y.Z`.
5. Pushes the current branch and the tag atomically; if the push is rejected, the local commit and tag are rolled back so you can simply retry.
6. Creates a GitHub Release for the tag with `gh release create` (when `origin` is a GitHub remote and `gh` is signed in).

Handy flags: `--dry-run` (print the plan without changing anything), `--no-push` (commit and tag locally only), `--skip-checks` (skip step 2).

The running version is shown in the site footer (`v1.2.0`), injected from `package.json` at build time as `__APP_VERSION__`. The e2e suite checks that the footer matches `package.json`, so it stays in sync automatically across releases.

### GitHub Actions workflows

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `CI` (`.github/workflows/ci.yml`) | Every branch push and pull request to `main` / `develop` | Lint, typecheck, unit tests, build; then Playwright e2e in Chrome plus the browser-demo e2e suite. Failure artifacts kept 7 days. |
| `Auto release` (`.github/workflows/release.yml`) | Successful `CI` run for a push to `main`, or manual dispatch | Infers the SemVer bump from Conventional Commits, updates version + changelog, commits/tags/pushes, publishes the GitHub Release, then deploys Pages. |
| `Deploy demo to GitHub Pages` (`.github/workflows/pages.yml`) | Called by `Auto release`, or manual dispatch | Builds `npm run build:demo` and deploys `dist/` to <https://mmatinmobini.github.io/second-spin/>. Always builds `main`. |

---

## Project structure

```
shared/              Types, catalogue and browser-safe helpers used by both backends
  catalog.ts         Categories, conditions, mementos, limits, demo account
  types.ts           Listing, Order, AuthUser, API shapes
  validation.ts      Field validation for auth, listings and orders
  seed.ts            The 4 seed users and 9 seed listings
  images.ts          Magic-byte image signature checks
server/              Express 5 API (TypeScript, run with tsx)
  index.ts           Entry point (listens on PORT, graceful shutdown)
  app.ts             createApp(): routes, uploads, static serving, errors
  db.ts              Schema + first-run seeding (node:sqlite DatabaseSync)
  repository.ts      SQL queries & transactions (users, listings, orders)
  security.ts        scrypt password hashing, session tokens & digests
  __tests__/         Vitest + Supertest API tests
src/                 React 19 + Vite client
  App.tsx            Hash routing, session, listings, bag, checkout orchestration, demo bar
  views/             ShowroomView, BrowseView, SellView, AccountView
  components/        Header, MobileNav, ShowroomStage, DetailDrawer, CartDrawer,
                     AuthModal, OrderSuccessModal, ConfirmDialog, Toasts, SellPreview…
  three/             React Three Fiber scene: ShowroomScene, SellPreviewScene,
                     Stall, Mementos (hand-modelled props), CanvasTexture painters
  hooks/             Overlay focus trap / Escape / scroll lock, in-view, reduced motion
  lib/               api.ts (picks the live fetch client or the demo client in `demo` mode),
                     api-contract.ts, api-error.ts, token.ts, demoApi.ts (uploads → JPEG data URLs),
                     demoMarket.ts (in-browser API + localStorage market), format.ts
  styles/            Design tokens + layered CSS (base, layout, stage, views…)
public/seed/         Nine hand-drawn SVG illustrations for the seeded finds
scripts/             Release tooling (run directly by Node 24's TypeScript support)
  release.ts         npm run release:* — checks, bump, changelog, commit, tag, push, GitHub Release
  release-plan.ts    Infers the next bump from commits since the last vX.Y.Z tag (auto-release workflow)
  release-lib.ts     Pure SemVer/changelog/notes/Conventional-Commit helpers, covered by release.test.ts
e2e/                 Playwright specs, fixtures and global setup (full-stack app)
e2e-demo/            Playwright spec for the built browser-only demo (GitHub Pages artifact)
.github/workflows/   ci.yml, release.yml (auto-version) and pages.yml (GitHub Pages demo)
CHANGELOG.md         Release history in Keep a Changelog format
```

### API overview

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/health` | `{ ok: true }` |
| `POST` | `/api/auth/register` · `/login` · `/logout` | Bearer token auth (`Authorization: Bearer …`) |
| `GET` | `/api/auth/me` | Current user |
| `GET` | `/api/listings` | Active finds; `?category=&q=&sort=newest\|price-asc\|price-desc&limit=` |
| `GET` | `/api/listings/:id` | Single listing |
| `POST` | `/api/listings` | Auth; `multipart/form-data` with 1–5 `images` + fields |
| `PATCH` | `/api/listings/:id` | Auth + owner; `{ status: 'active' \| 'sold' }`; `409` if sold via order |
| `DELETE` | `/api/listings/:id` | Auth + owner; returns `409` if sold via order; removes uploaded files |
| `GET` | `/api/me/listings` | Owner's listings, newest first, with `soldViaOrder` |
| `POST` | `/api/orders` | Auth; `{ listingIds: string[] }` → simulated order (transactional) |
| `GET` | `/api/me/orders` | Buyer's orders, newest first |

Validation rules: price is an integer number of cents between **$1** and **$50,000**; title 3–70 characters; description 20–1200; location 2–60; 1–5 photos of JPG, PNG, WEBP or GIF up to 5 MB each; names ≥ 2 characters; passwords ≥ 8 characters. Uploaded files are checked by magic bytes, stored under random UUID names and cleaned up when a listing is removed or a submission is rejected.

Error responses are JSON: `{ "error": "message" }`, with `{ "fields": { … } }` for per-field validation failures. Uploaded files are served from `/uploads` with `nosniff` and a restrictive filename policy.

---

## Design & accessibility notes

- **Visual direction:** warm editorial "sunlit gallery" — cream paper (`#F6EFE3`), ink (`#2A211B`), bright coral accents and a cobalt focus ring. Fraunces (display, self-hosted via Fontsource) paired with Manrope for UI text.
- **3D:** the showroom and sell preview use React Three Fiber + Drei + Three.js with procedurally painted canvas textures (card art, floor, vinyl medallion) — no external 3D assets or network requests.
- **Accessibility:** semantic landmarks, skip link, focus-trapped drawers/dialogs with Escape-to-close and scroll lock, visible focus rings, labelled controls, polite live regions for stage metadata and summaries, `aria-hidden` on the decorative canvas, descriptive alt text, AA-contrast text colours, and reduced-motion variants that stop bobbing, swaying and auto-spin.
- **Responsive:** layouts adapt from wide desktop down to 360 px phones — the ring, header (mobile menu), grids, drawers, modals and the sell preview/form stack all reflow.
- **Security basics:** no `x-powered-by`, `nosniff`, `X-Frame-Options: DENY`, referrer and permissions policies; JSON body limit; whitelisted sort/category values; parameterised SQL; ownership checks on every mutating listing route. In the static demo everything (including "password hashes") is stored locally in the visitor's own browser and is demo-only — never reuse those credentials anywhere real.
