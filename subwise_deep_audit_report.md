## SubWise Deep Audit Report (Phase 1)

### Executive Summary (Top Risks)
1. **Stored XSS risk via notifications**: notification titles/messages are rendered into the DOM using `innerHTML` in `views/partials/topbar.ejs`, and the content originates from user-controlled subscription/scanned inputs. This is a high-impact security issue.
2. **CSRF protection missing for cookie-based auth**: authentication uses a `token` cookie (`middleware/authMiddleware.js` + `controllers/authController.js`), but there are no CSRF defenses for state-changing POST/PUT/PATCH/DELETE routes.
3. **Background job coverage gap**: `jobs/notificationChecker.js` exists but is **not started** in `server.js`, so inactivity + some budget notifications may never occur.
4. **Email alert spam potential**: renewal/budget emails can be sent repeatedly because deduplication via `createIfNotExists()` protects in-app notifications, not email sending itself.
5. **No automated tests/CI**: there are no test files or CI workflows found, so regressions and security issues are harder to detect early.
6. **OCR/upload performance + ops fragility**: OCR pipeline runs synchronously in the request path (and PDF conversion depends on host binaries like Ghostscript/GraphicsMagick).

---

## 1) Technology Stack Audit

### Runtime stack (and where it’s used)
- **Node.js**: app entrypoint `server.js`, scheduled jobs (node-cron), OCR pipeline execution.
- **Express (4.18.2)**: routing + middleware orchestration (`server.js`, `routes/*.js`).
- **EJS (3.1.9)** + **express-ejs-layouts (2.5.1)**: server-rendered views (`views/*`, `server.js`).
- **MongoDB + Mongoose (7.3.1)**: data persistence and schema validation (`config/db.js`, `models/*`).
- **JWT (jsonwebtoken 9.0.0)**: authentication tokens signed/verified (`controllers/authController.js`, `middleware/authMiddleware.js`).
- **Cookies (cookie-parser)**: read JWT cookie (`server.js`, `authMiddleware.js` usage).
- **Session + Flash (express-session, connect-flash)**: flash messages for HTML flows (`server.js` + templates).
- **Rate limiting (express-rate-limit 6.7.0)**: brute-force protection for login/register; general limiter for `/api/` (`middleware/rateLimiter.js`).
- **CORS (2.8.5)**: server-wide CORS settings (`server.js`).
- **multer (1.4.5-lts.1)**: in-memory uploads for scanner OCR (`routes/scannerRoutes.js`).
- **node-cron (3.0.2)**: scheduled jobs (`jobs/*`).
- **nodemailer (6.10.1)**: transactional emails (`services/emailService.js`).
- **OCR / PDF processing**:
  - **tesseract.js (7.0.0)**: local OCR text extraction (`utils/ocrExtractor.js`).
  - **sharp (0.34.5)**: preprocessing for OCR (`utils/ocrExtractor.js`).
  - **pdf2pic (3.2.0)**: convert first PDF page to image (`utils/pdfToImage.js`).

### Fit assessment (project goals + constraints)
- **Server-side rendering + Mongo** fits the “phase1 scaffold” goal: fast iteration, no separate frontend build step, and straightforward ownership enforcement via `userId` in controllers/services.
- **In-process cron** fits dev scale, but becomes a reliability/scaling concern in production:
  - it depends on a single Node process staying alive,
  - and it can block CPU in the same event loop if job logic is heavy.
- **Local OCR** fits “offline/local” UX, but is operationally fragile:
  - PDF conversion depends on system-level binaries,
  - CPU-intensive OCR runs in request context.
- **JWT in httpOnly cookie** is a reasonable baseline for browser-based sessions, but **CSRF must be addressed**.

### Obsolete/risky dependencies / operational risks
- **CORS with `credentials: true` and possible `origin: '*'`**: `server.js` sets `corsOrigin = process.env.FRONTEND_URL || '*'`. If `FRONTEND_URL` is not set, browsers will block credentialed requests. Fixing this is important for API usage correctness.
- **OCR/PDF conversion dependencies**: `pdf2pic` requires GraphicsMagick and Ghostscript on the host (`utils/pdfToImage.js` comment). This is a common production failure mode.

### Recommendations (migration effort)
- Add **security middleware**: `helmet` (low effort) and a **CSP** plan (medium effort, requires testing).
- Add **CSRF**: either:
  - CSRF tokens for state-changing routes, or
  - switch to SameSite strategy + CSRF for all cookie-auth endpoints (medium effort).
