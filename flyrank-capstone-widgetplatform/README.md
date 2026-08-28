# FlyRank Capstone — Embeddable Promo Widget & Lead-Capture Platform

## Overview

FlyRank Capstone is a backend platform for businesses to create promotional widgets that collect visitor emails and generate promotional codes.

The system is designed around a secure, resilient public submission flow:

```text
Business Owner
      ↓
Create Widget
      ↓
Public Widget Configuration
      ↓
Visitor submits email
      ↓
CORS + validation + rate limiting + honeypot
      ↓
Geo enrichment with provider fallback
      ↓
SQLite persistence
      ↓
Promo generation
      ↓
Background notification job
      ↓
Owner dashboard / analytics
```

The project focuses on backend reliability, tenant isolation, validation, graceful failure handling, and demonstrable evidence.

---

## Core Features

* JWT authentication
* Password hashing with bcrypt
* Widget CRUD
* Owner/tenant isolation
* Public widget configuration
* Public lead submission API
* CORS protection
* JSON payload-size protection
* Email validation
* Honeypot spam protection
* Submission rate limiting
* IP geolocation enrichment
* Geo-provider fallback
* Graceful degradation when geo providers fail
* Promo-code generation
* Active-promo reuse for repeated widget/email submissions
* Promo usage tracking
* Owner dashboard
* Widget statistics
* Widget analytics
* Geographic submission breakdown
* Background notification jobs
* Job retry handling
* Permanent job failure handling
* Failure-state persistence
* Graceful notification failure isolation

---

## Technology

* Node.js 22
* Express
* SQLite
* JavaScript
* JWT
* bcryptjs
* Zod
* express-rate-limit
* CORS
* dotenv
* Nodemon

The backend intentionally uses a lightweight architecture suitable for a capstone/MVP while still demonstrating production-oriented backend practices.

---

## Project Structure

```text
src/
├── controllers/
├── middleware/
├── routes/
├── services/
├── schema.js
├── database.js
└── server.js

.env
.env.example
.gitignore
BUILDLOG.md
EVIDENCE.md
README.md
capstone.yaml
```

---

## Running Locally

### Requirements

* Node.js 22+
* npm

### Install dependencies

```bash
npm install
```

### Configure environment

Copy the example environment configuration and provide a development JWT secret.

```text
.env.example
```

The real `.env` file is intentionally excluded from Git.

### Start the server

```bash
npm start
```

The API runs on:

```text
http://localhost:3000
```

Health endpoint:

```text
GET /health
```

Expected response:

```json
{
  "status": "ok",
  "message": "Widget platform API is running"
}
```

---

## Authentication

Authentication uses JWT.

Registration:

```text
POST /auth/register
```

Login:

```text
POST /auth/login
```

Protected endpoints require:

```text
Authorization: Bearer <token>
```

Example owner API:

```text
GET /api/widgets/owner
```

---

## Widget API

### Create widget

```text
POST /api/widgets
```

Authentication required.

### Get owner widgets

```text
GET /api/widgets/owner
```

Authentication required.

### Get a widget

```text
GET /api/widgets/:id
```

Authentication required.

### Update a widget

```text
PUT /api/widgets/:id
```

Authentication required.

### Delete a widget

```text
DELETE /api/widgets/:id
```

Authentication required.

### Embed snippet

Authenticated owners can obtain a ready-to-paste one-line script for a widget:

```text
GET /api/widgets/:id/embed
Authorization: Bearer <JWT>
```

Example response:

```json
{
  "widgetId": 1,
  "snippet": "<script src=\"http://localhost:3000/widget.v1.js?id=1\" defer></script>"
}
```

The generated snippet loads the versioned public runtime and identifies the widget by query parameter.

### Public widget configuration

```text
GET /api/widgets/:id/config
```

This endpoint exposes only the public widget configuration required by the client.

---

## Submission API

Public visitor submission endpoint:

```text
POST /api/submissions/:widgetId
```

The submission flow applies:

```text
CORS
 ↓
rate limiting
 ↓
request validation
 ↓
honeypot detection
 ↓
widget validation
 ↓
email normalization
 ↓
geo enrichment
 ↓
promo generation
 ↓
database persistence
 ↓
background notification
```

A successful new submission returns HTTP `201`.

A honeypot submission receives a generic successful response without creating a legitimate submission.

---

## Protection and Resilience

### CORS

Allowed development origins include:

```text
http://localhost:5500
http://127.0.0.1:5500
```

Requests without an Origin header are also supported for non-browser clients such as PowerShell and Postman.

### Payload protection

JSON requests are limited to:

```text
10 KB
```

Oversized requests return:

```text
HTTP 413
```

Malformed JSON returns:

```text
HTTP 400
```

### Rate limiting

The public submission endpoint is protected by a rate limiter configured for:

```text
5 requests / 60 seconds
```

The configured limiter was verified to produce:

```text
HTTP 429 Too Many Requests
```

### Honeypot

The public submission accepts a honeypot field:

```text
website
```

A non-empty honeypot value is treated as spam and does not create a legitimate submission.

### Geo fallback

The geolocation service uses a provider fallback strategy:

