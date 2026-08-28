const express = require("express");
const cors = require("cors");

require("dotenv").config();

require("./schema");

const authRoutes = require("./routes/auth.routes");
const widgetRoutes = require("./routes/widget.routes");
const submissionRoutes = require("./routes/submission.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const promoRoutes = require("./routes/promo.routes");
const accountRoutes = require("./routes/account.routes");
const jobService =require("./services/job.service");

const app = express();

const allowedOrigins = [
  "http://localhost:5500",
  "http://127.0.0.1:5500"
];

// ============================================================
// CORS
// ============================================================

app.use(
  cors({
    origin: (origin, callback) => {
      // curl/Postman/non-browser requests
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new Error("Origin not allowed")
      );
    },

    methods: [
      "GET",
      "POST",
      "OPTIONS"
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization"
    ]
  })
);

// ============================================================
// BODY SIZE PROTECTION
// ============================================================
//
// 10 KB is far more than the current widget submission needs.
//
// This prevents an oversized JSON body from reaching the
// controller/service.
//
// Express produces entity.too.large when the limit is exceeded.
// The error handler below converts that into a clean 413.
// ============================================================

app.use(
  express.json({
    limit: "10kb"
  })
);

// ============================================================
// ROUTES
// ============================================================

app.use("/auth", authRoutes);

app.use(
  "/api/widgets",
  widgetRoutes
);

app.use(
  "/api/submissions",
  submissionRoutes
);

app.use(
  "/api/promos",
  promoRoutes
);

app.use(
  "/api/account",
  accountRoutes
);

app.use(
  "/api/dashboard",
  dashboardRoutes
);

// ============================================================
// HEALTH
// ============================================================

app.get("/health", (req, res) => {
  return res.status(200).json({
    status: "ok",
    message: "Widget platform API is running"
  });
});

// ============================================================
// JSON BODY / CORS / GENERAL ERROR HANDLER
// ============================================================

app.use((error, req, res, next) => {
  // ----------------------------------------------------------
  // Oversized JSON body
  // ----------------------------------------------------------

  if (
    error &&
    error.type === "entity.too.large"
  ) {
    return res.status(413).json({
      message:
        "Request payload is too large"
    });
  }

  // ----------------------------------------------------------
  // Invalid JSON
  // ----------------------------------------------------------

  if (
    error instanceof SyntaxError &&
    error.status === 400 &&
    "body" in error
  ) {
    return res.status(400).json({
      message: "Invalid JSON payload"
    });
  }

  // ----------------------------------------------------------
  // CORS
  // ----------------------------------------------------------

  if (
    error &&
    error.message === "Origin not allowed"
  ) {
    return res.status(403).json({
      message: "Origin not allowed"
    });
  }

  // ----------------------------------------------------------
  // Anything unexpected
  // ----------------------------------------------------------

  console.error(
    "Unhandled application error:",
    error
  );

  return res.status(500).json({
    message: "Internal server error"
  });
});

// ============================================================
// START
// ============================================================

const PORT =
  process.env.PORT || 3000;

const server =
  app.listen(PORT, () => {
    console.log(
      `Server running on http://localhost:${PORT}`
    );

    jobService.startWorker();
  });
// ============================================================
// GRACEFUL SHUTDOWN
// ============================================================

function shutdown(signal) {
  console.log(
    `${signal} received. Shutting down server.`
  );

  jobService.stopWorker();

  server.close(() => {
    process.exit(0);
  });

  setTimeout(() => {
    process.exit(0);
  }, 5000).unref();
}

process.on(
  "SIGINT",
  () => shutdown("SIGINT")
);

process.on(
  "SIGTERM",
  () => shutdown("SIGTERM")
);