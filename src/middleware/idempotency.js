const crypto = require('crypto');

const cache = new Map();

const IDEMPOTENCY_TTL = 10 * 60 * 1000;

function cleanup() {
  const now = Date.now();

  for (const [key, value] of cache.entries()) {
    if (now - value.createdAt > IDEMPOTENCY_TTL) {
      cache.delete(key);
    }
  }
}

function idempotencyKey(req, res, next) {
  cleanup();

  const key = req.get('Idempotency-Key');

  if (!key) {
    return res.status(400).json({
      message: 'Idempotency-Key header is required'
    });
  }

  if (key.length > 128) {
    return res.status(400).json({
      message: 'Invalid Idempotency-Key'
    });
  }

  const owner = req.user?.id || 'public';
  const fingerprint = crypto
    .createHash('sha256')
    .update(JSON.stringify(req.body))
    .digest('hex');

  const cacheKey = `${owner}:${req.params.widgetId}:${key}`;

  const existing = cache.get(cacheKey);

  if (existing) {
    if (existing.fingerprint !== fingerprint) {
      return res.status(409).json({
        message: 'Idempotency key was already used with different data'
      });
    }

    return res
      .status(existing.status)
      .json(existing.response);
  }

  req.idempotency = {
    cacheKey,
    fingerprint
  };

  res.storeIdempotencyResponse = (status, response) => {
    cache.set(cacheKey, {
      status,
      response,
      fingerprint,
      createdAt: Date.now()
    });
  };

  next();
}

module.exports = idempotencyKey;