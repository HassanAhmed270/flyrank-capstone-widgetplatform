# FlyRank Capstone — Deployment Progress

## Purpose

This file preserves the current implementation and testing state of the FlyRank Backend Track Capstone:

**Embeddable Widget & Lead-Capture Platform**

Repository:

`https://github.com/HassanAhmed270/flyrank-capstone-widgetplatform`

Use this document as the continuation point in another ChatGPT/Claude session.

**Important:** Do not redo completed work. First inspect the current repository state and continue from the remaining gaps.

---

# 1. Capstone Goal

The project is an embeddable widget and lead-capture platform.

Core flow:

1. Authenticated widget owner creates/manages widgets.
2. Platform generates an embeddable `<script>` snippet.
3. A customer website on a different origin loads the widget.
4. A visitor submits the widget.
5. Public API validates and protects the submission.
6. Submission is enriched with IP geolocation.
7. Valid submission is stored.
8. Promo/notification side effects happen safely.
9. Owner can view submissions and dashboard analytics.

The capstone specifically evaluates:

* CORS
* boundary validation
* oversized payload handling
* rate limiting
* spam protection
* geo fallback
* graceful degradation
* persistence
* tenant isolation
* safe side effects
* documentation/evidence

---

# 2. Current Repository

Repository:

`HassanAhmed270/flyrank-capstone-widgetplatform`

Current branch:

`main`

Local project directory:

`D:\FlyRankBackend\flyrank-capstone-widgetplatform`

API server:

`http://localhost:3000`

Customer/test origin:

`http://localhost:5500`

The different ports provide the required cross-origin environment.

---

# 3. Current Phase

Gap 2, Gap 3, and Gap 4 work has been completed and tested.

The project is now continuing through the remaining capstone acceptance gaps.

**Current next gap: Gap 5 — Rate limiting / actual 429 proof.**

Do not restart from earlier gaps.

---

# 4. Completed Gaps

## Gap 1

Completed before this continuation document.

Do not redo unless a later integration test reveals a regression.

---

## Gap 2 — Hardened Public Submission Path

Completed.

The public submission path now handles:

* CORS
* widget validation
* email validation
* honeypot
* oversized payloads
* rate limiting middleware
* geo enrichment
* persistence
* promo generation
* notification failure isolation

---

## Gap 3 — Submission persistence / notification resilience work

Completed.

The previous submission persistence problem was investigated using actual server logs and fixed against the SQLite API used by the project.

---

## Gap 4 — Geo resilience

**STATUS: PASS**

Gap 4 required deterministic proof of:

1. Provider A failure → Provider B fallback.
2. Both providers unavailable → submission continues without geo.

The geo service was updated so these cases can be tested deterministically.

Main file:

```text
src/services/geo.service.js
```

The service exposes:

```js
getGeoData(ip)
```

Normal provider order:

```text
Provider A
    ↓ failure
Provider B
    ↓ failure
null geo
```

Geo is non-critical.

A provider failure must never cause a valid submission to fail.

---

# 5. Gap 4 Deterministic Test Controls

The geo service contains internal deterministic test inputs.

## Provider A failure

Input:

```text
FAIL-A
```

Expected behavior:

```text
Provider A fails
        ↓
Provider B succeeds
```

Actual test:

```powershell
node -e "require('./src/services/geo.service').getGeoData('FAIL-A').then(console.log)"
```

Actual output:

```text
Geo Provider A failed: Provider A unavailable
{ country: 'Pakistan', city: 'Lahore', provider: 'provider-b' }
```

Confirmed:

* Provider A failure handled.
* Provider B fallback executed.
* Geo data returned.
* No exception escaped.

**PASS**

---

# 6. Gap 4 Both-Providers-Down Test

Input:

```text
FAIL-ALL
```

Expected:

```text
Provider A fails
        ↓
Provider B fails
        ↓
null geo result
        ↓
submission can continue
```

Actual test:

```powershell
node -e "require('./src/services/geo.service').getGeoData('FAIL-ALL').then(console.log)"
```

Actual output:

```text
Geo Provider A failed: Provider A unavailable
Geo Provider B failed: Provider B unavailable
Geo enrichment unavailable: all providers failed
{ country: null, city: null, provider: null }
```

Confirmed:

* Provider A failure handled.
* Provider B failure handled.
* No exception escaped.
* Geo service returned a safe null result.
* Submission layer can continue without geo.

**PASS**

---

# 7. Important Geo Design Rule

Do not add public HTTP parameters or headers that allow arbitrary clients to force geo-provider failures.

The deterministic failure controls are service-level testing controls.

Do not weaken the public API merely to make testing easier.

The production behavior remains:

