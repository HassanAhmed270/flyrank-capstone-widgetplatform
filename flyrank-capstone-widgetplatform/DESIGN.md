# System Design

## Problem

Businesses need a simple way to place promotional widgets on their websites and collect visitor emails without building the widget themselves.

This platform lets a business create a promotional widget, embed it using one script, and safely collect submissions.

## Core Flow

```text
Owner → Create Widget → Embed Script
                         ↓
                    Visitor Website
                         ↓
                    Submit Email
                         ↓
              Validate + Protect Request
                         ↓
                 Generate Promo Code
                         ↓
                       SQLite
                         ↓
                    Notification
```

## Widget

A widget contains:

* Title
* Description
* Discount percentage
* Button text
* Active status
* Owner ID

The widget appears at the **bottom of the website**.

The owner can update the widget later. Changes affect new promo codes only.

## Promo Rules

* Each promo code is unique.
* Promo expires after **5 days**.
* Maximum **2 uses**.
* The discount percentage is stored with the promo.
* The same email cannot receive another active promo for the same widget.
* After expiry or full usage, the visitor may receive a new promo.

## Data Models

### User

```text
id
email
passwordHash
createdAt
```

### Widget

```text
id
ownerId
title
description
discountPercentage
buttonText
active
createdAt
updatedAt
```

### Submission

```text
id
widgetId
ownerId
email
ip
geo
createdAt
```

### PromoCode

```text
id
code
widgetId
ownerId
email
discountPercentage
expiresAt
maxUses
usedCount
createdAt
```

## API Groups

```text
Authentication
POST /auth/register
POST /auth/login

Widget Management
POST   /api/widgets
GET    /api/widgets
GET    /api/widgets/:id
PUT    /api/widgets/:id
DELETE /api/widgets/:id

Public
GET  /widgets/:id/config
POST /submissions

Dashboard
GET /api/dashboard/stats
GET /api/submissions

Promo
POST /promo/validate
```

## Security

* JWT authentication
* Tenant isolation
* Boundary validation
* CORS protection
* Rate limiting
* Spam protection
* Payload size limits
* Secrets stored in environment variables

Each owner can only access their own widgets, submissions, and promo codes.

## Resilience

Geo enrichment uses a fallback chain:

```text
Provider A → Provider B → Store without geo
```

Notification failure must not prevent the submission from being stored.

## Architecture

```text
Owner
  ↓
Auth → Widget API → SQLite
              ↓
         Embed Script
              ↓
       Visitor Website
              ↓
       Public Submission API
              ↓
 Validation → Protection → Geo → Promo
              ↓
            SQLite
              ↓
        Notification

## Technology

- Node.js 22
- Express
- SQLite
- JavaScript
- JWT
- Zod
- Docker

## Non-Goal

A full e-commerce or checkout system is outside the scope.

The project will generate, store, expire, and validate promo codes without implementing products, carts, payments, or orders.
```
