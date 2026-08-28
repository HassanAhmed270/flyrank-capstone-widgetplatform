const db = require("../database");


// ============================================================
// HELPER: FORMAT PROMO
// ============================================================

function formatPromo(promo) {
  const usedCount =
    Number(promo.used_count || 0);

  const maxUses =
    Number(promo.max_uses || 0);

  const expired =
    new Date(promo.expires_at).getTime() <
    Date.now();

  let status = "active";

  if (expired) {
    status = "expired";
  } else if (usedCount >= maxUses) {
    status = "used";
  }

  return {
    id: promo.id,

    submissionId:
      promo.submission_id,

    widgetId:
      promo.widget_id,

    widgetTitle:
      promo.widget_title,

    code:
      promo.code,

    discountPercentage:
      promo.discount_percentage,

    expiresAt:
      promo.expires_at,

    maxUses,

    usedCount,

    remainingUses:
      Math.max(
        0,
        maxUses - usedCount
      ),

    status,

    customer: {
      email:
        promo.customer_email || null,

      country:
        promo.customer_country || null,

      city:
        promo.customer_city || null
    },

    submissionCreatedAt:
      promo.submission_created_at || null
  };
}


// ============================================================
// GET OWNER PROMO CODES
// ============================================================

async function getOwnerPromoCodes(
  ownerId,
  filters = {}
) {
  let page =
    Number(filters.page) || 1;

  let limit =
    Number(filters.limit) || 10;

  page =
    Math.max(1, page);

  limit =
    Math.min(
      100,
      Math.max(1, limit)
    );

  const offset =
    (page - 1) * limit;

  const conditions = [
    "w.owner_id = ?"
  ];

  const params = [
    ownerId
  ];


  // ----------------------------------------------------------
  // Widget filter
  // ----------------------------------------------------------

  if (filters.widgetId) {
    const widgetId =
      Number(filters.widgetId);

    if (
      !Number.isInteger(widgetId) ||
      widgetId <= 0
    ) {
      const error =
        new Error(
          "Invalid widget ID"
        );

      error.status = 400;
      throw error;
    }

    conditions.push(
      "p.widget_id = ?"
    );

    params.push(widgetId);
  }


  // ----------------------------------------------------------
  // Code search
  // ----------------------------------------------------------

  if (filters.code) {
    conditions.push(
      "LOWER(p.code) LIKE ?"
    );

    params.push(
      `%${filters.code
        .trim()
        .toLowerCase()}%`
    );
  }


  // ----------------------------------------------------------
  // Status filter
  // ----------------------------------------------------------

  if (filters.status) {
    const status =
      filters.status
        .trim()
        .toLowerCase();

    if (
      ![
        "active",
        "expired",
        "used",
        "available"
      ].includes(status)
    ) {
      const error =
        new Error(
          "Invalid promo status"
        );

      error.status = 400;
      throw error;
    }

    if (
      status === "expired"
    ) {
      conditions.push(
        "datetime(p.expires_at) < datetime('now')"
      );
    }

    if (
      status === "used"
    ) {
      conditions.push(
        "p.used_count >= p.max_uses"
      );
    }

    if (
      status === "available" ||
      status === "active"
    ) {
      conditions.push(
        "p.used_count < p.max_uses"
      );

      conditions.push(
        "datetime(p.expires_at) >= datetime('now')"
      );
    }
  }


  const whereClause =
    conditions.join(" AND ");


  // ----------------------------------------------------------
  // Total
  // ----------------------------------------------------------

  const totalResult =
    db.prepare(`
      SELECT COUNT(*) AS total

      FROM promo_codes p

      INNER JOIN widgets w
        ON w.id = p.widget_id

      WHERE ${whereClause}
    `)
    .get(...params);


  const total =
    Number(totalResult.total);


  // ----------------------------------------------------------
  // Data
  // ----------------------------------------------------------

  const promos =
    db.prepare(`
      SELECT
        p.id,
        p.submission_id,
        p.widget_id,
        p.code,
        p.discount_percentage,
        p.expires_at,
        p.max_uses,
        p.used_count,

        w.title AS widget_title,

        s.email AS customer_email,
        s.country AS customer_country,
        s.city AS customer_city,
        s.created_at AS submission_created_at

      FROM promo_codes p

      INNER JOIN widgets w
        ON w.id = p.widget_id

      LEFT JOIN submissions s
        ON s.id = p.submission_id

      WHERE ${whereClause}

      ORDER BY p.id DESC

      LIMIT ? OFFSET ?
    `)
    .all(
      ...params,
      limit,
      offset
    );


  return {
    promos:
      promos.map(formatPromo),

    pagination: {
      page,
      limit,
      total,

      totalPages:
        Math.ceil(
          total / limit
        ),

      hasNextPage:
        page * limit < total,

      hasPreviousPage:
        page > 1
    }
  };
}


