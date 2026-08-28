# FlyRank Capstone — Submission Package

## Final status

```text
Gaps 1–11 — COMPLETE
Minimum capstone core — SATISFIED
Ready for submission
```

## Included documentation

- `README.md` — setup, architecture, API, security and verification overview
- `DESIGN.md` — system design, data model, API groups, security and resilience
- `BUILDLOG.md` — implementation history, debugging decisions and AI-assisted development log
- `EVIDENCE.md` — concrete verification evidence and final requirement matrix
- `deployment-progress.md` — final continuation/deployment state
- `capstone.yaml` — machine-readable run/test/endpoints/status metadata

## Customer-site demonstration

The package includes:

```text
gap10-customer/index.html
```

Serve it separately from the API:

```bash
python -m http.server 5500 --directory gap10-customer
```

Then open:

```text
http://localhost:5500
```

The page loads the public versioned widget from:

```text
http://localhost:3000/widget.v1.js?id=1
```

## Local setup

```bash
npm install
npm start
```

Copy `.env.example` to `.env` and set a development JWT secret before starting the server.

## Important submission hygiene

The submission archive intentionally excludes:

- `.env`
- SQLite database files
- `node_modules`
- `.git` history
- temporary runtime files

These files are either machine-specific, contain local data, or can be recreated during setup.
