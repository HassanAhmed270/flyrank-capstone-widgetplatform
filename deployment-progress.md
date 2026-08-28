# FlyRank Capstone — Deployment Progress

## Purpose

Continuation state for the FlyRank Backend Track Capstone:

**Embeddable Widget & Lead-Capture Platform**

Repository: `HassanAhmed270/flyrank-capstone-widgetplatform`

Local project: `D:\FlyRankBackend\flyrank-capstone-widgetplatform`

API: `http://localhost:3000`

Test origin: `http://localhost:5500`

**Instruction:** Do not redo completed work. Inspect the current repository state and continue from the current gap.

---

# 1. Capstone Goal

Core flow:

```text
Owner creates widget
      ↓
Widget embedded on customer origin
      ↓
Visitor submits
      ↓
Public API validation/protection
      ↓
Geo enrichment
      ↓
Persistence
      ↓
Promo + background notification
      ↓
Owner dashboard/analytics
```

Acceptance areas:

* CORS
* validation
* payload limits
* rate limiting
* spam protection
* geo fallback
* graceful degradation
* persistence
* tenant isolation
* background jobs
* documentation/evidence

---

# 2. Current Position

Completed:

```text
Gap 1 — PASS
Gap 2 — PASS
Gap 3 — PASS
Gap 4 — PASS
Gap 5 — PASS
Gap 6 — PASS
Gap 7 — PASS
Gap 8 — PASS
```

**Next:**

```text
Gap 9 — Final compliance / evidence / remaining verification
```

Planned remaining areas should be determined from the current repository after inspection.

Potential remaining areas:

```text
Widget second-origin / embed flow
Widget script/config/caching/versioning
Dashboard verification
Idempotency proof
Final security/compliance review
README.md
EVIDENCE.md
BUILDLOG.md
capstone.yaml
.env.example
.gitignore
Final test/evidence pass
```

Gap numbers are continuation labels, not fixed defect counts. Combine/split if repository inspection warrants it.

**Do not redo Gaps 1–8 unless a regression is discovered.**

---

# 3. Completed Gaps

## Gap 1

**PASS**

Completed before this continuation state.

Do not redo unless a regression is discovered.

---

## Gap 2 — Public Submission Hardening

**PASS**

Public submission path includes:

* CORS
* widget validation
* email validation
* honeypot
* request-size protection
* rate limiting
* geo enrichment
* persistence
* promo generation
* notification isolation

Main service:

```text
src/services/submission.service.js
```

---

## Gap 3 — SQLite Persistence Compatibility

**PASS**

An earlier failure came from unsupported:

```js
db.transaction(...)
```

The service now uses explicit SQLite transaction statements:

```text
BEGIN
INSERT submission
INSERT promo
COMMIT
```

with rollback on failure.

**Do not reintroduce `db.transaction()` unless the database implementation changes.**

---

## Gap 4 — Geo Resilience

**PASS**

Main file:

```text
src/services/geo.service.js
```

Provider flow:

```text
Provider A
   ↓ failure
Provider B
   ↓ failure
null geo
```

Deterministic tests:

```text
FAIL-A → Provider B succeeds

FAIL-ALL → null geo
```

Verified:

```text
FAIL-A

{ country: 'Pakistan', city: 'Lahore', provider: 'provider-b' }
```

and:

```text
FAIL-ALL

{ country: null, city: null, provider: null }
```

Geo failure must never fail a valid submission.

Do not expose public controls solely to force provider failures.

---

## Gap 5 — Rate Limiting

**PASS**

Rate limiter is configured for:

```text
5 requests / 60 seconds
```

Headers were confirmed:

```text
RateLimit-Policy
RateLimit-Limit
RateLimit-Remaining
RateLimit-Reset
```

The actual burst test produced:

```text
HTTP 429 Too Many Requests
```

Therefore Gap 5 is complete.

**Do not repeat the rate-limit investigation unless a later regression appears.**

---

# 4. Gap 6 — Honeypot

**PASS**

Implementation exists in:

```text
src/services/submission.service.js
```

Honeypot field:

```text
website
```

A non-empty value produces:

```js
{ spam: true }
```

and the controller returns a generic HTTP 200 response.

Tested with a honeypot-filled submission.

The actual HTTP result was:

```text
HTTP 200 OK

{"message":"Submission received successfully"}
```

Database verification was then performed using the exact honeypot email.

Result:

```text
SUBMISSIONS FOR HONEYPOT EMAIL:
empty

PROMO CODES LINKED TO HONEYPOT EMAIL:
empty
```

