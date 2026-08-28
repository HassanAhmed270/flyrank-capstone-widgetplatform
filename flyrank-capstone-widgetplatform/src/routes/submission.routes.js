const express = require("express");

const submissionController =
  require("../controllers/submission.controller");

const authenticate =
  require("../middleware/auth.middleware");

const submissionRateLimiter =
  require("../middleware/submission-rate-limit.middleware");

const {
  validateSubmission
} = require("../validators/submission.validator");

const router = express.Router();

// ============================================================
// PUBLIC SUBMISSION
// ============================================================
//
// Order:
//
// 1. Rate limit
// 2. Validate request body
// 3. Controller
//
// This keeps malformed requests out of business logic and
// prevents bursts from reaching the service layer.
//
router.post(
  "/:widgetId",
  submissionRateLimiter,
  validateSubmission,
  submissionController.createSubmission
);

// ============================================================
// OWNER SUBMISSION SUMMARY
// ============================================================

router.get(
  "/owner/summary",
  authenticate,
  submissionController.getOwnerSubmissionSummary
);

// ============================================================
// OWNER SUBMISSION LIST
// ============================================================

router.get(
  "/owner",
  authenticate,
  submissionController.getOwnerSubmissions
);

// ============================================================
// OWNER SINGLE SUBMISSION
// ============================================================

router.get(
  "/owner/:id",
  authenticate,
  submissionController.getOwnerSubmission
);

module.exports = router;