```text
Valid submission
       ↓
Geo Provider A
       ↓ failure
Geo Provider B
       ↓ failure
No geo
       ↓
Submission still succeeds
```

---

# 8. Important Database Bug Already Fixed

Earlier valid submission attempts produced:

```text
HTTP/1.1 500 Internal Server Error
```

The actual server error was:

```text
TypeError: db.transaction is not a function
```

at:

```text
src/services/submission.service.js
```

The cause was an unsupported:

```js
db.transaction(...)
```

call.

The persistence implementation was corrected to use the SQLite database API actually available in this project.

**Do not reintroduce `db.transaction()` unless the database implementation itself is changed to support it.**

---

# 9. Submission Service

Main file:

```text
src/services/submission.service.js
```

Main function:

```js
createSubmission(widgetId, data, ip)
```

Current responsibilities:

## Widget validation

Widget ID must be a positive integer.

Invalid widget IDs return a 400-level error.

Inactive/nonexistent widgets return:

```text
404 Widget not found
```

## Honeypot

Public payload contains:

```text
website
```

A non-empty honeypot returns:

```js
{
  spam: true
}
```

The controller returns a generic successful response for spam.

Actual storage behavior still needs explicit proof.

---

## Email validation

Email is required and normalized:

```js
const cleanEmail = email.trim().toLowerCase();
```

Missing/invalid email produces a 400-level error.

---

## Active widget lookup

The service loads:

* widget ID
* owner ID
* discount percentage

from the active widget.

---

## Existing active promo

Before geo lookup, the service checks whether the same email already has an active promo for that widget.

This prevents unnecessary geo calls for duplicate active promo requests.

It also provides business-level idempotent behavior.

Actual idempotency behavior should still be explicitly tested/documented before final submission.

---

## Geo enrichment

The service calls:

```js
geoService.getGeoData(ip)
```

Geo errors are non-critical.

If the geo service itself throws unexpectedly, submission continues with null geo fields.

---

## Promo generation

Promo codes use:

```text
SAVE-XXXXXX
```

Uniqueness is checked before insertion.

---

## Persistence

Submission and promo are persisted using the project's supported SQLite API.

Submission stores:

* widget ID
* owner ID
* email
* IP
* country
* city
* geo provider

Promo is associated with the submission.

---

## Notification

Notification is performed after persistence.

Notification failure must not invalidate an already stored submission.

---

# 10. Controller

Main file:

```text
src/controllers/submission.controller.js
```

Current behavior:

```js
async function createSubmission(req, res) {
  try {
    const result =
      await submissionService.createSubmission(
        req.params.widgetId,
        req.body,
        req.ip
      );

    if (result.spam) {
      return res.status(200).json({
        message: "Submission received successfully"
      });
    }

    if (result.existingPromo) {
      return res.status(200).json({
        message:
          "An active promo code already exists for this email",
        promo: result
      });
    }

    return res.status(201).json({
      message: "Submission received successfully",
      promo: result
    });

  } catch (error) {
    console.error(error);

    return res.status(
      error.status || 500
    ).json({
      message: error.message
    });
  }
}
```

---

# 11. Confirmed Test — Valid Cross-Origin Submission

Command:

```powershell
curl.exe -i -X POST "http://localhost:3000/api/submissions/1" -H "Content-Type: application/json" -H "Origin: http://localhost:5500" --data-binary "@test-submission.json"
```

Confirmed result:

```text
HTTP/1.1 201 Created
Access-Control-Allow-Origin: http://localhost:5500
RateLimit-Policy: 5;w=60
RateLimit-Limit: 5
RateLimit-Remaining: 4
RateLimit-Reset: 60
```

Response included:

```json
{
  "message": "Submission received successfully",
  "promo": {
    "spam": false,
    "existingPromo": false,
    "submissionId": 3,
    "email": "gap2-test@example.com",
    "promoCode": "SAVE-12KYTS",
    "discountPercentage": 10,
    "maxUses": 2,
    "usedCount": 0
  }
}
```

Confirmed:

* Cross-origin request — PASS
* CORS header — PASS
* Successful 201 — PASS
* Persistence — PASS
* Promo generation — PASS
* Rate-limit middleware headers — PASS

---

# 12. Confirmed Test — Malformed JSON

Malformed JSON returns:

```text
HTTP/1.1 400 Bad Request
```

with:

```json
{
  "message": "Invalid JSON payload"
}
```

This is correct.

When testing with PowerShell, avoid unreliable inline JSON quoting.

Preferred method:

```powershell
--data-binary "@test-submission.json"
```

---

# 13. Confirmed Test — Oversized Payload

Oversized payload handling is confirmed.

A 20,000-character field produced:

```text
HTTP/1.1 413 Payload Too Large
```

with:

```json
{
  "message": "Request payload is too large"
}
```

