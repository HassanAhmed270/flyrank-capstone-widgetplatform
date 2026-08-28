const express = require("express");

const promoController =
  require("../controllers/promo.controller");

const authenticate =
  require("../middleware/auth.middleware");

const router = express.Router();


// ============================================================
// PUBLIC PROMO OPERATIONS
// ============================================================

// Validate promo before applying it
router.post(
  "/validate",
  promoController.validatePromo
);


// Redeem promo after successful checkout
router.post(
  "/redeem",
  promoController.redeemPromo
);


// ============================================================
// OWNER PROMO MANAGEMENT
// ============================================================

// Promo summary
router.get(
  "/owner/summary",
  authenticate,
  promoController.getOwnerPromoSummary
);


// Promo list
router.get(
  "/owner",
  authenticate,
  promoController.getOwnerPromoCodes
);


// Single promo
router.get(
  "/owner/:id",
  authenticate,
  promoController.getOwnerPromoCode
);


module.exports = router;