- Improve **CORS correctness** (low effort).
- Move OCR to an **async worker/queue** (medium/high effort, but large scalability win).

---

## 2) Architecture and Component Mapping

### Component map
- **Entry point**: `server.js`
- **Routing**: `routes/viewRoutes.js`, `routes/authRoutes.js`, `routes/subscriptionRoutes.js`, `routes/adminRoutes.js`, `routes/analyticsRoutes.js`, `routes/scannerRoutes.js`, `routes/notificationRoutes.js`
- **Controllers**: `controllers/*`
- **Services**: `services/*` (notably `subscriptionService.js`, `healthScore.js`, `notificationService.js`, `scannerService.js` indirect via utils)
- **Models**: `models/User.js`, `models/Plan.js`, `models/Subscription.js`, `models/Notification.js`, `models/ScannedDocument.js`
- **Background jobs**: `jobs/renewalChecker.js`, `jobs/statusUpdater.js`, `jobs/notificationChecker.js` (but see gap below)
- **OCR utilities**: `utils/pdfToImage.js`, `utils/ocrExtractor.js`, `utils/receiptParser.js`

### Data flow (high-level)
```mermaid
flowchart TD
  A[Browser Request] --> B[server.js Express app]
  B --> C[routes/*]
  C --> D[controllers/*]
  D --> E[services/*]
  E --> F[models/*]
  F --> G[(MongoDB Atlas)]

  subgraph AuthFlow[Auth Flow]
    D1[POST /login or /api/auth/login] --> D2[authController.sendTokenResponse]
    D2 --> C1[JWT in httpOnly cookie: token]
    B --> M1[middleware/verifyToken]
    M1 --> E1[User lookup]
    M1 --> D3[req.user for downstream]
  end

  subgraph OCRFlow[Scanner/OCR Flow]
    C2[POST /scanner/upload] --> D4[scannerController.uploadAndExtract]
    D4 --> S1[extractFromBuffer]
    S1 --> U1[pdfToImage.js + ocrExtractor.js + receiptParser.js]
    S1 --> M2[ScannedDocument.create]
    D4 --> R1[redirect to /scanner/review/:id]
    R1 --> D5[POST /scanner/apply/:id]
    D5 --> M3[Subscription.create]
  end

  subgraph CronFlow[Cron Jobs]
    J1[jobs/renewalChecker.js] --> N1[in-app Notification + email]
    J2[jobs/statusUpdater.js] --> S1a[Advance billing or expire]
    J3[jobs/notificationChecker.js] --> N2[budget/inactivity notifications (not started)]
  end
```

### Coupling/cohesion observations
- Controllers often mix “page composition” with business logic (example: dashboard trend building exists in `routes/viewRoutes.js`).
- Some business logic is centralized in services (`subscriptionService.js`), but budget logic is duplicated across:
  - `subscriptionService.checkBudgetAndAlert()`
  - `jobs/notificationChecker.js`
- OCR logic is spread across:
  - `routes/scannerRoutes.js` (upload)
  - `controllers/scannerController.js` (workflow)
  - `services/scannerService.js`
  - `utils/*` (OCR/parsing)

### Reliability / single points of failure
- **In-process cron**: if the Node process restarts, job schedules reset. If running behind multiple instances, cron duplicates can occur (not prevented with distributed locks).
- **notificationChecker gap**: inactivity notifications are currently not running because the job is not imported in `server.js`.

---

## 3) Feature Functionality Verification

Below are expected behaviors and “as implemented” checks grounded in code + templates.

### 3.1 Auth (register/login/logout/profile/change password)
**Expected**
- Register creates a user, hashes password, and routes to login.
- Login verifies email/password and role, then issues JWT cookie.
- Protected pages require valid token.
- Logout clears auth cookie.

**Implemented**
- Register/login/password hashing: `controllers/authController.js` + `models/User.js` pre-save hook.
- Token verification: `middleware/authMiddleware.js`.
- Cookie-based auth: `res.cookie('token', token, { httpOnly: true, sameSite: 'lax' ... })`.
- Role guard: login compares `user.role !== role` and rejects mismatch.

**Gaps / edge cases**
- **Logout uses GET** (`routes/authRoutes.js` `router.get('/logout')`): state change without CSRF defenses.
- **No password reset routes** exist, despite `sendPasswordResetEmail()` existing in `services/emailService.js`.

### 3.2 Subscriptions (CRUD, status toggle, usage logging, CSV export)
**Expected**
- Only the owning user can add/modify/delete their subscriptions.
- Status transitions reflect user intent.
- Usage logging boosts health score with daily cap.
- CSV export returns a full dataset for the user.

