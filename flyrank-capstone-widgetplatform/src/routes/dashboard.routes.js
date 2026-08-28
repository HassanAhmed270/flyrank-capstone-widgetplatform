const express = require("express");

const dashboardController =
  require("../controllers/dashboard.controller");

const authenticate =
  require("../middleware/auth.middleware");

const router = express.Router();


// ============================================================
// COMPLETE OWNER DASHBOARD
// ============================================================

router.get(
  "/",
  authenticate,
  dashboardController.getOwnerDashboard
);


// ============================================================
// DASHBOARD SUMMARY
// ============================================================

router.get(
  "/summary",
  authenticate,
  dashboardController.getOwnerDashboardSummary
);


module.exports = router;