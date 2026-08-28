// ============================================================
// PROVIDER A
// ============================================================

async function providerA(ip) {
  // Deterministic failure used by tests.
  if (
    ip === "FAIL-A" ||
    ip === "FAIL-ALL"
  ) {
    throw new Error("Provider A unavailable");
  }

  // Simulated Provider A response.
  return {
    country: "Pakistan",
    city: "Karachi",
    provider: "provider-a",
  };
}


// ============================================================
// PROVIDER B
// ============================================================

async function providerB(ip) {
  // Deterministic failure used by tests.
  if (
    ip === "FAIL-B" ||
    ip === "FAIL-ALL"
  ) {
    throw new Error("Provider B unavailable");
  }

  // Simulated Provider B response.
  return {
    country: "Pakistan",
    city: "Lahore",
    provider: "provider-b",
  };
}


// ============================================================
// PUBLIC GEO LOOKUP
// ============================================================

async function getGeoData(ip) {

  // ----------------------------------------------------------
  // PROVIDER A
  // ----------------------------------------------------------

  try {

    const result =
      await providerA(ip);

    return normalizeGeoResult(
      result,
      "provider-a"
    );

  } catch (error) {

    console.log(
      "Geo Provider A failed:",
      error.message
    );
  }


  // ----------------------------------------------------------
  // PROVIDER B FALLBACK
  // ----------------------------------------------------------

  try {

    const result =
      await providerB(ip);

    return normalizeGeoResult(
      result,
      "provider-b"
    );

  } catch (error) {

    console.log(
      "Geo Provider B failed:",
      error.message
    );
  }


  // ----------------------------------------------------------
  // BOTH PROVIDERS FAILED
  // ----------------------------------------------------------
  //
  // Geo is optional enrichment.
  //
  // Never throw here.
  // The submission must continue without geo data.
  // ----------------------------------------------------------

  console.log(
    "Geo enrichment unavailable: all providers failed"
  );

  return {
    country: null,
    city: null,
    provider: null,
  };
}


// ============================================================
// RESULT NORMALIZATION
// ============================================================

function normalizeGeoResult(
  result,
  fallbackProvider
) {

  if (!result || typeof result !== "object") {
    return {
      country: null,
      city: null,
      provider: fallbackProvider,
    };
  }

  return {
    country:
      result.country || null,

    city:
      result.city || null,

    provider:
      result.provider ||
      fallbackProvider,
  };
}


// ============================================================
// EXPORTS
// ============================================================

module.exports = {
  getGeoData,
};