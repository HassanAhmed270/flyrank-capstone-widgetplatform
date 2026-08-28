const widgetService =
  require("../services/widget.service");


// ==========================================
// CREATE WIDGET
// ==========================================

async function createWidget(req, res) {
  try {
    const widget =
      await widgetService.createWidget(
        req.user.userId,
        req.body
      );

    return res.status(201).json({
      message: "Widget created successfully",
      widget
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


// ==========================================
// GET OWNER WIDGETS
// ==========================================

async function getWidgets(req, res) {
  try {
    const widgets =
      await widgetService.getWidgets(
        req.user.userId
      );

    return res.status(200).json({
      widgets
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


// ==========================================
// GET SINGLE WIDGET
// ==========================================

async function getWidget(req, res) {
  try {
    const widget =
      await widgetService.getWidget(
        req.user.userId,
        Number(req.params.id)
      );

    return res.status(200).json({
      widget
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


// ==========================================
// GET PUBLIC WIDGET
// ==========================================

async function getPublicWidget(req, res) {
  try {
    const widget =
      await widgetService.getPublicWidget(
        Number(req.params.id)
      );

    return res.status(200).json({
      widget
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


// ==========================================
// GET EMBED SNIPPET
// ==========================================

async function getEmbedSnippet(req, res) {
  try {
    const widget = await widgetService.getWidget(
      req.user.userId,
      Number(req.params.id)
    );

    const baseUrl = (
      process.env.PUBLIC_BASE_URL ||
      `${req.protocol}://${req.get("host")}`
    ).replace(/\/$/, "");

    return res.status(200).json({
      widgetId: widget.id,
      snippet: `<script src="${baseUrl}/widget.v1.js?id=${widget.id}" defer></script>`
    });
  } catch (error) {
    console.error(error);

    return res.status(error.status || 500).json({
      message: error.message
    });
  }
}


// ==========================================
// UPDATE WIDGET
// ==========================================

async function updateWidget(req, res) {
  try {
    const widget =
      await widgetService.updateWidget(
        req.user.userId,
        Number(req.params.id),
        req.body
      );

    return res.status(200).json({
      message: "Widget updated successfully",
      widget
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


// ==========================================
// DELETE WIDGET
// ==========================================

async function deleteWidget(req, res) {
  try {
    const widget =
      await widgetService.deleteWidget(
        req.user.userId,
        Number(req.params.id)
      );

    return res.status(200).json({
      message: "Widget deleted successfully",
      widget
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


// ==========================================
// GET WIDGET STATS
// ==========================================

async function getWidgetStats(req, res) {
  try {
    const result =
      await widgetService.getWidgetStats(
        Number(req.params.widgetId),
        req.user.userId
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


// ==========================================
// GET ALL OWNER WIDGETS WITH STATS
// ==========================================

async function getOwnerWidgets(req, res) {
  try {
    const widgets =
      await widgetService.getOwnerWidgets(
        req.user.userId
      );

    return res.status(200).json({
      widgets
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


// ==========================================
// GET WIDGET ANALYTICS
// ==========================================

async function getWidgetAnalytics(req, res) {
  try {
    const {
      from,
      to
    } = req.query;

    const result =
      await widgetService.getWidgetAnalytics(
        Number(req.params.widgetId),
        req.user.userId,
        from,
        to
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


// ==========================================
// EXPORTS
// ==========================================

module.exports = {
  createWidget,
  getWidgets,
  getWidget,
  getPublicWidget,
  getEmbedSnippet,
  updateWidget,
  deleteWidget,
  getWidgetStats,
  getOwnerWidgets,
  getWidgetAnalytics
};