**Implemented**
- Ownership scoping: all mutations include `userId: req.user._id` either directly in controller or via service (`services/subscriptionService.updateSubscription()`).
- Usage logging endpoint: POST `/subscriptions/api/:id/usage` updates usage log and boosts health score once per calendar day.
- Export endpoint: GET `/subscriptions/export/csv` generates CSV from `Subscription.find({ userId })`.

**Notable edge cases**
- **No pagination/search** for subscription lists; `/subscriptions` always returns all matching subscriptions.
- CSV export may be susceptible to spreadsheet formula injection if fields begin with `=`, `+`, `-`, or `@` (not sanitized).

### 3.3 Dashboard insights (renewals, money saved, trend)
**Expected**
- Show upcoming renewals in next 7 days.
- Show budget status against user budgetLimit.
- Show 6-month spending trend.

**Implemented**
- Renewals: computed in `routes/viewRoutes.js` `/dashboard`.
- Spending trend: allocated monthly costs by active window for each subscription (`Subscription.find({ userId })` in view route).
- Budget: budgetPct computed vs `req.user.budgetLimit`.

**Edge cases**
- Trend month computation currently relies on subscription start and “not expired” checks; paused/cancelled handling is “not Expired” and may include items you visually treat as inactive.

### 3.4 Notifications (bell dropdown, notifications page, mark read)
**Expected**
- Bell dropdown shows latest notifications + unread count.
- Mark read updates state server-side and UI updates promptly.

**Implemented**
- AJAX endpoint: GET `/notifications/data` in `notificationController.js`.
- Full page: GET `/notifications` renders `views/user/notifications.ejs`.
- Mark one read: POST `/notifications/read/:id`.
- Mark all read: POST `/notifications/read-all`.

**Critical security issue**
- XSS risk: `views/partials/topbar.ejs` builds HTML via `listEl.innerHTML = notifications.map(...)` with `${n.title}` and `${n.message}` inserted directly.
- Since `n.title/n.message` originate from subscription/scanned inputs, an attacker can store HTML/JS and have it executed when another user loads the page (or the same user triggers it).

### 3.5 Scanner (upload -> OCR -> review -> apply -> delete)
**Expected**
- Users upload a file (PDF/image); server extracts fields.
- Users confirm extracted details to create a subscription.

**Implemented**
- Upload: `routes/scannerRoutes.js` uses multer memory storage.
- Extraction: `controllers/scannerController.js` -> `services/scannerService.js` -> `utils/ocrExtractor.js` + `utils/receiptParser.js`.
- Review page: `views/user/scanner-review.ejs`.
- Apply: `POST /scanner/apply/:id` creates `Subscription` with extracted fields and sets health score.
- Delete scan record: POST `/scanner/delete/:id`.

**Gaps / mismatch**
- The scanner UI (`scanner-review.ejs`) includes messaging about “OpenAI API keys/quota” and checks for error messages like `OPENAI_API_KEY`, but the current OCR pipeline is local/offline. Those template branches likely never happen.

### 3.6 Admin (dashboard, user mgmt, plans, all subscriptions, recommendations)
**Expected**
- Only admins can access `/admin/*`.
- Admin can create/update plans and toggle featured/active flags.
- Admin can view all subscriptions with ownership info.

**Implemented**
- Authorization: `adminRoutes.js` uses `router.use(verifyToken, requireAdmin)`.
- Admin controllers: `controllers/adminController.js`.

**Edge cases**
- Admin plan edit UI uses inline JS with values injected into string literals. If plan fields include special characters, there is a potential for JS injection if not robustly escaped (less severe than stored XSS in the notification dropdown, but still a risk).

---

## 4) Performance and Scalability Review

### Bottlenecks
- **OCR is synchronous and CPU-heavy**:
  - `multer` loads into memory,
  - `pdf2pic` conversion + `sharp` preprocessing + `tesseract.js` OCR all run inside the request.
- **Cron runs inside app process**:
  - `jobs/renewalChecker.js` loops over all active subscriptions each day.
  - `jobs/statusUpdater.js` loops and saves each overdue subscription individually (could be optimized).

### Query patterns
- Many pages load all data without pagination:
  - subscriptions list has no page/limit,
  - admin `/admin/subscriptions` loads all subscriptions and populates user info,
  - notifications API supports `limit` but the data composition in dropdown loads “latest 10” per open.

