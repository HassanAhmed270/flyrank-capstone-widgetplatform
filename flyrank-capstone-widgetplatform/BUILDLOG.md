# FlyRank Capstone — Build Log

## Project

**Embeddable Promo Widget & Lead-Capture Platform**

Repository:

```text
HassanAhmed270/flyrank-capstone-widgetplatform
```

Local development directory:

```text
D:\FlyRankBackend\flyrank-capstone-widgetplatform
```

API:

```text
http://localhost:3000
```

Development test origin:

```text
http://localhost:5500
```

---

# Development Approach

The project was developed incrementally.

The implementation was repeatedly tested against the running API and SQLite database instead of assuming that code inspection alone proved correctness.

The hardening process focused on:

```text
validation
CORS
payload limits
rate limiting
spam protection
geo resilience
persistence
tenant isolation
background processing
retry behavior
dashboard visibility
analytics
idempotency
```

---

# Gap 1 — Initial Backend Foundation

Status:

```text
PASS
```

The initial backend structure and core API functionality were established.

---

# Gap 2 — Public Submission Hardening

Status:

```text
PASS
```

The public submission path was hardened with:

* CORS
* validation
* email validation
* honeypot protection
* request-size protection
* rate limiting
* geo enrichment
* persistence
* promo generation
* background notification handling

Main service:

```text
src/services/submission.service.js
```

---

# Gap 3 — SQLite Persistence Compatibility

Status:

```text
PASS
```

An earlier implementation attempted to use an unsupported transaction API:

```javascript
db.transaction(...)
```

The implementation was changed to explicit SQLite transaction statements:

```text
BEGIN
INSERT submission
INSERT promo
COMMIT
```

with rollback handling when required.

This was an important compatibility correction because the actual SQLite implementation did not support the earlier transaction pattern as expected.

The explicit transaction approach was retained.

---

# Gap 4 — Geo Resilience

Status:

```text
PASS
```

The geolocation service was hardened to support provider fallback.

Normal failure path:

```text
Provider A
    ↓ failure
Provider B
```

Complete failure path:

```text
Provider A
    ↓ failure
Provider B
    ↓ failure
null geo
```

Verified result when Provider A failed:

```text
{
  country: "Pakistan",
  city: "Lahore",
  provider: "provider-b"
}
```

Verified result when both providers failed:

```text
{
  country: null,
  city: null,
  provider: null
}
```

Important decision:

Geolocation is secondary enrichment.

It must not prevent an otherwise valid submission from being persisted.

---

# Gap 5 — Rate Limiting

Status:

```text
PASS
```

The public submission endpoint was protected with a rate limiter configured for:

```text
5 requests / 60 seconds
```

The expected rate-limit headers were observed.

The actual burst test produced:

```text
HTTP 429 Too Many Requests
```

This confirmed that the middleware was not merely configured but actually enforcing the limit.

---

# Gap 6 — Honeypot Protection

Status:

```text
PASS
```

The submission service uses:

```text
website
```

as a honeypot field.

A populated honeypot is treated as spam.

The behavior was verified as:

```text
honeypot populated
        ↓
spam detected
        ↓
generic successful response
        ↓
no legitimate submission created
```

This protects the public endpoint without exposing an unnecessary public testing switch.

---

# Gap 7 — Background Notification Jobs

Status:

```text
PASS
```

Background notification processing was implemented independently from the HTTP submission request.

The worker starts with the server.

Successful jobs were observed completing normally.

Failure behavior was also deliberately tested.

A forced failure produced:

```text
attempt 1/3
retrying
attempt 2/3
retrying
attempt 3/3
permanently failed
```

The database recorded:

```text
status: failed
attempts: 3
max_attempts: 3
```

This demonstrated:

* job persistence
* worker processing
* retries
* maximum attempts
* permanent failure state
* notification failure isolation

---

# Gap 8 — Tenant Isolation

Status:

```text
PASS
```

A second test user was registered:

```text
gap8-tenant-b-20260828180000@example.com
```

The database showed:

```text
User 1 → hassaanuser@gmail.com
User 2 → gap8-tenant-b-20260828180000@example.com
```

Existing widget:

```text
Widget ID: 1
Owner ID: 1
```

Tenant B attempted to access Widget 1.

Result:

```text
Widget not found
```

Tenant B also attempted to update Widget 1.

Result:

```text
Widget not found
```

Tenant B also attempted to delete Widget 1.

Result:

```text
Widget not found
```

Tenant A could still access Widget 1 successfully.

This confirmed backend owner enforcement rather than relying on frontend restrictions.

---

# Gap 9 — Final Backend Verification and Documentation

Status:

```text
PASS
```

The final verification covered:

```text
authentication
dashboard
widget ownership
widget statistics
widget analytics
public widget configuration
submission persistence
promo generation
idempotent active promo reuse
CORS
payload limits
rate limiting
honeypot
geo fallback
background jobs
retry behavior
tenant isolation
```

Verified owner endpoints included:

```text
GET /api/widgets/owner
GET /api/widgets/1/stats
GET /api/widgets/1/analytics
GET /api/dashboard
```