This proves:

```text
honeypot filled
      ↓
HTTP 200 generic response
      ↓
no submission persisted
      ↓
no promo code generated
```

**Gap 6 — PASS**

Do not repeat unless a regression is discovered.

---

# 5. Gap 7 — Background Notification Jobs

**PASS**

Main files:

```text
src/services/job.service.js
src/services/submission.service.js
src/services/notification.service.js
```

Worker starts with the server.

Successful jobs were previously verified.

Failure/retry behavior was verified with forced notification failure.

A complete Gap 7 test was performed using:

```text
email:
gap7-success-20260828174500@example.com
```

The submission was persisted:

```text
submission id: 12
widget_id: 1
owner_id: 1
email: gap7-success-20260828174500@example.com
```

Promo was persisted:

```text
promo id: 12
submission_id: 12
widget_id: 1
code: SAVE-C4U1FJ
discount_percentage: 10
```

Background job:

```text
id: 7
type: promo-notification
status: failed
attempts: 3
max_attempts: 3
last_error: Forced notification failure for testing
```

The job payload contained the same submission email and generated promo code.

This proves:

```text
HTTP submission
      ↓
submission persisted
      ↓
promo persisted
      ↓
notification job queued
      ↓
worker attempts notification
      ↓
3 attempts
      ↓
permanent failure
```

Most importantly, notification failure did **not** prevent the main submission/promo persistence.

Failure injection was confirmed to exist only as a controlled test mechanism:

```text
src/services/notification.service.js
```

Relevant environment control:

```text
NOTIFICATION_FORCE_FAILURE=true
```

Relevant error:

```text
Forced notification failure for testing
```

**Gap 7 — PASS**

Do not repeat the retry investigation unless a regression is discovered.

---

# 6. Submission Service

Main file:

```text
src/services/submission.service.js
```

`createSubmission(widgetId, data, ip)` handles:

* widget validation
* active widget lookup
* honeypot
* email validation/normalization
* existing active-promo detection
* geo enrichment
* promo generation
* atomic persistence
* background notification queueing

Existing active promo behavior:

```text
same widget + same email
        ↓
existing active promo returned
```

This provides partial idempotency.

Explicit idempotency proof remains a possible final verification item if required by the capstone acceptance criteria.

---

# 7. Routes / Controller

Submission routes:

```text
src/routes/submission.routes.js
```

Public:

```text
POST /api/submissions/:widgetId
```

Protected:

```text
GET /api/submissions/owner/summary

GET /api/submissions/owner

GET /api/submissions/owner/:id
```

Middleware order for public submission:

```text
rate limiter
    ↓
validation
    ↓
controller
```

Controller behavior:

```text
spam             → 200 generic response

existing promo   → 200

new submission   → 201

known errors     → appropriate status
```

---

# 8. Gap 8 — Tenant Isolation

**PASS**

Gap 8 proved backend tenant isolation using two separate authenticated users.

Tenant A:

```text
user id: 1
email: hassaanuser@gmail.com
```

Tenant B:

```text
user id: 2
email: gap8-tenant-b-20260828180000@example.com
```

Known widget:

```text
widget id: 1
owner_id: 1
title: Want 10% OFF?
active: 1
```

## Tenant B GET test

Request:

```text
GET /api/widgets/1
Authorization: Bearer <Tenant B token>
```

Result:

```text
{"message":"Widget not found"}
```

**PASS**

Tenant B could not access Tenant A's widget.

---

## Tenant B UPDATE test

Request:

```text
PUT /api/widgets/1
Authorization: Bearer <Tenant B token>
```

Result:

```text
{"message":"Widget not found"}
```

**PASS**

Tenant B could not modify Tenant A's widget.

---

## Tenant B DELETE test

Request:

```text
DELETE /api/widgets/1
Authorization: Bearer <Tenant B token>
```

Result:

```text
{"message":"Widget not found"}
```

**PASS**

Tenant B could not delete Tenant A's widget.

---

## Tenant A preservation test

After Tenant B's DELETE attempt:

```text
GET /api/widgets/1
Authorization: Bearer <Tenant A token>
```

Result:

```text
HTTP 200 OK
```

The widget remained available and belonged to:

```text
owner_id: 1
```

**PASS**

This proves the unauthorized DELETE did not affect the legitimate owner's resource.

---

## Database ownership proof

Final DB verification showed:

```text
USERS:

id   email
1    hassaanuser@gmail.com
2    gap8-tenant-b-20260828180000@example.com
```

