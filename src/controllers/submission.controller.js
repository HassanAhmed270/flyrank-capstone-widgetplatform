const submissionService =
  require("../services/submission.service");


// ============================================================
// CREATE PUBLIC SUBMISSION
// ============================================================

async function createSubmission(req, res) {
  try {
    const result =
      await submissionService.createSubmission(
        req.params.widgetId,
        req.body,
        req.ip
      );

    // --------------------------------------------------------
    // Silently accept spam
    // --------------------------------------------------------

    if (result.spam) {
      return res.status(200).json({
        message: "Submission received successfully"
      });
    }

    // --------------------------------------------------------
    // Existing active promo
    // --------------------------------------------------------

    if (result.existingPromo) {
      return res.status(200).json({
        message:
          "An active promo code already exists for this email",
        promo: result
      });
    }

    // --------------------------------------------------------
    // New submission
    // --------------------------------------------------------

    return res.status(201).json({
      message: "Submission received successfully",
      promo: result
    });

  } catch (error) {
    console.error("Submission error:", error);

    return res.status(
      Number.isInteger(error.status)
        ? error.status
        : 500
    ).json({
      message:
        error.status
          ? error.message
          : "Internal server error"
    });
  }
}


// ============================================================
// GET OWNER SUBMISSIONS
// ============================================================

async function getOwnerSubmissions(
  req,
  res
) {

  try {

    const result =
      await submissionService.getOwnerSubmissions(
        req.user.userId,
        req.query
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
// GET SINGLE OWNER SUBMISSION
// ============================================================

async function getOwnerSubmission(
  req,
  res
) {

  try {

    const submission =
      await submissionService.getOwnerSubmission(
        req.user.userId,
        req.params.id
      );


    return res.status(200).json({
      submission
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
// GET OWNER SUBMISSION SUMMARY
// ============================================================

async function getOwnerSubmissionSummary(
  req,
  res
) {

  try {

    const summary =
      await submissionService.getOwnerSubmissionSummary(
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

  createSubmission,

  getOwnerSubmissions,

  getOwnerSubmission,

  getOwnerSubmissionSummary
};