// ============================================================
// GET SINGLE OWNER PROMO
// ============================================================

async function getOwnerPromoCode(
  ownerId,
  promoId
) {
  const id =
    Number(promoId);

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    const error =
      new Error(
        "Invalid promo code ID"
      );

    error.status = 400;
    throw error;
  }


  const promo =
    db.prepare(`
      SELECT
        p.id,
        p.submission_id,
        p.widget_id,
        p.code,
        p.discount_percentage,
        p.expires_at,
        p.max_uses,
        p.used_count,

        w.title AS widget_title,

        s.email AS customer_email,
        s.country AS customer_country,
        s.city AS customer_city,
        s.created_at AS submission_created_at

      FROM promo_codes p

      INNER JOIN widgets w
        ON w.id = p.widget_id

      LEFT JOIN submissions s
        ON s.id = p.submission_id

      WHERE p.id = ?
        AND w.owner_id = ?
    `)
    .get(
      id,
      ownerId
    );


  if (!promo) {
    const error =
      new Error(
        "Promo code not found"
      );

    error.status = 404;
    throw error;
  }


  return formatPromo(
    promo
  );
}


// ============================================================
// PROMO SUMMARY
// ============================================================

async function getOwnerPromoSummary(
  ownerId
) {
  const result =
    db.prepare(`
      SELECT

        COUNT(p.id)
          AS total_promos,

        COALESCE(
          SUM(p.used_count),
          0
        ) AS total_redemptions,

        COUNT(
          CASE
            WHEN p.used_count >= p.max_uses
            THEN 1
          END
        ) AS fully_used,

        COUNT(
          CASE
            WHEN datetime(p.expires_at)
              < datetime('now')
            THEN 1
          END
        ) AS expired,

        COUNT(
          CASE
            WHEN p.used_count < p.max_uses
             AND datetime(p.expires_at)
                >= datetime('now')
            THEN 1
          END
        ) AS active

      FROM promo_codes p

      INNER JOIN widgets w
        ON w.id = p.widget_id

      WHERE w.owner_id = ?
    `)
    .get(ownerId);


  return {
    totalPromos:
      Number(
        result.total_promos
      ),

    totalRedemptions:
      Number(
        result.total_redemptions
      ),

    fullyUsed:
      Number(
        result.fully_used
      ),

    expired:
      Number(
        result.expired
      ),

    active:
      Number(
        result.active
      )
  };
}


// ============================================================
// FIND PROMO FOR VALIDATION
// ============================================================

function findPromoForValidation(
  widgetId,
  code
) {
  const promo =
    db.prepare(`
      SELECT
        p.id,
        p.submission_id,
        p.widget_id,
        p.code,
        p.discount_percentage,
        p.expires_at,
        p.max_uses,
        p.used_count,

        w.title AS widget_title,
        w.active AS widget_active

      FROM promo_codes p

      INNER JOIN widgets w
        ON w.id = p.widget_id

      WHERE p.widget_id = ?
        AND UPPER(p.code) = UPPER(?)
    `)
    .get(
      widgetId,
      code
    );

  return promo;
}


// ============================================================
// VALIDATE PROMO
// ============================================================

async function validatePromo(
  widgetId,
  code
) {
  const parsedWidgetId =
    Number(widgetId);

  if (
    !Number.isInteger(parsedWidgetId) ||
    parsedWidgetId <= 0
  ) {
    const error =
      new Error(
        "Invalid widget ID"
      );

    error.status = 400;
    throw error;
  }


  if (
    !code ||
    typeof code !== "string"
  ) {
    const error =
      new Error(
        "Promo code is required"
      );

    error.status = 400;
    throw error;
  }


  const cleanCode =
    code.trim().toUpperCase();


  const promo =
    findPromoForValidation(
      parsedWidgetId,
      cleanCode
    );


  if (!promo) {
    const error =
      new Error(
        "Invalid promo code"
      );

    error.status = 404;
    throw error;
  }


  // ----------------------------------------------------------
  // Widget must be active
  // ----------------------------------------------------------

  if (!promo.widget_active) {
    const error =
      new Error(
        "This widget is inactive"
      );

    error.status = 400;
    throw error;
  }


  // ----------------------------------------------------------
  // Expiration
  // ----------------------------------------------------------

  const expired =
    new Date(
      promo.expires_at
    ).getTime() < Date.now();

  if (expired) {
    const error =
      new Error(
        "Promo code has expired"
      );

    error.status = 400;
    throw error;
  }


  // ----------------------------------------------------------
  // Usage limit
  // ----------------------------------------------------------

  const usedCount =
    Number(
      promo.used_count || 0
    );

  const maxUses =
    Number(
      promo.max_uses || 0
    );


  if (
    usedCount >= maxUses
  ) {
    const error =
      new Error(
        "Promo code usage limit reached"
      );

    error.status = 400;
    throw error;
  }


  return {
    valid: true,

    promo: {
      id: promo.id,

      widgetId:
        promo.widget_id,

      code:
        promo.code,

      discountPercentage:
        promo.discount_percentage,

      expiresAt:
        promo.expires_at,

      maxUses,

      usedCount,

      remainingUses:
        maxUses - usedCount
    }
  };
}


