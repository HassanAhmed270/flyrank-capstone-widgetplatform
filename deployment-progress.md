# FlyRank Capstone — Deployment Progress

## Purpose

This file preserves the current implementation and testing state of the FlyRank Backend Track Capstone:

**Embeddable Widget & Lead-Capture Platform**

Repository:

`https://github.com/HassanAhmed270/flyrank-capstone-widgetplatform`

Use this document as the continuation point in another ChatGPT/Claude session.

**Important:** Do not redo completed work. First inspect the current repository state and continue from the remaining gaps.

The project should be treated as being in the **final hardening and verification stage**, not as a new build.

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
* background jobs
* idempotency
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

Latest confirmed push:

```text
To https://github.com/HassanAhmed270/flyrank-capstone-widgetplatform.git
   01320c1..24994d8  main -> main
```

Therefore commit `24994d8` is the latest confirmed pushed state from the current work.

---

# 3. Current Overall Position

The project is currently in **final requirement-by-requirement verification**.

Do not assume a requirement is complete merely because implementation exists.

The workflow is:

1. Inspect implementation.
2. Test actual behavior.
3. Fix only if necessary.
4. Run deterministic proof.
5. Record evidence.
6. Move to the next gap.

The goal is:

> Fully working + resilient + demonstrably compliant + ready for submission.

---

# 4. Gap 2 — Hardened Public Submission Path

The major implementation work for Gap 2 is complete.

The remaining Gap 2 work is primarily **acceptance proof/documentation**, especially:

* actual 429 rate-limit behavior
* honeypot proof
* geo provider A → B fallback
* both geo providers down
* evidence recording

---

# 5. Important Bug Already Fixed — SQLite Transaction

The first valid submission attempt produced:

```text
HTTP/1.1 500 Internal Server Error
```

The server identified:

```text
Submission error: TypeError: db.transaction is not a function
    at Object.createSubmission
    (D:\FlyRankBackend\flyrank-capstone-widgetplatform\src\services\submission.service.js:292:8)
```

The problem was that `submission.service.js` attempted:

```js
db.transaction(...)
```

but this project's SQLite database object does not expose a `transaction()` function.

The persistence implementation was corrected to use the database API actually available in the project.

After that fix, public submission succeeded.

**Do not reintroduce `db.transaction()` unless the database implementation is explicitly changed to support it.**

---

# 6. Submission Service

Main file:

```text
src/services/submission.service.js
```

Main function:

```js
createSubmission(widgetId, data, ip)
```

Current behavior includes:

## Widget validation

Widget ID must be a positive integer.

Invalid IDs produce a 400-level error.

Inactive/nonexistent widgets produce:

```text
404 Widget not found
```

## Honeypot

The public payload contains:

```text
website
```

as the honeypot field.

A non-empty honeypot returns:

```js
{
  spam: true
}
```

The controller returns a generic successful response.

The actual database/non-storage behavior still needs explicit acceptance proof.

## Email validation

Email is required and normalized:

```js
const cleanEmail = email.trim().toLowerCase();
```

Missing/invalid email produces `400`.

## Active widget lookup

The service loads:

* widget ID
* owner ID
* discount percentage

from the active widget.

## Existing active promo

Before geo lookup, the service checks whether the same email already has an active promo for that widget.

This prevents unnecessary external geo calls for duplicates and provides business-level idempotent behavior for repeated submissions.

## Geo enrichment

The service calls:

```js
geoService.getGeoData(ip)
```

inside a try/catch.

Geo is non-critical.

If geo enrichment fails, the submission continues with null geo fields.

Provider fallback behavior still requires explicit deterministic proof.

## Promo generation

Promo codes use:

```text
SAVE-XXXXXX
```

The service checks uniqueness before insertion.

## Persistence

Submission and promo creation are persisted using the SQLite API supported by the current project.

Submission stores:

* widget ID
* owner ID
* email
* IP
* country
* city
* geo provider

Promo is associated with the newly created submission.

## Notification

The notification operation is now handled through the background-job mechanism described below.

---

# 7. Controller

Main file:

```text
src/controllers/submission.controller.js
```

Current controller behavior:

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

Successful public submissions currently return `201 Created`.

---

# 8. Confirmed Test — Valid Cross-Origin Submission

Command:

```powershell
curl.exe -i -X POST "http://localhost:3000/api/submissions/1" -H "Content-Type: application/json" -H "Origin: http://localhost:5500" --data-binary "@test-submission.json"
```

Confirmed successful result:

