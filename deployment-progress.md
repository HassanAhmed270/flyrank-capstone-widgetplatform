# FlyRank Capstone — Deployment Progress

## Purpose

Continuation state for `HassanAhmed270/flyrank-capstone-widgetplatform`.

Local project: `D:\FlyRankBackend\flyrank-capstone-widgetplatform`
API: `http://localhost:3000`
Test origin: `http://localhost:5500`

**Rule:** Inspect the current repository first. Do not redo completed work unless a regression is found.

---

# 1. Capstone Goal

```text
Owner creates widget
→ Embed widget
→ Visitor submits
→ Validate/protect
→ Geo enrichment
→ Persist
→ Promo + background notification
→ Dashboard/analytics
```

Acceptance areas:

* CORS
* validation/payload limits
* rate limiting
* honeypot
* geo fallback/degradation
* persistence
* tenant isolation
* background jobs
* widget delivery/caching
* dashboard/analytics
* idempotency
* documentation/evidence

---

# 2. Current Position

**Gaps 1–11: PASS**

**Current:** Final packaging and submission readiness

Gap numbers are continuation labels, not fixed defect counts.

---

# 3. Completed Gaps

| Gap | Area                                         | Status |
| --- | -------------------------------------------- | ------ |
| 1   | Initial requirements/security work           | PASS   |
| 2   | Public submission hardening                  | PASS   |
| 3   | SQLite persistence/transaction compatibility | PASS   |
| 4   | Geo fallback + graceful degradation          | PASS   |
| 5   | Rate limiting / 429                          | PASS   |
| 6   | Honeypot protection                          | PASS   |
| 7   | Background notification/retry/failure        | PASS   |
| 8   | Multi-tenant isolation                       | PASS   |
| 9   | Final backend verification / documentation   | PASS   |
| 10  | Widget delivery, caching, second-origin flow | PASS   |
| 11  | Idempotent active-promo reuse                | PASS   |

Do not redo Gaps 1–8 unless later changes cause regression.

### Key completed evidence

**Gap 5**

```text
5 requests / 60 seconds
→ rate-limit headers
→ burst exceeds limit
→ HTTP 429
```

**Gap 6**

```text
honeypot filled
→ HTTP 200 generic response
→ no submission
→ no promo
```

**Gap 7**

```text
submission
→ persistence
→ promo
→ background job
→ 3 attempts
→ permanent failure
→ submission remains successful
```

**Gap 8**

```text
Tenant A owns Widget 1
Tenant B GET/PUT/DELETE Widget 1
→ Widget not found
Tenant A still accesses Widget 1
→ 200
```

Geo:

```text
Provider A fails → Provider B succeeds
Both fail → null geo → submission continues
```

---

# 4. Important Existing Implementation

### Submission

`src/services/submission.service.js`

Handles:

* widget validation
* active widget check
* honeypot
* email validation/normalization
* existing active-promo check
* geo enrichment
* promo generation
* SQLite persistence
* background notification queue

Existing duplicate behavior:

```text
same widget + same email
→ existing active promo returned
```

This may need one final idempotency proof.

### Widget routes

`src/routes/widget.routes.js`

Existing routes:

```text
GET  /api/widgets/:id/config       public
GET  /api/widgets/owner            protected
GET  /api/widgets/:widgetId/stats protected
GET  /api/widgets/:widgetId/analytics protected

POST /api/widgets/                 protected
GET  /api/widgets/                 protected
GET  /api/widgets/:id              protected
PUT  /api/widgets/:id              protected
DELETE /api/widgets/:id            protected
```

### Server

`src/server.js`

Already includes:

* CORS
* JSON 10 KB limit
* routes
* 413 oversized-body handling
* invalid JSON → 400
* CORS rejection → 403
* graceful shutdown
* background worker startup

---

# 5. Final Verification — Completed

## Gap 10

Verified on 2026-08-28:

```text
GET /widget.v1.js
→ 200 OK
→ Cache-Control: public, max-age=31536000, immutable

GET /api/widgets/1/config
→ 200 OK
→ Cache-Control: public, max-age=60

http://localhost:5500
→ widget rendered
→ visitor submission succeeded
→ promo SAVE-M7DJKP displayed
→ dashboard confirmed the new submission
```

## Gap 11

Previously verified idempotent active-promo reuse:

```text
same widget + same email
→ existing active promo found
→ existing promo returned
→ no unnecessary duplicate active promo
```

## Final security/compliance

Verified documentation and repository hygiene include `.env.example`, `.gitignore`, owner authentication, tenant isolation, validation, rate limiting, honeypot protection, geo fallback, persistence, background retries, dashboard/analytics, and public widget delivery.

# 6. Known DB State

Current known user/widget data may change after DB reset.

Known previous state:

```text
User 1: hassaanuser@gmail.com
User 2: gap8-tenant-b-20260828180000@example.com

Widget 1:
owner_id = 1
title = Want 10% OFF?
```

Gap 7 previously produced job:

```text
id = 7
type = promo-notification
status = failed
attempts = 3
max_attempts = 3
```

**Do not assume IDs remain unchanged. Discover them before testing.**

---

# 7. Testing Workflow

For every remaining item:

```text
1. Inspect repository
2. Identify actual implementation
3. Change code only if required
4. Restart server if needed
5. Run deterministic test
6. Verify HTTP
7. Verify DB where relevant
8. Record evidence
9. Continue
```

No gold-plating.

---

# 8. Git / Final State

Before submission:

```text
git status
git log --oneline
```

Ensure:

* main remains runnable
* no `.env`
* no secrets/tokens/passwords
* no unnecessary temporary files
* documentation reflects actual tests

---

# 9. Final State

```text
Gaps 1–11 complete
Final verification complete
Documentation updated
Ready for capstone submission
```
