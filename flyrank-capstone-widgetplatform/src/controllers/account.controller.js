const accountService =
  require("../services/account.service");


// ============================================================
// GET PROFILE
// ============================================================

async function getProfile(
  req,
  res
) {

  try {

    const profile =
      await accountService.getOwnerProfile(
        req.user.userId
      );


    return res.status(200).json({
      profile
    });

  } catch (error) {

    console.error(error);

    return res.status(
      error.status || 500
    ).json({
      message:
        error.message
    });
  }
}


// ============================================================
// UPDATE PROFILE
// ============================================================

async function updateProfile(
  req,
  res
) {

  try {

    const profile =
      await accountService.updateOwnerProfile(
        req.user.userId,
        req.body
      );


    return res.status(200).json({
      message:
        "Profile updated successfully",

      profile
    });

  } catch (error) {

    console.error(error);

    return res.status(
      error.status || 500
    ).json({
      message:
        error.message
    });
  }
}


// ============================================================
// CHANGE PASSWORD
// ============================================================

async function changePassword(
  req,
  res
) {

  try {

    const result =
      await accountService.changePassword(
        req.user.userId,
        req.body
      );


    return res.status(200).json(
      result
    );

  } catch (error) {

    console.error(error);

    return res.status(
      error.status || 500
    ).json({
      message:
        error.message
    });
  }
}


// ============================================================
// EXPORTS
// ============================================================

module.exports = {
  getProfile,
  updateProfile,
  changePassword
};