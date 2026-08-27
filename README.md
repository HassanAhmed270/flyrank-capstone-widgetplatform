# FlyRank Capstone — Embeddable Promo Widget

## Overview

A backend platform that allows businesses to create a promotional widget and embed it on their website using a single `<script>` tag.

Visitors can enter their email to receive a unique promo code.

### Example

> **Want 20% OFF?**
> Enter your email and get your promo code.
> **[ Get My Promo Code ]**

The business only adds:

```html
<script src="http://localhost:3000/widget.js?id=abc123"></script>
```

## Main Flow

```text
Business Owner
    ↓
Create Widget
    ↓
Embed Script
    ↓
Visitor submits email
    ↓
Validate + Protect
    ↓
Geo Enrichment
    ↓
Generate Promo
    ↓
Store in Database
    ↓
Send Notification
```

## Core Features

* JWT authentication
* Widget CRUD
* Multi-tenant data isolation
* Embeddable JavaScript widget
* CORS and request validation
* Rate limiting and spam protection
* IP geolocation with fallback providers
* Unique promo-code generation
* Promo expires after 5 days
* Maximum 2 uses per promo
* Dashboard for submissions and statistics
* Safe notification failure handling
* Cached and versioned widget delivery

## Technology

* Node.js 22
* Express
* SQLite
* JavaScript
* JWT
* Zod
* Docker

## Scope

The project focuses on **secure, resilient backend engineering for an embeddable widget**.

**Non-goal:** A full e-commerce or checkout system.

## Status

**Phase 1 — Design**
