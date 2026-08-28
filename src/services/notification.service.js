async function sendPromoNotification(email, promoCode) {
  console.log(
    `Promo notification → ${email} | Code: ${promoCode}`
  );

  return true;
}

module.exports = {
  sendPromoNotification,
};