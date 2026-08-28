const db = require("../database");
const notificationService = require("./notification.service");
const geoService = require("./geo.service");


// ============================================================
// HELPERS
// ============================================================

function generatePromoCode() {
  const randomPart = Math.random()
    .toString(36)
    .substring(2, 8)
    .toUpperCase();

  return `SAVE-${randomPart}`;
}


function validatePositiveId(value, fieldName) {
  const id = Number(value);

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    const error = new Error(
      `Invalid ${fieldName}`
    );

    error.status = 400;
    throw error;
  }

  return id;
}


// ============================================================
// CREATE PUBLIC SUBMISSION
// ============================================================

async function createSubmission(
  widgetId,
  data,
  ip = null
) {

  const id =
    validatePositiveId(
      widgetId,
      "widget ID"
    );


  const {
    email,
    website
  } = data || {};


  // ----------------------------------------------------------
  // Honeypot
  // ----------------------------------------------------------

  if (
    website &&
    typeof website === "string" &&
    website.trim() !== ""
  ) {
    return {
      spam: true
    };
  }


  // ----------------------------------------------------------
  // Email validation
  // ----------------------------------------------------------

  if (
    !email ||
    typeof email !== "string"
  ) {
    const error =
      new Error(
        "Email is required"
      );

    error.status = 400;
    throw error;
  }


  const cleanEmail =
    email
      .trim()
      .toLowerCase();


  const emailRegex =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


  if (!emailRegex.test(cleanEmail)) {
    const error =
      new Error(
        "Invalid email address"
      );

    error.status = 400;
    throw error;
  }


  // ----------------------------------------------------------
  // Get active widget
  // ----------------------------------------------------------

  const widget =
    db
      .prepare(`
        SELECT
          id,
          owner_id,
          discount_percentage
        FROM widgets
        WHERE id = ?
          AND active = 1
      `)
      .get(id);


  if (!widget) {
    const error =
      new Error(
        "Widget not found"
      );

    error.status = 404;
    throw error;
  }


  // ----------------------------------------------------------
  // Geo information
  // ----------------------------------------------------------

  let geo = {
    country: null,
    city: null,
    provider: null
  };
  // ----------------------------------------------------------
// Prevent duplicate active promo for same email + widget
// ----------------------------------------------------------

const existingActivePromo = db
  .prepare(`
    SELECT
      p.id,
      p.code,
      p.discount_percentage,
      p.expires_at,
      p.max_uses,
      p.used_count
    FROM promo_codes p
    INNER JOIN submissions s
      ON s.id = p.submission_id
    WHERE s.widget_id = ?
      AND LOWER(s.email) = ?
      AND p.used_count < p.max_uses
      AND datetime(p.expires_at) >= datetime('now')
    ORDER BY p.id DESC
    LIMIT 1
  `)
  .get(
    widget.id,
    cleanEmail
  );

if (existingActivePromo) {
  return {
    spam: false,
    existingPromo: true,
    submissionId: null,
    email: cleanEmail,
    promoCode: existingActivePromo.code,
    discountPercentage:
      existingActivePromo.discount_percentage,
    expiresAt:
      existingActivePromo.expires_at,
    maxUses:
      Number(existingActivePromo.max_uses),
    usedCount:
      Number(existingActivePromo.used_count),
    remainingUses:
      Math.max(
        0,
        Number(existingActivePromo.max_uses) -
        Number(existingActivePromo.used_count)
      )
  };
}

  try {

    if (
      geoService &&
      typeof geoService.getGeoData === "function"
    ) {

      const geoResult =
        await geoService.getGeoData(
          ip
        );

      if (geoResult) {
        geo = {
          country:
            geoResult.country || null,

          city:
            geoResult.city || null,

          provider:
            geoResult.provider || null
        };
      }
    }

  } catch (error) {

    console.error(
      "Geo lookup failed:",
      error.message
    );
  }


  // ----------------------------------------------------------
  // Insert submission
  // ----------------------------------------------------------

  const submissionResult =
    db
      .prepare(`
        INSERT INTO submissions
        (
          widget_id,
          owner_id,
          email,
          ip,
          country,
          city,
          geo_provider
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        widget.id,
        widget.owner_id,
        cleanEmail,
        ip,
        geo.country,
        geo.city,
        geo.provider
      );


  const submissionId =
    Number(
      submissionResult.lastInsertRowid
    );


  // ----------------------------------------------------------
  // Generate promo
  // ----------------------------------------------------------

  let promoCode = generatePromoCode();

  let promoExists =
    db
      .prepare(`
        SELECT id
        FROM promo_codes
        WHERE code = ?
      `)
      .get(promoCode);


  while (promoExists) {

    promoCode =
      generatePromoCode();

    promoExists =
      db
        .prepare(`
          SELECT id
          FROM promo_codes
          WHERE code = ?
        `)
        .get(promoCode);
  }


  // ----------------------------------------------------------
  // Expiration
  // ----------------------------------------------------------

  const expiresAt =
    new Date(
      Date.now() +
      5 * 24 * 60 * 60 * 1000
    )
      .toISOString()
      .replace("T", " ")
      .substring(0, 19);


  // ----------------------------------------------------------
  // Insert promo
  // ----------------------------------------------------------

  db
    .prepare(`
      INSERT INTO promo_codes
      (
        submission_id,
        widget_id,
        code,
        discount_percentage,
        expires_at,
        max_uses
      )
      VALUES (?, ?, ?, ?, ?, 2)
    `)
    .run(
      submissionId,
      widget.id,
      promoCode,
      widget.discount_percentage,
      expiresAt
    );


  // ----------------------------------------------------------
  // Notification
  // ----------------------------------------------------------

  try {

    await notificationService.sendPromoNotification(
      cleanEmail,
      promoCode
    );

  } catch (error) {

    console.error(
      "Notification failed:",
      error.message
    );
  }


  return {

    spam: false,

    submissionId,

    email:
      cleanEmail,

    promoCode,

    discountPercentage:
      widget.discount_percentage,

    expiresAt,

    maxUses: 2
  };
}


// ============================================================
// GET OWNER SUBMISSIONS
// ============================================================

async function getOwnerSubmissions(
  ownerId,
  filters = {}
) {

  let page =
    Number(filters.page) || 1;

  let limit =
    Number(filters.limit) || 10;


  page =
    Math.max(
      1,
      page
    );


  limit =
    Math.min(
      100,
      Math.max(
        1,
        limit
      )
    );


  const offset =
    (page - 1) * limit;


  const conditions = [
    "s.owner_id = ?"
  ];


  const params = [
    ownerId
  ];


  // ----------------------------------------------------------
  // Widget filter
  // ----------------------------------------------------------

  if (
    filters.widgetId !== undefined &&
    filters.widgetId !== ""
  ) {

    const widgetId =
      validatePositiveId(
        filters.widgetId,
        "widget ID"
      );


    conditions.push(
      "s.widget_id = ?"
    );


    params.push(
      widgetId
    );
  }


  // ----------------------------------------------------------
  // Email search
  // ----------------------------------------------------------

  if (
    filters.email &&
    String(filters.email).trim()
  ) {

    conditions.push(
      "LOWER(s.email) LIKE ?"
    );


    params.push(
      `%${String(filters.email)
        .trim()
        .toLowerCase()}%`
    );
  }


  // ----------------------------------------------------------
  // Country filter
  // ----------------------------------------------------------

  if (
    filters.country &&
    String(filters.country).trim()
  ) {

    conditions.push(
      "LOWER(s.country) = ?"
    );


    params.push(
      String(filters.country)
        .trim()
        .toLowerCase()
    );
  }


  // ----------------------------------------------------------
  // City filter
  // ----------------------------------------------------------

  if (
    filters.city &&
    String(filters.city).trim()
  ) {

    conditions.push(
      "LOWER(s.city) = ?"
    );


    params.push(
      String(filters.city)
        .trim()
        .toLowerCase()
    );
  }


  const whereClause =
    conditions.join(" AND ");


  // ----------------------------------------------------------
  // Total
  // ----------------------------------------------------------

  const totalResult =
    db
      .prepare(`
        SELECT
          COUNT(*) AS total
        FROM submissions s
        WHERE ${whereClause}
      `)
      .get(
        ...params
      );


  const total =
    Number(
      totalResult.total
    );


  // ----------------------------------------------------------
  // Submission list
  // ----------------------------------------------------------

  const submissions =
    db
      .prepare(`
        SELECT

          s.id,

          s.widget_id,

          s.owner_id,

          s.email,

          s.ip,

          s.country,

          s.city,

          s.geo_provider,

          s.created_at,

          w.title AS widget_title,

          p.id AS promo_id,

          p.code AS promo_code,

          p.discount_percentage
            AS promo_discount_percentage,

          p.expires_at
            AS promo_expires_at,

          p.max_uses
            AS promo_max_uses,

          p.used_count
            AS promo_used_count

        FROM submissions s

        INNER JOIN widgets w
          ON w.id = s.widget_id

        LEFT JOIN promo_codes p
          ON p.submission_id = s.id

        WHERE ${whereClause}

        ORDER BY
          s.id DESC

        LIMIT ?
        OFFSET ?
      `)
      .all(
        ...params,
        limit,
        offset
      );


  return {

    submissions:
      submissions.map(
        (submission) => {

          const usedCount =
            Number(
              submission.promo_used_count || 0
            );

          const maxUses =
            Number(
              submission.promo_max_uses || 0
            );


          let promoStatus =
            null;


          if (
            submission.promo_id
          ) {

            const expired =
              submission.promo_expires_at &&
              new Date(
                submission.promo_expires_at
              ).getTime() < Date.now();


            if (expired) {
              promoStatus = "expired";
            } else if (
              usedCount >= maxUses
            ) {
              promoStatus = "used";
            } else {
              promoStatus = "active";
            }
          }


          return {

            id:
              submission.id,

            widgetId:
              submission.widget_id,

            widgetTitle:
              submission.widget_title,

            email:
              submission.email,

            ip:
              submission.ip,

            geo: {

              country:
                submission.country,

              city:
                submission.city,

              provider:
                submission.geo_provider
            },

            createdAt:
              submission.created_at,

            promo:
              submission.promo_id
                ? {
                    id:
                      submission.promo_id,

                    code:
                      submission.promo_code,

                    discountPercentage:
                      submission
                        .promo_discount_percentage,

                    expiresAt:
                      submission
                        .promo_expires_at,

                    maxUses,

                    usedCount,

                    remainingUses:
                      Math.max(
                        0,
                        maxUses - usedCount
                      ),

                    status:
                      promoStatus
                  }
                : null
          };
        }
      ),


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
// GET SINGLE OWNER SUBMISSION
// ============================================================

async function getOwnerSubmission(
  ownerId,
  submissionId
) {

  const id =
    validatePositiveId(
      submissionId,
      "submission ID"
    );


  const submission =
    db
      .prepare(`
        SELECT

          s.id,

          s.widget_id,

          s.owner_id,

          s.email,

          s.ip,

          s.country,

          s.city,

          s.geo_provider,

          s.created_at,

          w.title AS widget_title,

          w.description AS widget_description,

          p.id AS promo_id,

          p.code AS promo_code,

          p.discount_percentage
            AS promo_discount_percentage,

          p.expires_at
            AS promo_expires_at,

          p.max_uses
            AS promo_max_uses,

          p.used_count
            AS promo_used_count

        FROM submissions s

        INNER JOIN widgets w
          ON w.id = s.widget_id

        LEFT JOIN promo_codes p
          ON p.submission_id = s.id

        WHERE s.id = ?
          AND s.owner_id = ?
      `)
      .get(
        id,
        ownerId
      );


  if (!submission) {

    const error =
      new Error(
        "Submission not found"
      );

    error.status = 404;

    throw error;
  }


  const usedCount =
    Number(
      submission.promo_used_count || 0
    );


  const maxUses =
    Number(
      submission.promo_max_uses || 0
    );


  let promo = null;


  if (
    submission.promo_id
  ) {

    const expired =
      submission.promo_expires_at &&
      new Date(
        submission.promo_expires_at
      ).getTime() < Date.now();


    let status =
      "active";


    if (expired) {
      status = "expired";
    } else if (
      usedCount >= maxUses
    ) {
      status = "used";
    }


    promo = {

      id:
        submission.promo_id,

      code:
        submission.promo_code,

      discountPercentage:
        submission
          .promo_discount_percentage,

      expiresAt:
        submission
          .promo_expires_at,

      maxUses,

      usedCount,

      remainingUses:
        Math.max(
          0,
          maxUses - usedCount
        ),

      status
    };
  }


  return {

    id:
      submission.id,

    widget: {

      id:
        submission.widget_id,

      title:
        submission.widget_title,

      description:
        submission.widget_description
    },

    email:
      submission.email,

    ip:
      submission.ip,

    geo: {

      country:
        submission.country,

      city:
        submission.city,

      provider:
        submission.geo_provider
    },

    createdAt:
      submission.created_at,

    promo
  };
}


// ============================================================
// GET OWNER SUBMISSION SUMMARY
// ============================================================

async function getOwnerSubmissionSummary(
  ownerId
) {

  const result =
    db
      .prepare(`
        SELECT

          COUNT(*) AS total_submissions,

          COUNT(
            DISTINCT email
          ) AS unique_customers,

          COUNT(
            DISTINCT country
          ) AS countries,

          COUNT(
            DISTINCT city
          ) AS cities

        FROM submissions

        WHERE owner_id = ?
      `)
      .get(
        ownerId
      );


  const widgetBreakdown =
    db
      .prepare(`
        SELECT

          s.widget_id,

          w.title,

          COUNT(*) AS submissions,

          COUNT(
            DISTINCT s.email
          ) AS unique_customers

        FROM submissions s

        INNER JOIN widgets w
          ON w.id = s.widget_id

        WHERE s.owner_id = ?

        GROUP BY
          s.widget_id

        ORDER BY
          submissions DESC
      `)
      .all(
        ownerId
      );


  const geographicBreakdown =
    db
      .prepare(`
        SELECT

          country,

          city,

          COUNT(*) AS submissions

        FROM submissions

        WHERE owner_id = ?

        GROUP BY
          country,
          city

        ORDER BY
          submissions DESC
      `)
      .all(
        ownerId
      );


  return {

    totalSubmissions:
      Number(
        result.total_submissions
      ),

    uniqueCustomers:
      Number(
        result.unique_customers
      ),

    countries:
      Number(
        result.countries
      ),

    cities:
      Number(
        result.cities
      ),

    widgets:
      widgetBreakdown.map(
        (widget) => ({
          widgetId:
            widget.widget_id,

          title:
            widget.title,

          submissions:
            Number(
              widget.submissions
            ),

          uniqueCustomers:
            Number(
              widget.unique_customers
            )
        })
      ),

    geography:
      geographicBreakdown.map(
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
// EXPORTS
// ============================================================

module.exports = {

  createSubmission,

  getOwnerSubmissions,

  getOwnerSubmission,

  getOwnerSubmissionSummary
};