// ============================================================
// REDEEM PROMO
// ============================================================

async function redeemPromo(
  widgetId,
  code
) {
  const parsedWidgetId =
    Number(widgetId);

  if (
    !Number.isInteger(parsedWidgetId) ||
    parsedWidgetId <= 0
  ) {
    const error =
      new Error(
        "Invalid widget ID"
      );

    error.status = 400;
    throw error;
  }


  if (
    !code ||
    typeof code !== "string"
  ) {
    const error =
      new Error(
        "Promo code is required"
      );

    error.status = 400;
    throw error;
  }


  const cleanCode =
    code.trim().toUpperCase();


  // ----------------------------------------------------------
  // Find promo
  // ----------------------------------------------------------

  const promo =
    findPromoForValidation(
      parsedWidgetId,
      cleanCode
    );


  if (!promo) {
    const error =
      new Error(
        "Invalid promo code"
      );

    error.status = 404;
    throw error;
  }


  // ----------------------------------------------------------
  // Widget active
  // ----------------------------------------------------------

  if (!promo.widget_active) {
    const error =
      new Error(
        "This widget is inactive"
      );

    error.status = 400;
    throw error;
  }


  // ----------------------------------------------------------
  // Expiration
  // ----------------------------------------------------------

  const expired =
    new Date(
      promo.expires_at
    ).getTime() < Date.now();

  if (expired) {
    const error =
      new Error(
        "Promo code has expired"
      );

    error.status = 400;
    throw error;
  }


  // ----------------------------------------------------------
  // Usage limit
  // ----------------------------------------------------------

  const usedCount =
    Number(
      promo.used_count || 0
    );

  const maxUses =
    Number(
      promo.max_uses || 0
    );

  if (
    usedCount >= maxUses
  ) {
    const error =
      new Error(
        "Promo code usage limit reached"
      );

    error.status = 400;
    throw error;
  }


  // ----------------------------------------------------------
  // Atomic redemption
  //
  // The WHERE conditions are repeated here so that the
  // usage count cannot exceed max_uses.
  // ----------------------------------------------------------

  const result =
    db.prepare(`
      UPDATE promo_codes

      SET used_count =
        used_count + 1

      WHERE id = ?
        AND widget_id = ?
        AND used_count < max_uses
        AND datetime(expires_at)
            >= datetime('now')
    `)
    .run(
      promo.id,
      parsedWidgetId
    );


  if (
    Number(result.changes) !== 1
  ) {
    const error =
      new Error(
        "Promo code could not be redeemed"
      );

    error.status = 409;
    throw error;
  }


  // ----------------------------------------------------------
  // Return latest state
  // ----------------------------------------------------------

  const updatedPromo =
    db.prepare(`
      SELECT
        p.id,
        p.submission_id,
        p.widget_id,
        p.code,
        p.discount_percentage,
        p.expires_at,
        p.max_uses,
        p.used_count,

        w.title AS widget_title

      FROM promo_codes p

      INNER JOIN widgets w
        ON w.id = p.widget_id

      WHERE p.id = ?
    `)
    .get(promo.id);


  const newUsedCount =
    Number(
      updatedPromo.used_count
    );

  const remainingUses =
    Math.max(
      0,
      Number(
        updatedPromo.max_uses
      ) - newUsedCount
    );


  return {
    redeemed: true,

    promo: {
      id:
        updatedPromo.id,

      widgetId:
        updatedPromo.widget_id,

      widgetTitle:
        updatedPromo.widget_title,

      code:
        updatedPromo.code,

      discountPercentage:
        updatedPromo.discount_percentage,

      expiresAt:
        updatedPromo.expires_at,

      maxUses:
        Number(
          updatedPromo.max_uses
        ),

      usedCount:
        newUsedCount,

      remainingUses
    }
  };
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