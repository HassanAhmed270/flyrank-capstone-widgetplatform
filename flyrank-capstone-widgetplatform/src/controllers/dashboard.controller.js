const dashboardService =
  require("../services/dashboard.service");


// ============================================================
// GET OWNER DASHBOARD
// ============================================================

async function getOwnerDashboard(
  req,
  res
) {
  try {

    const dashboard =
      await dashboardService.getOwnerDashboard(
        req.user.userId
      );


    return res.status(200).json({
      dashboard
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
// GET OWNER DASHBOARD SUMMARY
// ============================================================

async function getOwnerDashboardSummary(
  req,
  res
) {
  try {

    const summary =
      await dashboardService.getOwnerDashboardSummary(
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
      message:
        error.message
    });
  }
}


// ============================================================
// EXPORTS
// ============================================================

module.exports = {
  getOwnerDashboard,
  getOwnerDashboardSummary
};