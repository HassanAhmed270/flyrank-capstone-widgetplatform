const rateLimit = require("express-rate-limit");

const submissionRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5, // maximum 5 requests per IP per minute

  standardHeaders: true,
  legacyHeaders: false,

  message: {
    message: "Too many submission requests. Please try again later.",
  },
});

module.exports = submissionRateLimiter;