```text
Provider A
    ↓ failure
Provider B
    ↓ failure
null geo
```

A geolocation failure does not cause an otherwise valid submission to fail.

---

## Tenant Isolation

Protected widget operations include the authenticated owner ID in database queries.

For example:

```sql
WHERE id = ?
AND owner_id = ?
```

This prevents one authenticated owner from accessing another owner's widget through protected CRUD, statistics, or analytics endpoints.

The same owner-scoping principle is applied to protected submission/dashboard queries.

Tenant-isolation evidence is documented in `EVIDENCE.md`.

---

## Dashboard and Analytics

Dashboard endpoint:

```text
GET /api/dashboard
```

Widget owner statistics:

```text
GET /api/widgets/:widgetId/stats
```

Widget analytics:

```text
GET /api/widgets/:widgetId/analytics
```

The analytics response includes:

* total submissions
* unique customers
* total promos
* total redemptions
* conversion rate
* daily submissions
* geographic breakdown
* selected reporting period

---

## Background Notification Jobs

Notifications are processed independently from the main submission request.

The intended flow is:

```text
HTTP submission
      ↓
database persistence
      ↓
job queued
      ↓
background worker
      ↓
notification attempt
```

Notification failure does not invalidate an already-persisted submission.

Failed jobs support retries and a maximum attempt count.

The tested configuration uses:

```text
maximum attempts: 3
```

After the final failed attempt the job is persisted as permanently failed.

This was verified with a deterministic notification failure switch.

---

## Idempotent Promo Behavior

When the same email submits again for the same widget while an active promo already exists, the existing active promo is reused instead of creating an unintended second active promo.

Conceptually:

```text
same widget + same email
        ↓
existing active promo
        ↓
return existing promo
```

This prevents unnecessary duplicate active promotions.

---

## Database

The application uses SQLite.

The development database file is:

```text
widget-platform.db
```

Database files are excluded from Git.

The database contains persistent records for:

* users
* widgets
* submissions
* promo codes
* background jobs

---

## Security Practices

The project follows these practices:

* JWT authentication for protected resources
* bcrypt password hashing
* owner-scoped database queries
* request validation
* request-size limits
* CORS restrictions
* rate limiting
* honeypot spam protection
* environment-based secrets
* `.env` excluded from Git
* `.env.example` contains placeholders only
* sensitive authentication data is not returned through normal API responses

---

## Second-origin widget test

Serve `gap10-customer/index.html` from a second local origin:

```bash
python -m http.server 5500 --directory gap10-customer
```

Open:

```text
http://localhost:5500
```

The page loads:

```text
http://localhost:3000/widget.v1.js?id=1
```

The widget fetches its public configuration and posts visitor submissions to the API.

## Verification

The repository was verified through deterministic HTTP and database checks.

Important verified behaviors include:

| Requirement                   | Status |
| ----------------------------- | ------ |
| Registration                  | PASS   |
| Login/JWT                     | PASS   |
| Public submission             | PASS   |
| CORS                          | PASS   |
| Submission persistence        | PASS   |
| Promo generation              | PASS   |
| Malformed JSON → 400          | PASS   |
| Oversized payload → 413       | PASS   |
| Rate limiting → 429           | PASS   |
| Honeypot protection           | PASS   |
| Geo provider fallback         | PASS   |
| Geo graceful degradation      | PASS   |
| Background job processing     | PASS   |
| Background retries            | PASS   |
| Permanent job failure         | PASS   |
| Tenant isolation              | PASS   |
| Dashboard                     | PASS   |
| Widget statistics             | PASS   |
| Widget analytics              | PASS   |
| Idempotent active promo reuse | PASS   |

Detailed evidence is maintained in:

```text
EVIDENCE.md
```

Development decisions and AI-assisted work are recorded in:

```text
BUILDLOG.md
```

---

## Current Status

The backend capstone implementation and hardening work are complete.

The remaining work after implementation is submission packaging and presentation rather than another application-development gap.

---

## Scope and Limitations

This is a backend-focused capstone/MVP.

The repository includes the versioned browser widget runtime at `public/widget.v1.js` and a plain second-origin customer test page at `gap10-customer/index.html`. Production deployment is intentionally out of scope.

The project also uses a development SQLite database rather than a production hosted database.

These limitations are intentional and are documented rather than hidden.

---

## What Was Learned

The most important engineering work was not simply creating the endpoints. The project required testing how the system behaves when individual components fail.

Examples include:

```text
Geo provider failure
Rate-limit exhaustion
Oversized request
Malformed JSON
Spam submission
Notification failure
Notification retries
Permanent job failure
Cross-tenant access
```

The implementation was hardened so that failures in secondary systems such as geolocation and notification processing do not unnecessarily break the core submission flow.

---

## AI-Assisted Development

AI was used as a development assistant during implementation, debugging, inspection, test planning, and documentation.

Important implementation decisions were still reviewed against the actual repository behavior.

The project does not claim that AI output was automatically correct. Several implementation/debugging iterations required direct HTTP testing, database inspection, and correction.

See `BUILDLOG.md` for the development record.