```text
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5500
Vary: Origin
RateLimit-Policy: 5;w=60
RateLimit-Limit: 5
RateLimit-Remaining: 4
RateLimit-Reset: 60
Content-Type: application/json; charset=utf-8

{"message":"Submission received successfully","promo":{"spam":false,"existingPromo":false,"submissionId":3,"email":"gap2-test@example.com","promoCode":"SAVE-12KYTS","discountPercentage":10,"expiresAt":"2026-09-02 06:31:59","maxUses":2,"usedCount":0}}
```

Confirmed:

* PASS — cross-origin request
* PASS — CORS header
* PASS — successful `201`
* PASS — submission persisted
* PASS — promo generated
* PASS — rate limiter headers present

Submission ID:

```text
3
```

---

# 9. Confirmed Test — Malformed JSON

Malformed JSON testing returned:

```text
HTTP/1.1 400 Bad Request
```

with:

```json
{
  "message": "Invalid JSON payload"
}
```

Confirmed:

* PASS — malformed JSON rejected
* PASS — correct 400 response
* PASS — JSON error
* PASS — not a 500

PowerShell note:

Inline JSON passed directly to `curl.exe` caused inconsistent parsing/quoting behavior during testing.

The reliable testing method is a JSON file:

```powershell
--data-binary "@test-submission.json"
```

Use file-based payloads when possible.

---

# 10. Confirmed Test — Oversized Payload

Command:

```powershell
$big = "A" * 20000
$body = @{
    email = "oversized@example.com"
    website = ""
    message = $big
} | ConvertTo-Json -Compress

curl.exe -i -X POST "http://localhost:3000/api/submissions/1" `
  -H "Content-Type: application/json" `
  -H "Origin: http://localhost:5500" `
  --data-raw $body
```

Confirmed result:

```text
HTTP/1.1 413 Payload Too Large
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5500
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 42

{"message":"Request payload is too large"}
```

Confirmed:

* PASS — oversized payload rejected
* PASS — `413`
* PASS — JSON error
* PASS — CORS remains present
* PASS — no 500

---

# 11. Rate Limiting — Partially Proven

The successful submission response contains:

```text
RateLimit-Policy: 5;w=60
RateLimit-Limit: 5
RateLimit-Remaining: 4
RateLimit-Reset: 60
```

Therefore the rate limiter is installed and active.

However:

**Actual `429 Too Many Requests` behavior has not yet been explicitly proven.**

This is the immediate next task.

Need to demonstrate:

```text
rapid requests
       ↓
429 Too Many Requests
```

Then verify that legitimate traffic can work again after the window resets.

Do not modify the rate limiter unless the actual test fails.

---

# 12. Gap 3 — Background Notification Job

## STATUS: COMPLETE / PROVEN

Gap 3 required the shared capstone requirement:

> ≥1 background job — slow/bulk work off the request path, retries + failure alert.

The notification job has now been explicitly tested.

A valid submission produced:

```text
HTTP/1.1 201 Created
```

with:

```json
{
  "message": "Submission received successfully",
  "promo": {
    "spam": false,
    "existingPromo": false,
    "submissionId": 5,
    "email": "gap3-failure@example.com",
    "promoCode": "SAVE-82EVGP",
    "discountPercentage": 10,
    "expiresAt": "2026-09-02 06:44:54",
    "maxUses": 2,
    "usedCount": 0
  }
}
```

The server then produced:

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

This proves:

* PASS — background job queued
* PASS — notification is outside the successful main response
* PASS — retry mechanism
* PASS — 3 attempts
* PASS — failure captured
* PASS — permanent failure detected
* PASS — failure alert emitted
* PASS — main request completed successfully
* PASS — submission was persisted despite notification failure

The notification error happened because the notification path rejected the test email, which is acceptable for proving failure handling.

The assignment does not require the notification provider itself to be production email infrastructure.

**Do not redo or redesign Gap 3 unless a later inspection reveals an implementation problem.**

---

# 13. Gap 3 Evidence Still Needs Documentation

Although Gap 3 is functionally complete, its proof should be copied into:

```text
EVIDENCE.md
```

Recommended evidence entry:

```text
Background notification failure/retry proof

Request:
POST /api/submissions/1

Result:
HTTP/1.1 201 Created

Submission:
submissionId = 5

Background log:
[JOB 1] promo-notification queued
[JOB 1] promo-notification attempt 1/3
[JOB 1] promo-notification failed
[JOB 1] retrying in 1000ms
[JOB 1] promo-notification attempt 2/3
[JOB 1] promo-notification failed
[JOB 1] retrying in 1000ms
[JOB 1] promo-notification attempt 3/3
[JOB 1] promo-notification failed

