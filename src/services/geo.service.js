async function providerA(ip) {
  // Simulated Provider A
  if (ip === "FAIL-A") {
    throw new Error("Provider A unavailable");
  }

  return {
    country: "Pakistan",
    city: "Karachi",
    provider: "provider-a",
  };
}

async function providerB(ip) {
  // Simulated Provider B
  if (ip === "FAIL-B") {
    throw new Error("Provider B unavailable");
  }

  return {
    country: "Pakistan",
    city: "Lahore",
    provider: "provider-b",
  };
}

async function getGeoData(ip) {
  try {
    return await providerA(ip);
  } catch (error) {
    console.log("Geo Provider A failed:", error.message);
  }

  try {
    return await providerB(ip);
  } catch (error) {
    console.log("Geo Provider B failed:", error.message);
  }

  return {
    country: null,
    city: null,
    provider: null,
  };
}

module.exports = {
  getGeoData,
};