const express = require("express");

const accountController =
  require("../controllers/account.controller");

const authenticate =
  require("../middleware/auth.middleware");

const router =
  express.Router();


// ============================================================
// GET PROFILE
// ============================================================

router.get(
  "/profile",
  authenticate,
  accountController.getProfile
);


// ============================================================
// UPDATE PROFILE
// ============================================================

router.put(
  "/profile",
  authenticate,
  accountController.updateProfile
);


// ============================================================
// CHANGE PASSWORD
// ============================================================

router.put(
  "/password",
  authenticate,
  accountController.changePassword
);


module.exports = router;