const db = require("../database");


// ==========================================
// CREATE WIDGET
// ==========================================

async function createWidget(ownerId, data) {
  const {
    title,
    description,
    discountPercentage,
    buttonText,
  } = data;

  if (
    !title ||
    !description ||
    discountPercentage === undefined ||
    !buttonText
  ) {
    const error = new Error(
      "Title, description, discount percentage and button text are required"
    );

    error.status = 400;
    throw error;
  }

  if (
    !Number.isInteger(discountPercentage) ||
    discountPercentage < 1 ||
    discountPercentage > 100
  ) {
    const error = new Error(
      "Discount percentage must be between 1 and 100"
    );

    error.status = 400;
    throw error;
  }

  const result = db
    .prepare(`
      INSERT INTO widgets
      (
        owner_id,
        title,
        description,
        discount_percentage,
        button_text
      )
      VALUES (?, ?, ?, ?, ?)
    `)
    .run(
      ownerId,
      title,
      description,
      discountPercentage,
      buttonText
    );

  return db
    .prepare(`
      SELECT *
      FROM widgets
      WHERE id = ?
    `)
    .get(
      Number(result.lastInsertRowid)
    );
}


// ==========================================
// GET ALL OWNER WIDGETS
// ==========================================

async function getWidgets(ownerId) {
  return db
    .prepare(`
      SELECT *
      FROM widgets
      WHERE owner_id = ?
      ORDER BY created_at DESC
    `)
    .all(ownerId);
}


// ==========================================
// GET SINGLE OWNER WIDGET
// ==========================================

async function getWidget(ownerId, widgetId) {
  const widget = db
    .prepare(`
      SELECT *
      FROM widgets
      WHERE id = ?
        AND owner_id = ?
    `)
    .get(
      widgetId,
      ownerId
    );

  if (!widget) {
    const error = new Error(
      "Widget not found"
    );

    error.status = 404;
    throw error;
  }

  return widget;
}


// ==========================================
// UPDATE WIDGET
// ==========================================

async function updateWidget(
  ownerId,
  widgetId,
  data
) {
  const existingWidget =
    await getWidget(
      ownerId,
      widgetId
    );

  const title =
    data.title ??
    existingWidget.title;

  const description =
    data.description ??
    existingWidget.description;

  const discountPercentage =
    data.discountPercentage ??
    existingWidget.discount_percentage;

  const buttonText =
    data.buttonText ??
    existingWidget.button_text;

  const active =
    data.active ??
    existingWidget.active;

  if (
    !title ||
    !description ||
    !buttonText
  ) {
    const error = new Error(
      "Title, description and button text are required"
    );

    error.status = 400;
    throw error;
  }

  if (
    !Number.isInteger(discountPercentage) ||
    discountPercentage < 1 ||
    discountPercentage > 100
  ) {
    const error = new Error(
      "Discount percentage must be between 1 and 100"
    );

    error.status = 400;
    throw error;
  }

  const activeValue =
    active ? 1 : 0;

  db.prepare(`
    UPDATE widgets
    SET
      title = ?,
      description = ?,
      discount_percentage = ?,
      button_text = ?,
      active = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
      AND owner_id = ?
  `).run(
    title,
    description,
    discountPercentage,
    buttonText,
    activeValue,
    widgetId,
    ownerId
  );

  return getWidget(
    ownerId,
    widgetId
  );
}


// ==========================================
// DELETE WIDGET
// ==========================================

async function deleteWidget(
  ownerId,
  widgetId
) {
  const existingWidget =
    await getWidget(
      ownerId,
      widgetId
    );

  db.prepare(`
    DELETE FROM widgets
    WHERE id = ?
      AND owner_id = ?
  `).run(
    widgetId,
    ownerId
  );

  return existingWidget;
}


// ==========================================
// GET PUBLIC WIDGET CONFIG
// ==========================================

async function getPublicWidget(
  widgetId
) {
  const widget = db
    .prepare(`
      SELECT
        id,
        title,
        description,
        discount_percentage,
        button_text
      FROM widgets
      WHERE id = ?
        AND active = 1
    `)
    .get(widgetId);

  if (!widget) {
    const error = new Error(
      "Widget not found"
    );

    error.status = 404;
    throw error;
  }

  return widget;
}


// ==========================================
// GET SINGLE WIDGET STATS
// ==========================================

async function getWidgetStats(
  widgetId,
  ownerId
) {
  const widget = db
    .prepare(`
      SELECT
        id,
        title,
        discount_percentage,
        active
      FROM widgets
      WHERE id = ?
        AND owner_id = ?
    `)
    .get(
      widgetId,
      ownerId
    );

  if (!widget) {
    const error = new Error(
      "Widget not found"
    );

    error.status = 404;
    throw error;
  }

  const stats = db
    .prepare(`
      SELECT
        COUNT(DISTINCT s.id)
          AS total_submissions,

        COUNT(DISTINCT s.email)
          AS unique_customers,

        COUNT(DISTINCT p.id)
          AS total_promos,

        COALESCE(
          SUM(p.used_count),
          0
        ) AS total_redemptions

      FROM submissions s

      LEFT JOIN promo_codes p
        ON p.submission_id = s.id

      WHERE s.widget_id = ?
        AND s.owner_id = ?
    `)
    .get(
      widgetId,
      ownerId
    );

  const totalSubmissions =
    Number(
      stats.total_submissions
    );

  const totalRedemptions =
    Number(
      stats.total_redemptions
    );

  const conversionRate =
    totalSubmissions > 0
      ? (
          totalRedemptions /
          totalSubmissions
        ) * 100
      : 0;

  return {
    widget: {
      id: widget.id,
      title: widget.title,
      discountPercentage:
        widget.discount_percentage,
      active:
        Boolean(widget.active)
    },

    stats: {
      totalSubmissions,
      uniqueCustomers:
        Number(
          stats.unique_customers
        ),
      totalPromos:
        Number(
          stats.total_promos
        ),
      totalRedemptions,

      conversionRate:
        Number(
          conversionRate.toFixed(2)
        )
    }
  };
}


