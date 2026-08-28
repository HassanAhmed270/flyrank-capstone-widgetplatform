const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_RETRY_DELAY_MS = 1000;

const queue = [];

let processing = false;
let jobCounter = 0;

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------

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

// ------------------------------------------------------------
// Failure alert
// ------------------------------------------------------------

function alertJobFailure(job, error) {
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

// ------------------------------------------------------------
// Process one job
// ------------------------------------------------------------

async function processJob(job) {
  const maxAttempts =
    getMaxAttempts();

  const retryDelay =
    getRetryDelay();

  while (
    job.attempts < maxAttempts
  ) {
    job.attempts += 1;

    console.log(
      `[JOB ${job.id}] ${job.type} attempt ${job.attempts}/${maxAttempts}`
    );

    try {
      await job.handler(
        job.payload
      );

      console.log(
        `[JOB ${job.id}] ${job.type} completed successfully`
      );

      return;
    } catch (error) {
      console.error(
        `[JOB ${job.id}] ${job.type} failed: ${error.message}`
      );

      if (
        job.attempts >= maxAttempts
      ) {
        alertJobFailure(
          job,
          error
        );

        return;
      }

      console.log(
        `[JOB ${job.id}] retrying in ${retryDelay}ms`
      );

      await sleep(
        retryDelay
      );
    }
  }
}

// ------------------------------------------------------------
// Worker loop
// ------------------------------------------------------------

async function processQueue() {
  if (processing) {
    return;
  }

  processing = true;

  try {
    while (
      queue.length > 0
    ) {
      const job =
        queue.shift();

      await processJob(
        job
      );
    }
  } finally {
    processing = false;

    // Handle a job added while the worker was finishing.
    if (
      queue.length > 0
    ) {
      setImmediate(
        processQueue
      );
    }
  }
}

// ------------------------------------------------------------
// Enqueue
// ------------------------------------------------------------

function enqueue(
  type,
  handler,
  payload = {}
) {
  if (
    typeof handler !== "function"
  ) {
    throw new TypeError(
      "Background job handler must be a function"
    );
  }

  jobCounter += 1;

  const job = {
    id: jobCounter,
    type,
    handler,
    payload,
    attempts: 0,
    createdAt:
      new Date().toISOString()
  };

  queue.push(job);

  console.log(
    `[JOB ${job.id}] ${type} queued`
  );

  // Do not await this.
  //
  // The worker starts independently from the HTTP request.
  setImmediate(
    processQueue
  );

  return {
    id: job.id,
    type: job.type
  };
}

// ------------------------------------------------------------
// Queue status
// ------------------------------------------------------------

function getQueueStatus() {
  return {
    queuedJobs:
      queue.length,

    processing,

    nextJobId:
      jobCounter + 1
  };
}

module.exports = {
  enqueue,
  getQueueStatus
};