and:

```text
WIDGET OWNERSHIP:

id   owner_id   title            active
1    1          Want 10% OFF?    1
```

Therefore:

```text
Tenant A owns widget 1
Tenant B is a different user
Tenant B cannot read widget 1
Tenant B cannot update widget 1
Tenant B cannot delete widget 1
Tenant A can still read widget 1
```

---

## Code-level isolation evidence

Repository inspection showed owner filtering throughout the relevant services.

Examples:

```text
src/services/widget.service.js
src/services/submission.service.js
src/services/promo.service.js
src/services/dashboard.service.js
```

Widget queries use owner-aware conditions such as:

```text
WHERE owner_id = ?
```

and widget-specific operations use conditions equivalent to:

```text
WHERE id = ?
AND owner_id = ?
```

Submission and dashboard queries similarly constrain records using owner identity.

**Gap 8 — PASS**

Do not redo tenant isolation unless a later change touches authorization/ownership logic.

---

# 9. Known Database/Test State

Known users:

```text
id 1
email hassaanuser@gmail.com

id 2
email gap8-tenant-b-20260828180000@example.com
```

Known widget:

```text
id        owner_id    title
1         1           Want 10% OFF?
```

Background jobs have been created and tested.

Known successful and failed notification jobs exist in the SQLite database.

Gap 7 test job:

```text
id: 7
type: promo-notification
status: failed
attempts: 3
max_attempts: 3
```

Do not assume database IDs remain identical after database reset/reseed. If testing against a fresh DB, discover current IDs first.

---

# 10. Widget / Second-Origin Flow

**STATUS: FINAL VERIFICATION NEEDED**

Verify actual browser flow:

```text
http://localhost:5500
        ↓
embedded widget
        ↓
http://localhost:3000
        ↓
POST /api/submissions/1
```

Inspect the current repository before assuming a widget script exists.

Verify:

* widget script endpoint, if implemented
* public configuration endpoint
* embed snippet
* versioning, if implemented
* cache headers
* rendering on a second origin
* successful submission
* CORS
* whether the widget is actually embeddable as required by the capstone

Existing public widget configuration route:

```text
GET /api/widgets/:id/config
```

Route file:

```text
src/routes/widget.routes.js
```

Do not invent or add an embed architecture merely because the checklist mentions it. First inspect the actual repository and capstone requirements.

Prefer browser verification where practical.

---

# 11. Dashboard

**STATUS: FINAL VERIFICATION NEEDED**

Verify:

* authentication
* owner-only visibility
* submission list
* pagination
* filters
* summary counts
* widget statistics
* geography breakdown
* frontend/backend consistency

Relevant services include:

```text
src/services/dashboard.service.js
src/services/submission.service.js
src/services/widget.service.js
```

Tenant isolation must remain intact while testing dashboard endpoints.

---

# 12. Idempotency

**STATUS: PROOF NEEDED IF REQUIRED**

Current implementation checks for an existing active promo for the same widget/email.

Expected behavior:

```text
same widget + same email
        ↓
existing active promo
        ↓
same promo returned
        ↓
no unintended duplicate active promo
```

If this is an acceptance requirement, perform one deterministic duplicate-submission test and verify both HTTP behavior and DB state.

Do not modify the implementation unless the test reveals an actual defect.

---

# 13. Architecture / Security

Maintain:

```text
database
   ↓
service
   ↓
controller
   ↓
route
```

Bad input should produce clean 4xx responses.

Secrets remain in environment variables.

Never commit:

```text
.env
API keys
SMTP credentials
tokens
passwords
```

`.env.example` must contain safe placeholders.

Review:

* authentication
* authorization
* tenant isolation
* CORS
* input validation
* payload limits
* rate limiting
* honeypot
* SQL parameterization
* secret handling
* error leakage
* production configuration

If AI is used, verify required AI usage/cost tracking and budget controls.

---

# 14. Required Final Files

Verify:

```text
README.md

capstone.yaml

EVIDENCE.md

BUILDLOG.md

.env.example

.gitignore
```

README must cover:

* purpose
* architecture
* setup/run
* seed/demo
* API
* limitations

`capstone.yaml` must contain evaluator-facing:

```yaml
run:
seed:
test:
base_url:
```

`EVIDENCE.md` must contain concrete proof for each acceptance requirement.

`BUILDLOG.md` must record:

* AI assistance
* mistakes
* debugging decisions
* significant changes
* important implementation decisions

Do not fabricate evidence. Only document tests actually performed.

