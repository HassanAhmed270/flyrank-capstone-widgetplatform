const express = require("express");

const widgetController =
  require("../controllers/widget.controller");

const authenticate =
  require("../middleware/auth.middleware");

const router = express.Router();


// ==========================================
// PUBLIC WIDGET
// ==========================================

router.get(
  "/:id/config",
  widgetController.getPublicWidget
);

router.get(
  "/:id/embed",
  authenticate,
  widgetController.getEmbedSnippet
);


// ==========================================
// OWNER WIDGET ROUTES
// ==========================================

// All owner widgets with statistics
router.get(
  "/owner",
  authenticate,
  widgetController.getOwnerWidgets
);

// Single widget statistics
router.get(
  "/:widgetId/stats",
  authenticate,
  widgetController.getWidgetStats
);

// Widget analytics / time series
router.get(
  "/:widgetId/analytics",
  authenticate,
  widgetController.getWidgetAnalytics
);


// ==========================================
// WIDGET CRUD
// ==========================================

// Create
router.post(
  "/",
  authenticate,
  widgetController.createWidget
);

// Get all
router.get(
  "/",
  authenticate,
  widgetController.getWidgets
);

// Get single
router.get(
  "/:id",
  authenticate,
  widgetController.getWidget
);

// Update
router.put(
  "/:id",
  authenticate,
  widgetController.updateWidget
);

// Delete
router.delete(
  "/:id",
  authenticate,
  widgetController.deleteWidget
);


module.exports = router;