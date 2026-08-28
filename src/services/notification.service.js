async function sendPromoNotification(
  email,
  promoCode
) {
  if (
    !email ||
    typeof email !== "string"
  ) {
    throw new Error(
      "Notification email is invalid"
    );
  }

  if (
    !promoCode ||
    typeof promoCode !== "string"
  ) {
    throw new Error(
      "Notification promo code is invalid"
    );
  }

  // ----------------------------------------------------------
  // Deterministic failure switch
  // ----------------------------------------------------------
  //
  // Used only to prove the retry/failure requirement.
  //
  // .env:
  // NOTIFICATION_FORCE_FAILURE=true
  //
  // Never enable this in normal operation.
  // ----------------------------------------------------------

  if (
    String(
      process.env.NOTIFICATION_FORCE_FAILURE
    ).toLowerCase() === "true"
  ) {
    throw new Error(
      "Forced notification failure for testing"
    );
  }

  // ----------------------------------------------------------
  // Demo notification
  // ----------------------------------------------------------

  console.log(
    `Promo notification → ${email} | Code: ${promoCode}`
  );

  return true;
}

module.exports = {
  sendPromoNotification
};