---

# 15. Git

Keep `main` runnable.

Use meaningful commits such as:

```text
test: prove submission rate limiting

test: prove honeypot protection

test: prove geo provider fallback

test: prove notification failure tolerance

test: prove tenant isolation
```

Do not rewrite history unnecessarily.

Before final submission:

```text
git status
git log --oneline
```

Confirm there are no accidental secrets or temporary test files.

---

# 16. Current Status

| Requirement                                           | Status             |
| ----------------------------------------------------- | ------------------ |
| Valid cross-origin submission                         | PASS               |
| CORS                                                  | PASS               |
| Submission persistence                                | PASS               |
| Promo generation                                      | PASS               |
| Malformed JSON → 400                                  | PASS               |
| Oversized payload → 413                               | PASS               |
| Rate-limit middleware                                 | PASS               |
| Actual rate burst → 429                               | PASS               |
| Honeypot implementation                               | PASS               |
| Honeypot HTTP response                                | PASS               |
| Honeypot storage proof                                | PASS               |
| Provider A → B fallback                               | PASS               |
| Both geo providers down                               | PASS               |
| Geo graceful degradation                              | PASS               |
| Background job                                        | PASS               |
| Background retry/failure                              | PASS               |
| Job permanent-failure state                           | PASS               |
| Notification failure isolation                        | PASS               |
| Submission survives notification failure              | PASS               |
| Tenant A own widget access                            | PASS               |
| Tenant B cannot read Tenant A widget                  | PASS               |
| Tenant B cannot modify Tenant A widget                | PASS               |
| Tenant B cannot delete Tenant A widget                | PASS               |
| Tenant A resource preserved after unauthorized DELETE | PASS               |
| Widget second-origin flow                             | FINAL VERIFICATION |
| Widget caching/versioning                             | FINAL VERIFICATION |
| Dashboard visibility                                  | FINAL VERIFICATION |
| Idempotency                                           | PROOF NEEDED       |
| Documentation                                         | FINAL VERIFICATION |
| EVIDENCE.md                                           | NEEDS COMPLETION   |
| BUILDLOG.md                                           | NEEDS COMPLETION   |
| capstone.yaml                                         | FINAL VERIFICATION |
| Final security review                                 | PENDING            |

---

# 17. Testing Rule

For each remaining requirement:

1. Inspect implementation.
2. Change code only if necessary.
3. Restart server when required.
4. Run deterministic test.
5. Verify HTTP behavior.
6. Verify DB behavior where applicable.
7. Record evidence.
8. Move to the next gap.

Do not redo completed gaps.

Do not gold-plate.

Do not add functionality simply because it might be useful.

The goal is:

> Fully working + resilient + demonstrably compliant + ready for submission.

---

# 18. Exact Continuation Point

**Gaps 1–8 are COMPLETE.**

The next session must start at:

```text
Gap 9 — Final compliance / remaining verification
```

The first action must be **repository inspection**, not implementation.

Start by determining which of the following are actually implemented:

```text
1. Widget second-origin/embed flow
2. Public widget configuration
3. Widget script/versioning/caching
4. Dashboard endpoints/frontend
5. Idempotency behavior
6. Final documentation files
7. capstone.yaml
8. EVIDENCE.md
9. BUILDLOG.md
10. Final security/compliance requirements
```

Use the existing repository as the source of truth.

**Do not restart from Gap 1, Gap 2, Gap 3, Gap 4, Gap 5, Gap 6, Gap 7, or Gap 8.**

---

# 19. Important Test Evidence Already Proven

### Honeypot

```text
Filled honeypot
→ HTTP 200
→ generic success response
→ no submission
→ no promo
```

### Rate limiting

```text
5 requests / 60 seconds
→ rate-limit headers
→ burst exceeds limit
→ HTTP 429
```

### Geo fallback

```text
Provider A failure
→ Provider B
→ successful geo
```

and:

```text
Provider A failure
→ Provider B failure
→ null geo
→ submission continues
```

### Background notification

```text
Submission
→ DB persistence
→ promo persistence
→ job queued
→ notification attempts
→ 3 attempts
→ permanent failure
→ submission remains successful
```

### Tenant isolation

```text
Tenant A owns Widget 1

Tenant B GET Widget 1
→ Widget not found

Tenant B PUT Widget 1
→ Widget not found

Tenant B DELETE Widget 1
→ Widget not found

Tenant A GET Widget 1
→ 200 OK
```

These are completed evidence areas and should not be retested unless later code changes create a possible regression.