// ==========================================
// GET OWNER WIDGETS WITH STATS
// ==========================================

async function getOwnerWidgets(
  ownerId
) {
  const widgets = db
    .prepare(`
      SELECT
        w.id,
        w.title,
        w.description,
        w.discount_percentage,
        w.button_text,
        w.active,
        w.created_at,
        w.updated_at,

        COUNT(DISTINCT s.id)
          AS total_submissions,

        COUNT(DISTINCT p.id)
          AS total_promos,

        COALESCE(
          SUM(p.used_count),
          0
        ) AS total_redemptions

      FROM widgets w

      LEFT JOIN submissions s
        ON s.widget_id = w.id

      LEFT JOIN promo_codes p
        ON p.widget_id = w.id

      WHERE w.owner_id = ?

      GROUP BY w.id

      ORDER BY w.created_at DESC
    `)
    .all(ownerId);

  return widgets.map(
    (widget) => {
      const submissions =
        Number(
          widget.total_submissions
        );

      const redemptions =
        Number(
          widget.total_redemptions
        );

      return {
        id: widget.id,
        title: widget.title,
        description: widget.description,

        discountPercentage:
          widget.discount_percentage,

        buttonText:
          widget.button_text,

        active:
          Boolean(widget.active),

        createdAt:
          widget.created_at,

        updatedAt:
          widget.updated_at,

        stats: {
          totalSubmissions:
            submissions,

          totalPromos:
            Number(
              widget.total_promos
            ),

          totalRedemptions:
            redemptions,

          conversionRate:
            submissions > 0
              ? Number(
                  (
                    (redemptions /
                      submissions) *
                    100
                  ).toFixed(2)
                )
              : 0
        }
      };
    }
  );
}


// ==========================================
// WIDGET ANALYTICS
// ==========================================

async function getWidgetAnalytics(
  widgetId,
  ownerId,
  from,
  to
) {
  // Verify ownership first
  const widget = db
    .prepare(`
      SELECT
        id,
        title,
        discount_percentage,
        active
      FROM widgets
      WHERE id = ?
        AND owner_id = ?
    `)
    .get(
      widgetId,
      ownerId
    );

  if (!widget) {
    const error = new Error(
      "Widget not found"
    );

    error.status = 404;
    throw error;
  }


  // ========================================
  // Build date filters
  // ========================================

  const conditions = [
    "s.widget_id = ?",
    "s.owner_id = ?"
  ];

  const params = [
    widgetId,
    ownerId
  ];

  if (from) {
    conditions.push(
      "datetime(s.created_at) >= datetime(?)"
    );

    params.push(from);
  }

  if (to) {
    conditions.push(
      "datetime(s.created_at) <= datetime(?)"
    );

    params.push(to);
  }

  const whereClause =
    conditions.join(" AND ");


  // ========================================
  // Daily submissions
  // ========================================

  const dailySubmissions =
    db
      .prepare(`
        SELECT
          DATE(s.created_at)
            AS date,

          COUNT(*) AS submissions

        FROM submissions s

        WHERE ${whereClause}

        GROUP BY DATE(s.created_at)

        ORDER BY DATE(s.created_at) ASC
      `)
      .all(...params);


  // ========================================
  // Overall totals
  // ========================================

  const totals =
    db
      .prepare(`
        SELECT

          COUNT(DISTINCT s.id)
            AS total_submissions,

          COUNT(DISTINCT s.email)
            AS unique_customers,

          COUNT(DISTINCT p.id)
            AS total_promos,

          COALESCE(
            SUM(p.used_count),
            0
          ) AS total_redemptions

        FROM submissions s

        LEFT JOIN promo_codes p
          ON p.submission_id = s.id

        WHERE ${whereClause}
      `)
      .get(...params);


  const totalSubmissions =
    Number(
      totals.total_submissions
    );

  const totalRedemptions =
    Number(
      totals.total_redemptions
    );

  const conversionRate =
    totalSubmissions > 0
      ? (
          totalRedemptions /
          totalSubmissions
        ) * 100
      : 0;


  // ========================================
  // Geographic breakdown
  // ========================================

  const geographicBreakdown =
    db
      .prepare(`
        SELECT
          s.country,
          s.city,
          COUNT(*) AS submissions

        FROM submissions s

        WHERE ${whereClause}

        GROUP BY
          s.country,
          s.city

        ORDER BY submissions DESC
      `)
      .all(...params);


  return {
    widget: {
      id: widget.id,
      title: widget.title,
      discountPercentage:
        widget.discount_percentage,
      active:
        Boolean(widget.active)
    },

    period: {
      from: from || null,
      to: to || null
    },

    summary: {
      totalSubmissions,
      uniqueCustomers:
        Number(
          totals.unique_customers
        ),

      totalPromos:
        Number(
          totals.total_promos
        ),

      totalRedemptions,

      conversionRate:
        Number(
          conversionRate.toFixed(2)
        )
    },

    dailySubmissions,

    geographicBreakdown
  };
}


// ==========================================
// EXPORTS
// ==========================================

module.exports = {
  createWidget,
  getWidgets,
  getPublicWidget,
  getWidget,
  updateWidget,
  deleteWidget,
  getWidgetStats,
  getOwnerWidgets,
  getWidgetAnalytics
};