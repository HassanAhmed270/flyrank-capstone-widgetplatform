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

Latest known push:

```text
To https://github.com/HassanAhmed270/flyrank-capstone-widgetplatform.git
   060b46a..01320c1  main -> main
```

---

# 3. Current Phase

We are currently finishing:

**Gap 2 — Hardened Public Submission Path**

The objective is to finish and prove all requirements instead of assuming that existing code is sufficient.

The capstone Phase 2 gate is:

> A cross-origin curl stores an enriched row.

Relevant acceptance probes:

1. Valid cross-origin submission → stored and 2xx.
2. Malformed and oversized payload → clean 4xx, never 500.
3. Rapid burst → 429 appears while legitimate traffic remains possible.
4. Geo Provider A down → Provider B enriches.
5. Both geo providers down → submission still succeeds without geo.
6. Notification failure → submission still succeeds and is stored.
7. Honeypot filled → silently dropped or rejected.

---

# 4. Important Bug Already Fixed

The first valid submission attempt produced:

```text
HTTP/1.1 500 Internal Server Error
```

The server log identified the actual cause:

```text
Submission error: TypeError: db.transaction is not a function
    at Object.createSubmission
    (D:\FlyRankBackend\flyrank-capstone-widgetplatform\src\services\submission.service.js:292:8)
```

The problem was that `submission.service.js` attempted to use:

```js
db.transaction(...)
```

but this project's SQLite database object does not expose a `transaction()` function.

The persistence implementation was corrected to use the database API actually available in the project.

After that fix, the same public submission succeeded with:

```text
HTTP/1.1 201 Created
```

**Do not reintroduce `db.transaction()` unless the database implementation is explicitly changed to support it.**

---

# 5. Submission Service

Main file:

```text
src/services/submission.service.js
```

Main function:

```js
createSubmission(widgetId, data, ip)
```

Current implementation handles:

## Widget validation

Widget ID must be a positive integer.

Invalid IDs return a 400-level error.

Inactive/nonexistent widgets return:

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

The controller then silently returns a successful generic response.

## Email validation

Email is required and normalized:

```js
const cleanEmail = email.trim().toLowerCase();
```

Missing/invalid email produces a `400`.

## Active widget lookup

The service loads:

* widget ID
* owner ID
* discount percentage

from the active widget.

## Existing active promo

Before geo lookup, the service checks whether the same email already has an active promo for that widget.

This avoids unnecessary external geo calls and provides business-level idempotent behavior for repeated submissions.

## Geo enrichment

The service calls:

```js
geoService.getGeoData(ip)
```

inside a try/catch.

Geo is non-critical.

If the geo service fails, the submission continues with null geo fields.

## Promo generation

Promo codes use the format:

```text
SAVE-XXXXXX
```

The service checks uniqueness before insertion.

## Persistence

Submission and promo creation are treated as one logical operation using the project's supported SQLite API.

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

After persistence:

```js
notificationService.sendPromoNotification(
  cleanEmail,
  promoCode
)
```

is called.

Notification failure is caught separately and must never invalidate the stored submission.

---

# 6. Controller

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

This is currently producing the expected successful response.

---

# 7. Confirmed Test — Valid Cross-Origin Submission

Command:

```powershell
curl.exe -i -X POST "http://localhost:3000/api/submissions/1" -H "Content-Type: application/json" -H "Origin: http://localhost:5500" --data-binary "@test-submission.json"
```

Successful result:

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

# 8. Confirmed Test — Malformed JSON

Malformed JSON testing previously returned:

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

The important distinction is that earlier PowerShell inline JSON quoting caused some confusing requests. When testing JSON with `curl.exe`, a file-based request is more reliable.

Preferred:

```powershell
--data-binary "@test-submission.json"
```

---

# 9. Confirmed Test — Oversized Payload

The oversized payload requirement has now been successfully proven.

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

Actual result:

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
* PASS — correct `413`
* PASS — JSON error response
* PASS — CORS remains present
* PASS — no `500`

This satisfies the oversized portion of Acceptance Probe 2.

---

# 10. Current Rate Limiting

The successful response currently contains:

```text
RateLimit-Policy: 5;w=60
RateLimit-Limit: 5
RateLimit-Remaining: 4
RateLimit-Reset: 60
```

Therefore the rate limiter is installed and active.

However:

**The actual `429 Too Many Requests` acceptance behavior has not yet been proven.**

This still needs a burst test.

---

# 11. Remaining Gap 2 Tasks

## Task A — Prove Rate Limit

Need to demonstrate:

```text
rapid requests
       ↓
429 Too Many Requests
```

Then demonstrate that normal traffic can work again after the rate limit resets.

Do not modify the rate limiter unless the actual test fails.

---

## Task B — Prove Honeypot

Submit something like:

```json
{
  "email": "bot-test@example.com",
  "website": "http://spam.example"
}
```

Expected behavior:

```text
HTTP 200
```

with the generic:

```text
Submission received successfully
```

The important requirement is that the spam submission must not be stored as a legitimate submission.

Verify database/dashboard state.

---

## Task C — Prove Geo Provider A → B Fallback

Need deterministic proof:

1. Provider A works normally.
2. Force/mock Provider A to fail.
3. Provider B succeeds.
4. Submit.
5. Submission succeeds.
6. Stored row contains Provider B geo information.

The capstone explicitly requests deterministic fallback proof.

Do not depend on a random real external provider failure.

---

## Task D — Prove Both Providers Down

Force both geo providers to fail.

Submit a valid request.

Expected:

```text
2xx
```

and:

* submission stored
* no `500`
* country/city may be null
* provider may be null

