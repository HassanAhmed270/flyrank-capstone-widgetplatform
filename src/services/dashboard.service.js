const db = require("../database");


// ============================================================
// GET OWNER DASHBOARD
// ============================================================

async function getOwnerDashboard(ownerId) {

  // ----------------------------------------------------------
  // Verify owner
  // ----------------------------------------------------------

  const owner = db
    .prepare(`
      SELECT
        id,
        email
      FROM users
      WHERE id = ?
    `)
    .get(ownerId);

  if (!owner) {
    const error =
      new Error("Owner not found");

    error.status = 404;
    throw error;
  }


  // ----------------------------------------------------------
  // Widget statistics
  // ----------------------------------------------------------

  const widgetStats = db
    .prepare(`
      SELECT

        COUNT(*) AS total_widgets,

        COUNT(
          CASE
            WHEN active = 1
            THEN 1
          END
        ) AS active_widgets,

        COUNT(
          CASE
            WHEN active = 0
            THEN 1
          END
        ) AS inactive_widgets

      FROM widgets

      WHERE owner_id = ?
    `)
    .get(ownerId);


  // ----------------------------------------------------------
  // Submission + promo statistics
  // ----------------------------------------------------------

  const overallStats = db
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

      FROM widgets w

      LEFT JOIN submissions s
        ON s.widget_id = w.id
       AND s.owner_id = w.owner_id

      LEFT JOIN promo_codes p
        ON p.widget_id = w.id

      WHERE w.owner_id = ?
    `)
    .get(ownerId);


  const totalSubmissions =
    Number(
      overallStats.total_submissions
    );

  const totalRedemptions =
    Number(
      overallStats.total_redemptions
    );

  const conversionRate =
    totalSubmissions > 0
      ? (
          totalRedemptions /
          totalSubmissions
        ) * 100
      : 0;


  // ----------------------------------------------------------
  // Per-widget performance
  // ----------------------------------------------------------

  const widgetPerformance = db
    .prepare(`
      SELECT

        w.id,
        w.title,
        w.active,
        w.discount_percentage,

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

      FROM widgets w

      LEFT JOIN submissions s
        ON s.widget_id = w.id
       AND s.owner_id = w.owner_id

      LEFT JOIN promo_codes p
        ON p.widget_id = w.id

      WHERE w.owner_id = ?

      GROUP BY w.id

      ORDER BY total_submissions DESC
    `)
    .all(ownerId);


  const formattedWidgets =
    widgetPerformance.map(
      (widget) => {

        const submissions =
          Number(
            widget.total_submissions
          );

        const redemptions =
          Number(
            widget.total_redemptions
          );

        const conversion =
          submissions > 0
            ? (
                redemptions /
                submissions
              ) * 100
            : 0;


        return {
          id:
            widget.id,

          title:
            widget.title,

          active:
            Boolean(widget.active),

          discountPercentage:
            widget.discount_percentage,

          stats: {
            totalSubmissions:
              submissions,

            uniqueCustomers:
              Number(
                widget.unique_customers
              ),

            totalPromos:
              Number(
                widget.total_promos
              ),

            totalRedemptions:
              redemptions,

            conversionRate:
              Number(
                conversion.toFixed(2)
              )
          }
        };
      }
    );


  // ----------------------------------------------------------
  // Daily submission trend
  // ----------------------------------------------------------

  const submissionTrend = db
    .prepare(`
      SELECT

        DATE(s.created_at)
          AS date,

        COUNT(*) AS submissions

      FROM submissions s

      INNER JOIN widgets w
        ON w.id = s.widget_id

      WHERE w.owner_id = ?

      GROUP BY DATE(s.created_at)

      ORDER BY DATE(s.created_at) ASC
    `)
    .all(ownerId);


  // ----------------------------------------------------------
  // Daily redemption trend
  //
  // promo_codes does not need a created_at column.
  // We use the submission date associated with the promo.
  // ----------------------------------------------------------

  const redemptionTrend = db
    .prepare(`
      SELECT

        DATE(s.created_at)
          AS date,

        COALESCE(
          SUM(p.used_count),
          0
        ) AS redemptions

      FROM promo_codes p

      INNER JOIN widgets w
        ON w.id = p.widget_id

      INNER JOIN submissions s
        ON s.id = p.submission_id

      WHERE w.owner_id = ?

      GROUP BY DATE(s.created_at)

      ORDER BY DATE(s.created_at) ASC
    `)
    .all(ownerId);


  // ----------------------------------------------------------
  // Geographic breakdown
  // ----------------------------------------------------------

  const geographicStats = db
    .prepare(`
      SELECT

        s.country,
        s.city,

        COUNT(*) AS submissions

      FROM submissions s

      INNER JOIN widgets w
        ON w.id = s.widget_id

      WHERE w.owner_id = ?

      GROUP BY
        s.country,
        s.city

      ORDER BY submissions DESC
    `)
    .all(ownerId);


  // ----------------------------------------------------------
  // Promo status overview
  // ----------------------------------------------------------

  const promoStatus = db
    .prepare(`
      SELECT

        COUNT(
          CASE
            WHEN
              p.used_count < p.max_uses
              AND datetime(p.expires_at)
                  >= datetime('now')
            THEN 1
          END
        ) AS active,

        COUNT(
          CASE
            WHEN
              p.used_count >= p.max_uses
            THEN 1
          END
        ) AS used,

        COUNT(
          CASE
            WHEN
              datetime(p.expires_at)
                < datetime('now')
            THEN 1
          END
        ) AS expired

      FROM promo_codes p

      INNER JOIN widgets w
        ON w.id = p.widget_id

      WHERE w.owner_id = ?
    `)
    .get(ownerId);


  // ----------------------------------------------------------
  // Final dashboard
  // ----------------------------------------------------------

  return {

    owner: {
      id:
        owner.id,

      email:
        owner.email
    },


    widgets: {
      total:
        Number(
          widgetStats.total_widgets
        ),

      active:
        Number(
          widgetStats.active_widgets
        ),

      inactive:
        Number(
          widgetStats.inactive_widgets
        )
    },


    overview: {

      totalSubmissions,

      uniqueCustomers:
        Number(
          overallStats.unique_customers
        ),

      totalPromos:
        Number(
          overallStats.total_promos
        ),

      totalRedemptions,

      conversionRate:
        Number(
          conversionRate.toFixed(2)
        )
    },


    promoStatus: {

      active:
        Number(
          promoStatus.active
        ),

      used:
        Number(
          promoStatus.used
        ),

      expired:
        Number(
          promoStatus.expired
        )
    },


    widgetPerformance:
      formattedWidgets,


    submissionTrend:
      submissionTrend.map(
        (item) => ({
          date:
            item.date,

          submissions:
            Number(
              item.submissions
            )
        })
      ),


    redemptionTrend:
      redemptionTrend.map(
        (item) => ({
          date:
            item.date,

          redemptions:
            Number(
              item.redemptions
            )
        })
      ),


    geographicStats:
      geographicStats.map(
        (item) => ({
          country:
            item.country,

          city:
            item.city,

          submissions:
            Number(
              item.submissions
            )
        })
      )
  };
}


// ============================================================
// GET OWNER DASHBOARD SUMMARY ONLY
// ============================================================

async function getOwnerDashboardSummary(
  ownerId
) {

  const result = db
    .prepare(`
      SELECT

        COUNT(DISTINCT w.id)
          AS total_widgets,

        COUNT(
          DISTINCT CASE
            WHEN w.active = 1
            THEN w.id
          END
        ) AS active_widgets,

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

      FROM widgets w

      LEFT JOIN submissions s
        ON s.widget_id = w.id

      LEFT JOIN promo_codes p
        ON p.widget_id = w.id

      WHERE w.owner_id = ?
    `)
    .get(ownerId);


  const totalSubmissions =
    Number(
      result.total_submissions
    );

  const totalRedemptions =
    Number(
      result.total_redemptions
    );


  return {

    totalWidgets:
      Number(
        result.total_widgets
      ),

    activeWidgets:
      Number(
        result.active_widgets
      ),

    totalSubmissions,

    uniqueCustomers:
      Number(
        result.unique_customers
      ),

    totalPromos:
      Number(
        result.total_promos
      ),

    totalRedemptions,

    conversionRate:
      totalSubmissions > 0
        ? Number(
            (
              (
                totalRedemptions /
                totalSubmissions
              ) * 100
            ).toFixed(2)
          )
        : 0
  };
}


// ============================================================
// EXPORTS
// ============================================================

module.exports = {
  getOwnerDashboard,
  getOwnerDashboardSummary
};