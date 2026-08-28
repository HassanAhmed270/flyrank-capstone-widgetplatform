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
```

**Next:**

```text
Gap 6 — Honeypot proof
```

Planned remaining work:

```text
Gap 6 — Honeypot proof
Gap 7 — Background-job complete HTTP + DB evidence
Gap 8 — Tenant isolation + second-origin widget verification
Gap 9 — Final compliance/evidence/documentation
```

Gap numbers are continuation labels, not fixed defect counts. Combine/split if repository inspection warrants it.

---

# 3. Completed Gaps

## Gap 1

**PASS**

Completed before this continuation state.

Do not redo unless a regression is discovered.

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

# 4. Gap 5 — Rate Limiting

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

The actual burst test was completed and the limiter produced the required:

```text
HTTP 429 Too Many Requests
```

Therefore Gap 5 is complete.

**Do not repeat the rate-limit investigation unless a later regression appears.**

---

# 5. Confirmed Submission Protections

Public endpoint:

```text
POST /api/submissions/1
```

Valid cross-origin submission:

```text
Origin: http://localhost:5500
HTTP 201 Created
Access-Control-Allow-Origin: http://localhost:5500
```

**PASS**

Malformed JSON:

```text
HTTP 400
Invalid JSON payload
```

**PASS**

Oversized JSON:

```text
HTTP 413
Request payload is too large
```

**PASS**

---

# 6. Gap 6 — Honeypot

**CURRENT TASK**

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

Test:

```json
{
  "email": "bot-test@example.com",
  "website": "http://spam.example"
}
```

Required proof:

```text
honeypot filled
      ↓
HTTP 200 generic response
      ↓
no legitimate submission stored
```

Verify storage using the database or owner submission endpoint.

If proven, mark Gap 6 **PASS** and continue to Gap 7.

---

# 7. Gap 7 — Background Notification Jobs

**STATUS: IMPLEMENTED / FINAL EVIDENCE NEEDED**

Main files:

```text
src/services/job.service.js
src/services/submission.service.js
```

Worker starts with the server:

```text
Background job worker started
```

Successful jobs have been verified:

```text
[JOB X] promo-notification queued
[JOB X] promo-notification attempt 1/3
[JOB X] promo-notification completed successfully
```

Failure/retry behavior was also verified.

Job 6:

```text
status: failed
attempts: 3
max_attempts: 3
last_error: Forced notification failure for testing
```

Server output confirmed:

```text
attempt 1/3
retrying
attempt 2/3
retrying
attempt 3/3
permanently failed
```

This proves:

* persistence
* worker processing
* retries
* maximum attempts
* permanent failure state
* failure alert

Remaining proof:

```text
successful HTTP submission
        ↓
submission persisted
        ↓
notification job queued
        ↓
job independently completes/fails
```

The main request must not depend on notification success.

---

# 8. Submission Service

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

This provides partial idempotency; explicit proof remains needed.

---

# 9. Routes / Controller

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
spam            → 200 generic response
existing promo  → 200
new submission  → 201
known errors    → appropriate status
```

---

# 10. Known Database/Test State

Known widget:

```text
id   owner_id   title             active
1    1          Want 10% OFF?     1
```

Background jobs have been created and tested, including successful Jobs 1–5 and failed Job 6.

---

# 11. Tenant Isolation

**STATUS: PROOF NEEDED**

Must prove backend enforcement of:

```text
Tenant A cannot read Tenant B widgets.
Tenant A cannot modify Tenant B widgets.
Tenant A cannot read Tenant B submissions.
```

Inspect backend owner/tenant conditions and perform actual cross-tenant requests.

Do not rely on frontend restrictions.

---

# 12. Widget / Second-Origin Flow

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

Verify:

* widget script endpoint
* versioning
* public configuration
* cache headers
* embed snippet
* rendering on second origin
* successful submission
* CORS

Prefer browser verification over curl alone.

---

# 13. Dashboard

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

---

# 14. Idempotency

**STATUS: PROOF NEEDED**

Current behavior reuses an active promo for the same widget/email.

Prove:

```text
same widget + same email
        ↓
existing active promo
        ↓
same promo returned
        ↓
no unintended duplicate active promo
```

---

# 15. Architecture / Security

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

If AI is used, verify required AI usage/cost tracking and budget controls.

---

# 16. Required Final Files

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

`BUILDLOG.md` must record AI assistance, mistakes, debugging decisions, and significant changes.

---

# 17. Git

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

---

# 18. Current Status

| Requirement                     | Status             |
| ------------------------------- | ------------------ |
| Valid cross-origin submission   | PASS               |
| CORS                            | PASS               |
| Submission persistence          | PASS               |
| Promo generation                | PASS               |
| Malformed JSON → 400            | PASS               |
| Oversized payload → 413         | PASS               |
| Rate-limit middleware           | PASS               |
| Actual rate burst → 429         | **PASS**           |
| Honeypot implementation         | IMPLEMENTED        |
| Honeypot storage proof          | **NEXT**           |
| Provider A → B fallback         | PASS               |
| Both geo providers down         | PASS               |
| Geo graceful degradation        | PASS               |
| Background job                  | PASS               |
| Background retry/failure        | PASS               |
| Job 6 DB failure state          | PASS               |
| HTTP + background-job isolation | EVIDENCE NEEDED    |
| Tenant isolation                | PROOF NEEDED       |
| Dashboard visibility            | FINAL VERIFICATION |
| Widget second-origin flow       | FINAL VERIFICATION |
| Widget caching/versioning       | FINAL VERIFICATION |
| Idempotency                     | PROOF NEEDED       |
| Documentation                   | FINAL VERIFICATION |
| EVIDENCE.md                     | NEEDS COMPLETION   |
| BUILDLOG.md                     | NEEDS COMPLETION   |
| capstone.yaml                   | FINAL VERIFICATION |

---

# 19. Testing Rule

For each remaining requirement:

1. Inspect implementation.
2. Change code only if necessary.
3. Restart server when required.
4. Run deterministic test.
5. Verify HTTP behavior.
6. Verify DB behavior where applicable.
7. Record evidence.
8. Move to the next gap.

Do not redo completed gaps or gold-plate.

Goal:

> Fully working + resilient + demonstrably compliant + ready for submission.

---

# 20. Exact Continuation Point

**Gap 5 is COMPLETE.**

The next session must start here:

```text
Gap 6 — Honeypot proof
```

Immediate action:

```text
POST /api/submissions/1
```

with:

```json
{
  "email": "bot-test@example.com",
  "website": "http://spam.example"
}
```

Then verify:

```text
HTTP 200
+
generic success response
+
no legitimate submission stored
```

If confirmed:

```text
Gap 6 — PASS
```

Then continue directly to:

```text
Gap 7 — Background-job complete HTTP + DB evidence
```

**Do not restart from Gap 1, Gap 2, Gap 3, Gap 4, or Gap 5.**