Confirmed:

* oversized request rejected
* correct 413
* JSON response
* CORS retained
* no 500

**PASS**

---

# 14. Current Rate Limiting

Rate limiter is active.

Successful responses contain:

```text
RateLimit-Policy: 5;w=60
RateLimit-Limit: 5
RateLimit-Remaining: 4
RateLimit-Reset: 60
```

However:

**Actual `429 Too Many Requests` behavior has NOT yet been proven.**

This is the next task.

Do not modify the rate limiter before running the actual burst test.

---

# 15. NEXT — Gap 5: Rate Limiting

Objective:

Prove:

```text
rapid requests
      ↓
429 Too Many Requests
```

Then verify legitimate traffic becomes possible again after the limiter resets.

Use the actual public endpoint:

```text
POST /api/submissions/1
```

Use a valid test JSON file.

Run enough requests to exceed the configured:

```text
5 requests / 60 seconds
```

Record:

* status codes
* rate-limit headers
* exact 429 response
* reset behavior

Do not treat the presence of `RateLimit-*` headers as sufficient proof.

The acceptance requirement is the actual 429 behavior.

---

# 16. NEXT — Honeypot Proof

After rate limiting:

Submit:

```json
{
  "email": "bot-test@example.com",
  "website": "http://spam.example"
}
```

Expected:

```text
HTTP 200
```

with the generic success response.

Then verify the submission was **not stored as a legitimate submission**.

This must be proven using the database or owner submission endpoint.

The important requirement is:

```text
honeypot filled
      ↓
no legitimate submission created
```

---

# 17. NEXT — Notification / Background Job Resilience

The repository currently contains background notification processing.

A recent deterministic failure test produced:

```text
[JOB 1] promo-notification queued
[JOB 1] promo-notification attempt 1/3
[JOB 1] promo-notification failed: Notification email is invalid
[JOB 1] retrying in 1000ms
[JOB 1] promo-notification attempt 2/3
[JOB 1] promo-notification failed: Notification email is invalid
[JOB 1] retrying in 1000ms
[JOB 1] promo-notification attempt 3/3
[JOB 1] promo-notification failed: Notification email is invalid

============================================================
BACKGROUND JOB ALERT: JOB PERMANENTLY FAILED
============================================================
Job ID: 1
Job Type: promo-notification
Attempts: 3
Error: Notification email is invalid
The main request has already completed successfully.
============================================================
```

This is strong evidence that:

* job was queued
* retry mechanism exists
* maximum attempts are enforced
* permanent failure is reported
* main request remains successful

However, the complete HTTP + database proof still needs to be recorded.

Do not assume the background-job requirement is fully complete until the actual request and persisted data are verified together.

---

# 18. NEXT — Tenant Isolation

Must explicitly prove:

```text
Tenant A cannot read Tenant B widgets.

Tenant A cannot modify Tenant B widgets.

Tenant A cannot read Tenant B submissions.
```

Do not rely on frontend hiding.

Backend queries/services must enforce owner/tenant boundaries.

Need actual test evidence.

---

# 19. NEXT — Widget Delivery / Second-Origin End-to-End

Verify the actual embeddable flow.

API:

```text
http://localhost:3000
```

Customer origin:

```text
http://localhost:5500
```

Need to verify:

* widget JavaScript endpoint
* versioned bundle
* public configuration endpoint
* cache headers
* embed snippet
* widget renders on second origin
* widget submits successfully from second origin
* CORS remains correct

The acceptance test should use the actual browser/widget flow where possible, not only curl.

---

# 20. Dashboard Verification

Verify:

* owner authentication
* owner sees only own submissions
* submission list
* pagination
* filters
* summary counts
* per-widget statistics
* geography breakdown

Check both backend and frontend behavior.

---

# 21. Idempotency

Existing active-promo behavior provides partial idempotency.

A repeated request with the same widget/email and active promo returned:

```text
HTTP/1.1 200 OK
```

with:

```json
{
  "message": "An active promo code already exists for this email"
}
```

and the existing promo information.

This behavior was observed with:

```text
submissionId: 3
promoCode: SAVE-12KYTS
```

However, explicit idempotency evidence still needs to be recorded.

Need to prove:

```text
same logical submission
       ↓
does not unintentionally create another active promo
```

---

# 22. Shared Capstone Requirements

## Layered architecture

Data/database, service/business logic, and HTTP/controller layers should remain separated.

## Boundary validation

Bad input must produce clean 4xx responses rather than 500 errors.

## Background job

At least one background job is required for slow/bulk work, including retry/failure handling.

## Real persistence

Database schema, indexes, and tenant isolation must be present.

## Idempotency

Retried actions that matter must not create unintended duplicates.

## Secrets

