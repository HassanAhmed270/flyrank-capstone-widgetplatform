const db = require("../database");

const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_RETRY_DELAY_MS = 1000;
const WORKER_POLL_INTERVAL_MS = 500;

let processing = false;
let workerStarted = false;
let workerTimer = null;

// ============================================================
// CONFIGURATION
// ============================================================

function getMaxAttempts() {
  const value = Number(
    process.env.JOB_MAX_ATTEMPTS
  );

  if (
    Number.isInteger(value) &&
    value > 0 &&
    value <= 10
  ) {
    return value;
  }

  return DEFAULT_MAX_ATTEMPTS;
}

function getRetryDelay() {
  const value = Number(
    process.env.JOB_RETRY_DELAY_MS
  );

  if (
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 60000
  ) {
    return value;
  }

  return DEFAULT_RETRY_DELAY_MS;
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function nowSqliteDate() {
  return new Date()
    .toISOString()
    .replace("T", " ")
    .substring(0, 19);
}

function futureSqliteDate(ms) {
  return new Date(
    Date.now() + ms
  )
    .toISOString()
    .replace("T", " ")
    .substring(0, 19);
}

// ============================================================
// JOB HANDLERS
// ============================================================

async function executeJobHandler(
  type,
  payload
) {
  if (type === "promo-notification") {
    const notificationService =
      require("./notification.service");

    return notificationService
      .sendPromoNotification(
        payload.email,
        payload.promoCode
      );
  }

  throw new Error(
    `Unknown background job type: ${type}`
  );
}

// ============================================================
// FAILURE ALERT
// ============================================================

function alertJobFailure(
  job,
  error
) {
  console.error(
    "\n============================================================"
  );

  console.error(
    "BACKGROUND JOB ALERT: JOB PERMANENTLY FAILED"
  );

  console.error(
    "============================================================"
  );

  console.error(
    `Job ID: ${job.id}`
  );

  console.error(
    `Job Type: ${job.type}`
  );

  console.error(
    `Attempts: ${job.attempts}`
  );

  console.error(
    `Error: ${error.message}`
  );

  console.error(
    "The main request has already completed successfully."
  );

  console.error(
    "============================================================\n"
  );
}

// ============================================================
// CLAIM NEXT JOB
// ============================================================

function claimNextJob() {
  const job =
    db
      .prepare(`
        SELECT
          id,
          type,
          payload,
          status,
          attempts,
          max_attempts,
          next_attempt_at,
          created_at
        FROM background_jobs
        WHERE
          status IN ('queued', 'retrying')
          AND datetime(next_attempt_at) <= datetime('now')
        ORDER BY id ASC
        LIMIT 1
      `)
      .get();

  if (!job) {
    return null;
  }

  const updated =
    db
      .prepare(`
        UPDATE background_jobs
        SET
          status = 'processing',
          updated_at = ?
        WHERE
          id = ?
          AND status IN ('queued', 'retrying')
      `)
      .run(
        nowSqliteDate(),
        job.id
      );

  if (
    Number(updated.changes) !== 1
  ) {
    return null;
  }

  return job;
}

// ============================================================
// PROCESS ONE JOB
// ============================================================

async function processJob(job) {
  const maxAttempts =
    Number(job.max_attempts) ||
    getMaxAttempts();

  const retryDelay =
    getRetryDelay();

  let payload;

  try {
    payload =
      JSON.parse(job.payload);
  } catch (error) {
    const message =
      "Invalid persisted job payload";

    db
      .prepare(`
        UPDATE background_jobs
        SET
          status = 'failed',
          last_error = ?,
          updated_at = ?,
          completed_at = ?
        WHERE id = ?
      `)
      .run(
        message,
        nowSqliteDate(),
        nowSqliteDate(),
        job.id
      );

    alertJobFailure(
      {
        ...job,
        attempts:
          Number(job.attempts)
      },
      new Error(message)
    );

    return;
  }

  let attempts =
    Number(job.attempts);

  attempts += 1;

  db
    .prepare(`
      UPDATE background_jobs
      SET
        attempts = ?,
        updated_at = ?
      WHERE id = ?
    `)
    .run(
      attempts,
      nowSqliteDate(),
      job.id
    );

  console.log(
    `[JOB ${job.id}] ${job.type} attempt ${attempts}/${maxAttempts}`
  );

  try {
    await executeJobHandler(
      job.type,
      payload
    );

    db
      .prepare(`
        UPDATE background_jobs
        SET
          status = 'completed',
          last_error = NULL,
          updated_at = ?,
          completed_at = ?
        WHERE id = ?
      `)
      .run(
        nowSqliteDate(),
        nowSqliteDate(),
        job.id
      );

    console.log(
      `[JOB ${job.id}] ${job.type} completed successfully`
    );

  } catch (error) {
    console.error(
      `[JOB ${job.id}] ${job.type} failed: ${error.message}`
    );

    if (
      attempts >= maxAttempts
    ) {
      db
        .prepare(`
          UPDATE background_jobs
          SET
            status = 'failed',
            last_error = ?,
            updated_at = ?,
            completed_at = ?
          WHERE id = ?
        `)
        .run(
          error.message,
          nowSqliteDate(),
          nowSqliteDate(),
          job.id
        );

      alertJobFailure(
        {
          ...job,
          attempts
        },
        error
      );

      return;
    }

    db
      .prepare(`
        UPDATE background_jobs
        SET
          status = 'retrying',
          last_error = ?,
          next_attempt_at = ?,
          updated_at = ?
        WHERE id = ?
      `)
      .run(
        error.message,
        futureSqliteDate(
          retryDelay
        ),
        nowSqliteDate(),
        job.id
      );

    console.log(
      `[JOB ${job.id}] retrying in ${retryDelay}ms`
    );

    await sleep(
      retryDelay
    );
  }
}

// ============================================================
// WORKER
// ============================================================

async function processQueue() {
  if (processing) {
    return;
  }

  processing = true;

  try {
    while (true) {
      const job =
        claimNextJob();

      if (!job) {
        break;
      }

      await processJob(
        job
      );
    }
  } finally {
    processing = false;
  }
}

function scheduleWorker() {
  if (!workerStarted) {
    return;
  }

  workerTimer =
    setTimeout(
      async () => {
        try {
          await processQueue();
        } catch (error) {
          console.error(
            "Background worker error:",
            error
          );
        }

        scheduleWorker();
      },
      WORKER_POLL_INTERVAL_MS
    );
}

// ============================================================
// START WORKER
// ============================================================

function startWorker() {
  if (workerStarted) {
    return;
  }

  workerStarted = true;

  console.log(
    "Background job worker started"
  );

  // Recover jobs left behind by a previous process.
  recoverProcessingJobs();

  scheduleWorker();
}

// ============================================================
// RECOVERY
// ============================================================

function recoverProcessingJobs() {
  const result =
    db
      .prepare(`
        UPDATE background_jobs
        SET
          status = 'retrying',
          next_attempt_at = ?,
          updated_at = ?
        WHERE status = 'processing'
      `)
      .run(
        nowSqliteDate(),
        nowSqliteDate()
      );

  if (
    Number(result.changes) > 0
  ) {
    console.log(
      `Recovered ${result.changes} interrupted background job(s)`
    );
  }
}

// ============================================================
// STOP WORKER
// ============================================================

function stopWorker() {
  workerStarted = false;

  if (workerTimer) {
    clearTimeout(
      workerTimer
    );

    workerTimer = null;
  }
}

// ============================================================
// ENQUEUE
// ============================================================

function enqueue(
  type,
  handlerOrPayload,
  maybePayload
) {
  let payload;

  /*
   * Backward-compatible API:
   *
   * enqueue(type, handler, payload)
   *
   * New API:
   *
   * enqueue(type, payload)
   */

  if (
    typeof handlerOrPayload === "function"
  ) {
    payload =
      maybePayload || {};
  } else {
    payload =
      handlerOrPayload || {};
  }

  if (
    !type ||
    typeof type !== "string"
  ) {
    throw new TypeError(
      "Background job type is required"
    );
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    throw new TypeError(
      "Background job payload must be an object"
    );
  }

  const maxAttempts =
    getMaxAttempts();

  const result =
    db
      .prepare(`
        INSERT INTO background_jobs
        (
          type,
          payload,
          status,
          attempts,
          max_attempts,
          next_attempt_at,
          created_at,
          updated_at
        )
        VALUES (?, ?, 'queued', 0, ?, ?, ?, ?)
      `)
      .run(
        type,
        JSON.stringify(payload),
        maxAttempts,
        nowSqliteDate(),
        nowSqliteDate(),
        nowSqliteDate()
      );

  const jobId =
    Number(
      result.lastInsertRowid
    );

  console.log(
    `[JOB ${jobId}] ${type} queued`
  );

  /*
   * Start processing independently from
   * the HTTP request.
   */
  setImmediate(
    processQueue
  );

  return {
    id: jobId,
    type
  };
}

// ============================================================
// STATUS
// ============================================================

function getQueueStatus() {
  const result =
    db
      .prepare(`
        SELECT
          COUNT(*) AS total,
          SUM(
            CASE
              WHEN status = 'queued'
              THEN 1 ELSE 0
            END
          ) AS queued,
          SUM(
            CASE
              WHEN status = 'processing'
              THEN 1 ELSE 0
            END
          ) AS processing_count,
          SUM(
            CASE
              WHEN status = 'retrying'
              THEN 1 ELSE 0
            END
          ) AS retrying,
          SUM(
            CASE
              WHEN status = 'completed'
              THEN 1 ELSE 0
            END
          ) AS completed,
          SUM(
            CASE
              WHEN status = 'failed'
              THEN 1 ELSE 0
            END
          ) AS failed
        FROM background_jobs
      `)
      .get();

  return {
    totalJobs:
      Number(result.total || 0),

    queuedJobs:
      Number(result.queued || 0),

    processingJobs:
      Number(
        result.processing_count || 0
      ),

    retryingJobs:
      Number(result.retrying || 0),

    completedJobs:
      Number(result.completed || 0),

    failedJobs:
      Number(result.failed || 0),

    workerRunning:
      workerStarted,

    processing
  };
}

// ============================================================
// JOB LOOKUP
// ============================================================

function getJob(jobId) {
  const id =
    Number(jobId);

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    return null;
  }

  const job =
    db
      .prepare(`
        SELECT
          id,
          type,
          status,
          attempts,
          max_attempts,
          next_attempt_at,
          last_error,
          created_at,
          updated_at,
          completed_at
        FROM background_jobs
        WHERE id = ?
      `)
      .get(id);

  if (!job) {
    return null;
  }

  return {
    id: Number(job.id),
    type: job.type,
    status: job.status,
    attempts: Number(job.attempts),
    maxAttempts:
      Number(job.max_attempts),
    nextAttemptAt:
      job.next_attempt_at,
    lastError:
      job.last_error,
    createdAt:
      job.created_at,
    updatedAt:
      job.updated_at,
    completedAt:
      job.completed_at
  };
}

module.exports = {
  enqueue,
  startWorker,
  stopWorker,
  getQueueStatus,
  getJob,
  processQueue
};