const promoService =
  require("../services/promo.service");


// ============================================================
// GET OWNER PROMO CODES
// ============================================================

async function getOwnerPromoCodes(
  req,
  res
) {
  try {
    const {
      page = 1,
      limit = 10,
      widgetId,
      code,
      status
    } = req.query;


    const result =
      await promoService.getOwnerPromoCodes(
        req.user.userId,
        {
          page,
          limit,
          widgetId,
          code,
          status
        }
      );


    return res.status(200).json(
      result
    );

  } catch (error) {
    console.error(error);

    return res.status(
      error.status || 500
    ).json({
      message: error.message
    });
  }
}


// ============================================================
// GET SINGLE OWNER PROMO
// ============================================================

async function getOwnerPromoCode(
  req,
  res
) {
  try {
    const promo =
      await promoService.getOwnerPromoCode(
        req.user.userId,
        req.params.id
      );


    return res.status(200).json({
      promo
    });

  } catch (error) {
    console.error(error);

    return res.status(
      error.status || 500
    ).json({
      message: error.message
    });
  }
}


// ============================================================
// GET OWNER PROMO SUMMARY
// ============================================================

async function getOwnerPromoSummary(
  req,
  res
) {
  try {
    const summary =
      await promoService.getOwnerPromoSummary(
        req.user.userId
      );


    return res.status(200).json({
      summary
    });

  } catch (error) {
    console.error(error);

    return res.status(
      error.status || 500
    ).json({
      message: error.message
    });
  }
}


// ============================================================
// VALIDATE PROMO
// ============================================================

async function validatePromo(
  req,
  res
) {
  try {
    const {
      widgetId,
      code
    } = req.body;


    const result =
      await promoService.validatePromo(
        widgetId,
        code
      );


    return res.status(200).json(
      result
    );

  } catch (error) {
    console.error(error);

    return res.status(
      error.status || 500
    ).json({
      message: error.message
    });
  }
}


// ============================================================
// REDEEM PROMO
// ============================================================

async function redeemPromo(
  req,
  res
) {
  try {
    const {
      widgetId,
      code
    } = req.body;


    const result =
      await promoService.redeemPromo(
        widgetId,
        code
      );


    return res.status(200).json(
      result
    );

  } catch (error) {
    console.error(error);

    return res.status(
      error.status || 500
    ).json({
      message: error.message
    });
  }
}


// ============================================================
// EXPORTS
// ============================================================

module.exports = {
  getOwnerPromoCodes,
  getOwnerPromoCode,
  getOwnerPromoSummary,

  validatePromo,
  redeemPromo
};