BACKGROUND JOB ALERT: JOB PERMANENTLY FAILED

The main request has already completed successfully.
```

---

# 14. Honeypot — NOT YET PROVEN

Implementation exists.

Need deterministic acceptance test.

Use a payload similar to:

```json
{
  "email": "bot-test@example.com",
  "website": "http://spam.example"
}
```

Expected HTTP behavior:

```text
HTTP 200
```

with:

```json
{
  "message": "Submission received successfully"
}
```

Critical verification:

**The spam submission must not be stored as a legitimate submission.**

Check the database/dashboard after the request.

Do not merely accept the 200 response as proof.

---

# 15. Geo Provider A → B Fallback — NOT YET PROVEN

Need deterministic proof.

Required behavior:

```text
Provider A
   ↓ fails
Provider B
   ↓ succeeds
submission stored with Provider B geo
```

The capstone explicitly asks for deterministic fallback proof.

Do not depend on a random real external API failure.

Use the project's existing mock/toggle mechanism if available.

Test:

1. Provider A enabled normally.
2. Force Provider A down.
3. Keep Provider B available.
4. Submit valid request.
5. Verify successful response.
6. Verify stored `country`, `city`, and provider indicate Provider B.

---

# 16. Both Geo Providers Down — NOT YET PROVEN

Force both providers to fail.

Submit a valid request.

Expected:

```text
2xx
```

and:

* submission stored
* no 500
* country may be null
* city may be null
* provider may be null

This proves:

> Degrade, never fail.

---

# 17. Tenant Isolation — NOT YET EXPLICITLY PROVEN

Mandatory requirement.

Need explicit proof that:

```text
Tenant A cannot read Tenant B widgets.

Tenant A cannot modify Tenant B widgets.

