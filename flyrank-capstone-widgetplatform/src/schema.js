const db = require("./database");

db.exec(`
  PRAGMA foreign_keys = ON;

  /* =========================
     USERS
     ========================= */

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );


  /* =========================
     WIDGETS
     ========================= */

  CREATE TABLE IF NOT EXISTS widgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL,

    title TEXT NOT NULL,
    description TEXT NOT NULL,
    discount_percentage INTEGER NOT NULL,

    button_text TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (owner_id)
      REFERENCES users(id)
      ON DELETE CASCADE
  );


  /* =========================
     SUBMISSIONS
     ========================= */

  CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    widget_id INTEGER NOT NULL,
    owner_id INTEGER NOT NULL,

    email TEXT NOT NULL,

    ip TEXT,
    country TEXT,
    city TEXT,
    geo_provider TEXT,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (widget_id)
      REFERENCES widgets(id)
      ON DELETE CASCADE,

    FOREIGN KEY (owner_id)
      REFERENCES users(id)
      ON DELETE CASCADE
  );


  /* =========================
     PROMO CODES
     ========================= */

  CREATE TABLE IF NOT EXISTS promo_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    submission_id INTEGER NOT NULL,
    widget_id INTEGER NOT NULL,

    code TEXT NOT NULL UNIQUE,

    discount_percentage INTEGER NOT NULL,

    expires_at TEXT NOT NULL,

    max_uses INTEGER NOT NULL DEFAULT 2,
    used_count INTEGER NOT NULL DEFAULT 0,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (submission_id)
      REFERENCES submissions(id)
      ON DELETE CASCADE,

    FOREIGN KEY (widget_id)
      REFERENCES widgets(id)
      ON DELETE CASCADE
  );


  /* =========================
     BACKGROUND JOBS
     ========================= */

  CREATE TABLE IF NOT EXISTS background_jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    type TEXT NOT NULL,

    payload TEXT NOT NULL,

    status TEXT NOT NULL DEFAULT 'queued',

    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,

    next_attempt_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    last_error TEXT,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TEXT
  );


  /* =========================
     INDEXES
     ========================= */

  CREATE INDEX IF NOT EXISTS idx_widgets_owner
    ON widgets(owner_id);

  CREATE INDEX IF NOT EXISTS idx_submissions_widget
    ON submissions(widget_id);

  CREATE INDEX IF NOT EXISTS idx_submissions_owner
    ON submissions(owner_id);

  CREATE INDEX IF NOT EXISTS idx_submissions_email
    ON submissions(email);

  CREATE INDEX IF NOT EXISTS idx_promo_codes_code
    ON promo_codes(code);

  CREATE INDEX IF NOT EXISTS idx_promo_codes_widget
    ON promo_codes(widget_id);

  CREATE INDEX IF NOT EXISTS idx_promo_codes_expires
    ON promo_codes(expires_at);

  CREATE INDEX IF NOT EXISTS idx_background_jobs_status
    ON background_jobs(status);

  CREATE INDEX IF NOT EXISTS idx_background_jobs_next_attempt
    ON background_jobs(next_attempt_at);

  CREATE INDEX IF NOT EXISTS idx_background_jobs_type
    ON background_jobs(type);
`);