### Concrete optimization ideas
- Add pagination and server-side filtering for:
  - `/subscriptions` list,
  - `/admin/subscriptions`,
  - notifications dropdown (it already does “latest 10”; ensure consistent indexing).
- OCR offload:
  - queue OCR tasks and store `ScannedDocument.status = pending/reviewed` asynchronously,
  - return job status to the UI.
- Optimize statusUpdater:
  - use bulk updates where possible instead of per-document `save()`.

### Expected gains (qualitative)
- Pagination reduces DB load and response payload sizes substantially.
- OCR queue improves concurrency and prevents request timeouts under load.
- Bulk updates reduce job runtime and lower memory overhead.

---

## 5) Security and Compliance Assessment (General Best Practices / OWASP-Style)

### AuthN/AuthZ inventory
- JWT cookie + verification: `middleware/authMiddleware.js`
- Role gating for admin: `middleware/roleMiddleware.js`
- Rate limiting:
  - login/register: `authLimiter`
  - general `/api/` limiter: `apiLimiter`
- Upload constraints:
  - multer memory storage
  - file size limit: 10 MB
  - MIME allowlist for PDF/images

### High-severity vulnerabilities / misconfigurations
1. **Stored/DOM XSS via notifications dropdown**
   - `views/partials/topbar.ejs` uses `innerHTML` and interpolates `n.title`/`n.message` directly.
   - Notification content comes from user-controlled strings (subscription serviceName/notes extracted from scanner).
2. **CSRF missing**
   - Cookie auth + state-changing endpoints without CSRF tokens.
   - State changes include: add/edit/delete subscription, scanner apply/delete, mark notifications read, and logout (GET).
3. **No security headers**
   - No `helmet` setup, increasing exposure to clickjacking, MIME sniffing, etc.
4. **Potential email spam**
   - Deduplication currently prevents some in-app duplicates but does not strictly prevent repeated email sends.
5. **CORS credentials risk**
   - If `FRONTEND_URL` is unset, `origin='*'` + `credentials: true` can break legitimate cookie-based API calls and cause inconsistent behavior.

### Remediation steps and verification tests (prioritized)
1. XSS mitigation
   - Replace `innerHTML` assembly with safe DOM APIs or sanitize strings before injecting.
   - Verification test: store a subscription name containing `<img src=x onerror=alert(1)>` and confirm it renders as text in notifications dropdown.
2. CSRF mitigation
   - Add CSRF tokens for all state-changing routes.
   - Verification test: attempt cross-site POST without CSRF token and confirm 403.
3. Security headers
   - Add `helmet` with conservative defaults.
   - Optionally add CSP once XSS is fixed.
4. Email dedupe
   - Tie email sends to the same dedupe mechanism used for in-app notifications (or implement “sentAt” tracking per user+subscription+day).
5. Upload hardening
   - Add rate limiting for scanner upload endpoints.
   - Add server-side OCR size/time guards (time limits, page limits).
   - Consider moving OCR to a job queue.

---

## 6) Quality Assurance and Test Coverage Analysis

### Current state
- No Jest/Mocha/Vitest files or test directories found in the workspace.
- No CI workflow files (e.g., `.github/workflows`) found via glob search.

### Test strategy recommendation
- Unit tests (fast):
  - `services/subscriptionService.js` ownership scoping and health score logic,
  - `services/healthScore.js` scoring boundaries,
  - `utils/receiptParser.js` extraction robustness.
- Integration tests (server + DB in a test env):
  - auth flows (login success/failure, expired tokens),
  - authorization (non-admin cannot hit `/admin/*`),
  - mutation endpoints enforce `userId` ownership.
- E2E tests (browser automation optional):
  - add subscription -> mark used -> verify UI changes,
  - notifications: mark read -> badge count decreases.

### CI gating rules
- Require:
  - lint + typecheck (if later added),
  - unit/integration test pass,
  - security checks (at minimum dependency vulnerability scan).

---

## 7) Data Integrity and Storage Evaluation

### Schema/index review
- `Subscription`:
  - has compound index `{ userId: 1, nextBillingDate: 1 }`.
  - Filters used frequently include `status`, `category`.
  - Consider adding indexes to match query patterns.
- `Notification`:
  - index exists for unread+createdAt ordering.
  - No TTL/retention strategy for notification history.
- `ScannedDocument`:
  - index on `userId` only.
  - Scanner history likely needs index on `{ userId, createdAt }` and/or `{ userId, status }`.

### Retention/backups
- No TTL policies found for:
  - `Notification`,
  - `ScannedDocument`.