Secrets must remain in environment variables.

Never commit:

```text
.env
API keys
SMTP credentials
tokens
passwords
```

`.env.example` must contain safe placeholders.

## AI cost tracking

If AI is used in the project, verify that the assignment's AI usage/cost tracking and budget-guard requirements are satisfied.

---

# 23. Required Repository Files

Before final submission, verify:

```text
README.md
capstone.yaml
EVIDENCE.md
BUILDLOG.md
.env.example
.gitignore
```

## README.md

Must include:

* project purpose
* architecture
* setup instructions
* exact run command
* seed/demo steps
* API documentation
* limitations

## capstone.yaml

Must include evaluator-facing values such as:

```yaml
run:
seed:
test:
base_url:
```

## EVIDENCE.md

Must contain concrete proof for every Section 6 requirement.

Evidence can include:

* curl output
* test output
* HTTP response
* database result
* server logs

Do not claim a requirement is complete without evidence.

## BUILDLOG.md

Must honestly record:

* where AI helped
* where AI was wrong
* what was changed
* important debugging decisions

---

# 24. Git Rules

Keep `main` runnable.

Use meaningful commits.

Examples:

```text
fix: handle sqlite submission persistence
test: prove cross-origin submission
test: prove oversized payload rejection
test: prove submission rate limiting
test: prove honeypot protection
test: prove geo provider fallback
test: prove notification failure tolerance
```

Do not rewrite history unnecessarily.

---

# 25. Current Status Table

| Requirement                               | Status                               |
| ----------------------------------------- | ------------------------------------ |
| Valid cross-origin submission             | PASS                                 |
| CORS                                      | PASS                                 |
| Submission persistence                    | PASS                                 |
| Promo generation                          | PASS                                 |
| Malformed JSON → 400                      | PASS                                 |
| Oversized payload → 413                   | PASS                                 |
| Rate-limit middleware active              | PASS                                 |
| Actual rate burst → 429                   | **NEXT**                             |
| Honeypot implementation                   | IMPLEMENTED                          |
| Honeypot actual storage proof             | NOT YET PROVEN                       |
| Provider A → B fallback                   | **PASS**                             |
| Both geo providers down                   | **PASS**                             |
| Geo graceful degradation                  | **PASS**                             |
| Notification background job exists        | PASS / VERIFY                        |
| Notification failure + retry evidence     | PARTIALLY PROVEN                     |
| Notification failure + successful request | NOT YET FULLY PROVEN                 |
| Dashboard visibility                      | FINAL VERIFICATION NEEDED            |
| Tenant isolation                          | EXPLICIT PROOF NEEDED                |
| Widget second-origin flow                 | FINAL VERIFICATION NEEDED            |
| Widget caching/versioning                 | FINAL VERIFICATION NEEDED            |
| Idempotency                               | PARTIALLY IMPLEMENTED / PROOF NEEDED |
| Background job requirement                | IMPLEMENTED / FINAL EVIDENCE NEEDED  |
| Documentation                             | FINAL VERIFICATION NEEDED            |
| EVIDENCE.md                               | NEEDS FINAL COMPLETION               |
| BUILDLOG.md                               | NEEDS FINAL COMPLETION               |
| capstone.yaml                             | FINAL VERIFICATION NEEDED            |

---

# 26. Important Testing Rule

Do not declare a requirement complete merely because code exists for it.

For every requirement:

1. Inspect implementation.
2. Change code only if necessary.
3. Restart server.
4. Run deterministic test.
5. Verify actual HTTP behavior.
6. Verify database behavior where applicable.
7. Record evidence.
8. Move to the next requirement.

Do not gold-plate.

The goal is:

> Fully working + resilient + demonstrably compliant + ready for submission.

---

# 27. Current Exact Position

Completed:

```text
Gap 1                 PASS
Gap 2                 PASS
Gap 3                 PASS
Gap 4                 PASS
```

Current:

```text
Gap 5 → Rate limiting actual 429 proof
```

Then:

```text
Gap 6 → Honeypot proof
Gap 7 → Notification/background-job complete proof
Gap 8 → Tenant isolation + widget/second-origin verification
Gap 9 → Final capstone compliance/evidence/documentation
```

These gap numbers are continuation labels, not assumptions that the repository contains exactly nine defects.

If a later repository inspection shows that two areas are actually one gap, combine them rather than creating unnecessary work.

---

# 28. Immediate Next Task

**Start with Gap 5 — Rate limiting.**

Do not modify unrelated code.

First inspect the current rate-limit implementation.

Then run the actual burst test.

If it produces the expected `429`, record it as PASS and move immediately to the honeypot proof.

If it fails, inspect the implementation and fix only the actual defect.

**Do not restart from Gap 1. Continue from Gap 5.**