Tenant A cannot read Tenant B submissions.
```

This must be enforced by backend queries/services, not only frontend visibility.

Inspect every relevant authenticated widget/submission query for owner/tenant constraints.

Then test with two owners.

---

# 18. Dashboard — FINAL VERIFICATION NEEDED

Need to verify:

* owner authentication
* owner sees own submissions
* owner cannot see another owner's submissions
* submission list
* counts
* per-widget statistics
* geographic breakdown
* pagination/filter behavior if implemented

---

# 19. Idempotency — PARTIALLY IMPLEMENTED

Current implementation checks for an existing active promo for the same email and widget before performing geo lookup/new persistence.

This provides business-level duplicate protection.

Example behavior already observed:

Repeated submission for:

```text
gap2-test@example.com
```

returned:

```text
HTTP/1.1 200 OK
```

with:

```text
An active promo code already exists for this email
```

and returned the existing promo:

```text
SAVE-12KYTS
```

This should be documented as evidence.

However, inspect the implementation for race-condition/true retry behavior before declaring the shared idempotency requirement fully complete.

---

# 20. Public API Security

Need final verification of:

* authentication on owner endpoints
* public submission endpoint intentionally unauthenticated
* widget ownership enforced
* submission ownership enforced
* CORS correctly configured
* invalid origins handled appropriately
* rate limiting present
* request size limit present
* validation before business logic

Do not loosen public API security simply to make local testing easier.

---

# 21. Required Widget Delivery Verification

After Gap 2 is completely proven, verify Phase 3.

## Embed snippet

Verify:

* each widget has a generated embed snippet
* snippet references the correct widget
* public widget script exists
* script can load from customer origin

Expected conceptual form:

```html
<script src="http://localhost:3000/widget.js?id=1"></script>
```

Use the project's actual endpoint rather than assuming this exact path.

## Config endpoint

Verify:

* public endpoint
* correct widget configuration
* small response
* CORS
* `Cache-Control`
* `max-age`

## Versioned bundle

Verify:

* widget JS is versioned or cache-busted
* cache headers are appropriate
* release changes do not serve stale JS indefinitely

## Second-origin page

Customer/test page:

```text
http://localhost:5500
```

API:

```text
http://localhost:3000
```

The widget must actually render on the second-origin page.

Then submit through the real widget.

---

# 22. Shared Capstone Requirements

The assignment explicitly requires:

## 1. Layered architecture

Data/database, service/business logic, and HTTP/controller layers remain separated.

## 2. Boundary validation

Bad input must produce clean 4xx responses rather than 500.

## 3. Background job

**PASS / PROVEN**

Notification job:

* queued
* retried 3 times
* failure alerted
* main request still succeeded

## 4. Real persistence

Need final verification of:

* database schema
* indexes
* migrations/schema setup
* tenant isolation

## 5. Idempotency

Existing active-promo behavior provides partial evidence.

Need final inspection/proof for the broader requirement.

## 6. Secrets

Verify no secrets are committed.

Never commit:

```text
.env
API keys
SMTP credentials
tokens
passwords
```

`.env.example` must contain safe placeholders.

## 7. AI cost tracking

If AI was used in development, verify the project documentation includes:

* AI usage
* cost attribution where applicable
* budget guard if required by the implementation

---

# 23. Required Repository Files

Before final submission verify:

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
* architecture diagram or ASCII architecture
* setup instructions
* exact run command
* seed/demo steps
* API documentation
* limitations

## capstone.yaml

Must contain evaluator-facing values such as:

```yaml
run:
seed:
test:
base_url:
```

`test` is optional according to the assignment.

## EVIDENCE.md

Must contain concrete proof for every Section 6 requirement.

Evidence can be:

* curl output
* test output
* HTTP response
* database result
* terminal log
* screenshots where appropriate

Claims without evidence should be treated as incomplete.

## BUILDLOG.md

Must honestly record:

* where AI helped
* where AI was wrong
* what was changed
* important debugging decisions

---

# 24. Current Status Table

| Requirement                    | Status                    |
| ------------------------------ | ------------------------- |
| Valid cross-origin submission  | PASS                      |
| CORS                           | PASS                      |
| Submission persistence         | PASS                      |
| Promo generation               | PASS                      |
| Malformed JSON → 400           | PASS                      |
| Oversized payload → 413        | PASS                      |
| Rate-limit middleware active   | PASS                      |
| Rate burst → 429               | NEXT                      |
| Honeypot                       | NOT YET PROVEN            |
| Provider A → B fallback        | NOT YET PROVEN            |
| Both providers down → success  | NOT YET PROVEN            |
| Notification failure → success | PASS                      |
| Background job                 | PASS                      |
| Background retries             | PASS                      |
| Background failure alert       | PASS                      |
| Dashboard visibility           | FINAL VERIFICATION NEEDED |
| Tenant isolation               | EXPLICIT PROOF NEEDED     |
| Idempotency                    | PARTIAL / PROOF NEEDED    |
| Widget delivery                | FINAL VERIFICATION NEEDED |
| Cached config                  | FINAL VERIFICATION NEEDED |
| Versioned widget bundle        | FINAL VERIFICATION NEEDED |
| Second-origin widget rendering | FINAL VERIFICATION NEEDED |
| Documentation                  | FINAL VERIFICATION NEEDED |
| EVIDENCE.md                    | NEEDS COMPLETION          |
| BUILDLOG.md                    | NEEDS COMPLETION          |
| capstone.yaml                  | FINAL VERIFICATION NEEDED |
| Secrets / .env safety          | FINAL VERIFICATION NEEDED |

---

# 25. Immediate Next Task

## RATE LIMITING — prove actual 429 behavior

Do not modify implementation yet.

First inspect the existing rate-limit configuration if necessary.

Then fire enough requests to exceed:

```text
5 requests / 60 seconds
```

Expected:

```text
HTTP/1.1 429 Too Many Requests
```

Capture:

* status
* response body
* rate-limit headers

Then verify normal traffic after the rate-limit window resets.

---

# 26. Remaining Work Order

Continue in this order:

```text
1. Rate limit / 429 proof
2. Honeypot proof
3. Geo Provider A → B fallback
4. Both geo providers down
5. Complete Gap 2 evidence
6. Tenant isolation proof
7. Dashboard verification
8. Widget/config delivery verification
9. Versioned bundle/cache verification
10. Second-origin widget rendering
11. Idempotency final verification
12. Shared requirement audit
13. README verification
14. capstone.yaml verification
15. EVIDENCE.md completion
16. BUILDLOG.md completion
17. .env/secrets audit
18. Final Section 6 checklist
19. Final repository/submission readiness
```

---

# 27. Important Continuation Rule

When opening this file in another ChatGPT/Claude session:

**Do not restart from Gap 1.**

**Do not redo Gap 3.**

Gap 3 has already been functionally proven.

Start from:

```text
RATE LIMIT 429 PROOF
```

Then continue through the remaining unchecked requirements.

If the repository differs from this document, inspect the repository and trust the actual repository state over assumptions.

The objective is to finish the capstone shortly while keeping it:

* fully working
* resilient
* demonstrably compliant
* properly evidenced
* ready for public GitHub submission
* explainable during evaluation/interview



Update this file and comapact every new unncessary thing to avoid this beign too large