This proves:

> Degrade, never fail.

---

## Task E — Prove Notification Failure

Force:

```js
notificationService.sendPromoNotification(...)
```

to throw.

Then submit.

Expected:

```text
201 Created
```

and:

* submission exists in database
* promo exists if applicable
* notification error is logged
* notification failure does not reach the client as a failure

This is Acceptance Probe 5.

---

# 12. After Gap 2 — Phase 3

Once Gap 2 is fully proven, inspect Phase 3.

## Widget delivery

Verify:

* widget JavaScript endpoint
* versioned bundle
* cache headers
* public widget configuration endpoint
* small configuration payload
* `Cache-Control` with `max-age`
* embed snippet generated per widget

## Second-origin page

Verify:

```text
Customer page:
http://localhost:5500

API:
http://localhost:3000
```

The widget must actually render on the second-origin page.

Then submit through the actual widget.

## Dashboard

Verify:

* owner authentication
* owner sees only own submissions
* submission list
* counts
* per-widget statistics
* geographic breakdown

---

# 13. Tenant Isolation

This is a mandatory requirement.

Explicitly prove:

```text
Tenant A cannot read Tenant B widgets.

Tenant A cannot modify Tenant B widgets.

Tenant A cannot read Tenant B submissions.
```

This must be enforced in backend queries/services, not merely hidden by frontend code.

Capture explicit evidence.

---

# 14. Shared Capstone Requirements

The assignment also requires:

## 1. Layered architecture

Data/database, service/business logic, and HTTP/controller layers should remain separated.

## 2. Boundary validation

Bad input must produce a clean 4xx response rather than a 500.

## 3. Background job

At least one background job is required for slow/bulk work, including retry/failure handling.

This must be checked before final submission.

## 4. Real persistence

Database schema, indexes, and tenant isolation must be present.

## 5. Idempotency

Retried actions that matter must not create unintended duplicates.

The existing active-promo behavior provides part of this story, but it should be explicitly tested/documented.

## 6. Secrets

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

## 7. AI cost tracking

If AI is used in the project, the assignment requires AI usage/cost tracking with attribution and a budget guard.

Verify the current implementation/documentation against this requirement.

---

# 15. Required Repository Files

Before submission, verify:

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

Must include evaluator-facing values such as:

```yaml
run:
seed:
test:
base_url:
```

`test` is optional according to the assignment.

## EVIDENCE.md

Must contain one concrete proof for every Section 6 requirement.

Examples:

* curl output
* test output
* HTTP response
* database result
* log output

Claims without proof should be treated as incomplete.

## BUILDLOG.md

Must honestly record:

* where AI helped
* where AI was wrong
* what was changed
* important debugging decisions

---

# 16. Git Rules

The assignment values visible progress.

Do not rewrite history unnecessarily.

Use meaningful commits such as:

```text
fix: handle sqlite submission persistence
test: prove cross-origin submission
test: prove oversized payload rejection
test: prove submission rate limiting
test: prove honeypot protection
test: prove geo provider fallback
test: prove notification failure tolerance
```

Keep `main` runnable.

---

# 17. Current Status Table

| Requirement                    | Status                               |
| ------------------------------ | ------------------------------------ |
| Valid cross-origin submission  | PASS                                 |
| CORS                           | PASS                                 |
| Submission persistence         | PASS                                 |
| Promo generation               | PASS                                 |
| Malformed JSON → 400           | PASS                                 |
| Oversized payload → 413        | PASS                                 |
| Rate-limit middleware active   | PASS                                 |
| Rate burst → 429               | NOT YET PROVEN                       |
| Honeypot                       | NOT YET PROVEN                       |
| Provider A → B fallback        | NOT YET PROVEN                       |
| Both providers down → success  | NOT YET PROVEN                       |
| Notification failure → success | NOT YET PROVEN                       |
| Dashboard visibility           | FINAL VERIFICATION NEEDED            |
| Tenant isolation               | EXPLICIT PROOF NEEDED                |
| Background job                 | FINAL VERIFICATION NEEDED            |
| Idempotency                    | PARTIALLY IMPLEMENTED / PROOF NEEDED |
| Documentation                  | FINAL VERIFICATION NEEDED            |
| EVIDENCE.md                    | NEEDS FINAL COMPLETION               |
| BUILDLOG.md                    | NEEDS FINAL COMPLETION               |

---

# 18. Important Testing Rule

Do not declare a requirement complete merely because code exists for it.

For each requirement:

1. Inspect implementation.
2. Change code only if necessary.
3. Restart server.
4. Run deterministic test.
5. Verify actual HTTP/database behavior.
6. Record evidence.
7. Move to the next requirement.

Do not gold-plate.

The goal is:

> Fully working + resilient + demonstrably compliant + ready for submission.

---

# 19. Immediate Next Task

The next task is:

**RATE LIMITING — prove the actual `429 Too Many Requests` response.**

Do not modify `submission.service.js` for this unless the test reveals a real issue.

Current Gap 2 position:

```text
Valid submission        PASS
CORS                    PASS
Malformed JSON          PASS
Oversized payload       PASS
Rate limiter installed  PASS
Rate 429 behavior       NEXT
```

After the rate-limit proof, continue in this order:

```text
1. Rate limit / 429
2. Honeypot
3. Geo A → Geo B fallback
4. Both geo providers down
5. Notification failure
6. Gap 2 evidence completion
7. Phase 3 verification
8. Final Section 6 checklist
9. Final README / capstone.yaml / EVIDENCE.md / BUILDLOG.md
10. Final repository/submission readiness
```

**Do not restart from Gap 1. Continue from this exact point.**