All returned:

```text
HTTP 200 OK
```

for the authorized owner.

Tenant B was denied access to Tenant A's widget and submission records.

---

# Important Debugging Lessons

## 1. Route prefixes matter

The authentication routes are mounted at:

```text
/auth
```

not:

```text
/api/auth
```

Therefore:

```text
POST /auth/register
POST /auth/login
```

are correct.

An earlier test against:

```text
POST /api/auth/register
```

returned:

```text
Cannot POST /api/auth/register
```

This was a route-prefix issue rather than an authentication implementation failure.

---

## 2. A 404 can represent authorization enforcement

For owner-scoped resources, another tenant receiving:

```text
Widget not found
```

does not necessarily mean that the database record is missing.

The query intentionally combines:

```text
id
+
owner_id
```

Therefore a widget belonging to another tenant behaves as unavailable.

This prevents accidental disclosure of resource existence.

---

## 3. Secondary services must not break the primary flow

Geolocation and notifications are secondary operations.

The main submission should remain successful when:

```text
geo provider fails
```

or:

```text
notification fails
```

This led to the final separation between persistence and background notification processing.

---

## 4. Deterministic failure testing is valuable

The notification system includes a development-only configuration:

```text
NOTIFICATION_FORCE_FAILURE
```

This made it possible to prove retry and permanent-failure behavior without depending on an unreliable external failure.

The setting must remain disabled during normal operation.

---

# Repository Documentation Cleanup

The original documentation still described the project as:

```text
Phase 1 — Design
```

That no longer represented the actual state of the implementation.

The final documentation was updated to describe the completed backend and its real verification status.

Files maintained:

```text
README.md
EVIDENCE.md
BUILDLOG.md
capstone.yaml
.env.example
.gitignore
```

---

# Automated Test Limitation

The current `package.json` does not contain an automated Jest/Supertest suite.

Its current test command is:

```text
npm test
```

which intentionally exits with:

```text
Error: no test specified
```

Therefore the project does **not** claim automated test-suite coverage.

Instead, verification was performed through:

```text
PowerShell HTTP requests
server logs
SQLite database inspection
cross-tenant requests
deterministic failure conditions
```

This distinction is intentionally documented to keep the capstone evidence honest.

---

# AI-Assisted Development

AI assistance was used during development for:

* repository inspection
* debugging
* identifying implementation gaps
* designing deterministic verification steps
* reviewing backend behavior
* generating and refining test commands
* documentation
* identifying edge cases
* reasoning about failure isolation and tenant security

AI output was not treated as automatic proof.

Actual application behavior was verified by running the API and inspecting the resulting HTTP responses and database state.

---

# Final Engineering Outcome

The completed backend demonstrates:

```text
secure authentication
        ↓
owner-scoped resources
        ↓
protected public API
        ↓
validated submissions
        ↓
spam protection
        ↓
rate limiting
        ↓
resilient geo enrichment
        ↓
persistent promo generation
        ↓
background notification processing
        ↓
retry + permanent failure handling
        ↓
dashboard + analytics
```

The implementation is now considered complete for the planned capstone backend scope.

---

# Final Status

```text
Gap 1 — PASS
Gap 2 — PASS
Gap 3 — PASS
Gap 4 — PASS
Gap 5 — PASS
Gap 6 — PASS
Gap 7 — PASS
Gap 8 — PASS
Gap 9 — PASS
```

Final state:

```text
BACKEND CAPSTONE IMPLEMENTATION — COMPLETE
```


# Gap 10 — Widget Delivery, Caching & Second-Origin Flow

Status:

```text
PASS
```

The capstone's external-site path was completed with a versioned public runtime:

```text
public/widget.v1.js
```

The runtime loads public widget configuration, renders the form, submits to the public submission endpoint, and displays the returned promo code.

An owner-scoped endpoint generates the customer embed snippet:

```text
GET /api/widgets/:id/embed
```

The public runtime is served with:

```text
Cache-Control: public, max-age=31536000, immutable
```

The public configuration endpoint is served with:

```text
Cache-Control: public, max-age=60
```

Verification on 2026-08-28 used two local origins:

```text
API:       http://localhost:3000
Customer:  http://localhost:5500
```

The customer page successfully rendered the widget and generated promo code `SAVE-M7DJKP`. The corresponding submission was confirmed through the dashboard.

# Gap 11 — Idempotent Active Promo Reuse

Status:

```text
PASS
```

The submission service checks for an existing active promo for the same widget and normalized email before generating a new promo. When one exists, the existing submission/promo result is returned.

This was previously verified and recorded in `EVIDENCE.md`.

# Final Submission Readiness

The minimum capstone core is covered: authenticated widget management, tenant isolation, embed delivery, cached public configuration, public cross-origin submission, validation, abuse protection, geo fallback/degradation, persistence, safe side effects, dashboard/analytics, and idempotent promo reuse.

The project remains intentionally scoped as a local backend capstone. No real domain, CDN, production SMTP account, or paid service is required.

Final status:

```text
GAPS 1–11 — COMPLETE
CAPSTONE — READY FOR SUBMISSION
```
