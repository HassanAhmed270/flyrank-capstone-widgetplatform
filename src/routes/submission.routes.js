const express = require("express");

const submissionController =
  require("../controllers/submission.controller");

const authenticate =
  require("../middleware/auth.middleware");

const router =
  express.Router();


// ============================================================
// PUBLIC SUBMISSION
// ============================================================

router.post(
  "/:widgetId",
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