- Backup/recovery procedures are not described in repo files (only DB connection/util scripts exist).

### Migration plan recommendation
- Add indexes incrementally based on observed query patterns:
  - notifications feed ordering,
  - scanner history filtering,
  - admin subscriptions browsing.
- Add retention policies if required:
  - notifications TTL (e.g., 90 days),
  - scanned documents TTL (e.g., 30-180 days).

---

## 8) DevOps, CI/CD and Release Process Review

### Current state
- `package.json` has only runtime scripts (`start`, `dev`) and DB scripts (`seed`, `clean:db`).
- No Dockerfile / docker-compose detected.
- No CI workflows detected in `.github/workflows`.

### Operational risks
- Cron jobs and OCR require host environment stability.
- PDF conversion depends on host OS binaries (GraphicsMagick/Ghostscript).

### Recommendations
- Add CI:
  - run unit tests,
  - run a minimal security scan (dependency audit),
  - build artifacts check (if later split frontend).
- Add environment parity:
  - provide documented Docker setup or at least a setup script for OCR dependencies.
- Observability:
  - structured logs in job runners,
  - metrics for OCR queue/job duration (if queued),
  - alerting on cron failures.

---

## 9) Maintainability and Code Health Inspection

### Hotspots / duplication
- Budget logic duplication:
  - `services/subscriptionService.checkBudgetAndAlert()`
  - `jobs/notificationChecker.js`
- Mixed responsibilities:
  - Some complex computations live in view routes (`routes/viewRoutes.js` dashboard trend building).

### Technical debt indicators
- Missing password reset endpoints despite email template support.
- Unscheduled job (`jobs/notificationChecker.js` not imported by `server.js`).
- No automated tests.
- Potential XSS risk due to direct HTML injection in `topbar.ejs`.

### Refactoring priorities
- Consolidate budget alert logic behind a single service API.
- Extract dashboard analytics computations into service functions.
- Centralize “notification creation + dedupe + email send decision”.

---

## 10) Roadmap Alignment and Risk Mitigation Plan

### Roadmap alignment (from README)
- README references future work like password reset, CSV export, pagination, search, helmet/morgan, and performance improvements.
- Current audit confirms multiple items are either incomplete or missing:
  - password reset flow not implemented,
  - no pagination/search for subscriptions,
  - helmet not added,
  - inactivity notifications job not started.

### Prioritized risk register (likelihood/impact)
1. **XSS in notifications** (High impact / High likelihood)
2. **CSRF missing** (High impact / Medium-High likelihood)
3. **Inactivity notifications not running** (Medium impact / High likelihood)
4. **Email spam risk** (Medium impact / Medium likelihood)
5. **OCR performance and ops fragility** (Medium impact / Medium likelihood)
6. **No tests/CI** (High impact for future changes / High likelihood)

### Mitigation plan (success criteria)
1. Fix notifications XSS
   - Success: malicious payload stored in subscription/scanned fields renders safely as text.
2. Add CSRF protection for cookie-auth endpoints
   - Success: cross-site requests fail with CSRF error; same-site workflows remain functional.
3. Start inactivity notification job
   - Success: `jobs/notificationChecker.js` runs (verify via logs + created notifications).
4. Reduce email duplication
   - Success: for one user+subscription+day, email count does not exceed policy.
5. Add test scaffolding + CI
   - Success: unit tests cover core service logic; CI blocks merge on failures.

---

## Appendix: Key Evidence Anchors (files)
- App entry: `server.js`
- Auth:
  - `controllers/authController.js`
  - `middleware/authMiddleware.js`
  - `routes/authRoutes.js`
- Notifications:
  - `routes/notificationRoutes.js`
  - `controllers/notificationController.js`
  - `services/notificationService.js`
  - `jobs/renewalChecker.js`
  - `jobs/notificationChecker.js` (exists, not started)
  - `views/partials/topbar.ejs` (XSS risk)
- Scanner/OCR:
  - `routes/scannerRoutes.js`
  - `controllers/scannerController.js`
  - `services/scannerService.js`
  - `utils/pdfToImage.js`, `utils/ocrExtractor.js`, `utils/receiptParser.js`
- Subscriptions:
  - `routes/subscriptionRoutes.js`
  - `controllers/subscriptionController.js`
  - `services/subscriptionService.js`
- Data models:
  - `models/User.js`, `models/Plan.js`, `models/Subscription.js`
  - `models/Notification.js`, `models/ScannedDocument.js`
- DB and env:
  - `config/db.js`
  - `.env.example`

