const express = require("express");
const cors = require("cors");
require("dotenv").config();
require("./schema");

const allowedOrigins = [
  "http://localhost:5500",
  "http://127.0.0.1:5500"
];


const authRoutes = require("./routes/auth.routes");
const widgetRoutes = require("./routes/widget.routes");
const submissionRoutes = require("./routes/submission.routes");
const dashboardRoutes =  require("./routes/dashboard.routes");
const promoRoutes = require("./routes/promo.routes");

const accountRoutes =require("./routes/account.routes");

const app = express();


app.use(
  cors({
    origin: (origin, callback) => {
      // Allow Postman/curl requests with no Origin
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Origin not allowed"));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json());

app.use("/auth", authRoutes);
app.use("/api/widgets", widgetRoutes);
app.use("/api/submissions", submissionRoutes);
app.use("/api/promos", promoRoutes);

app.use(
  "/api/account",
  accountRoutes
);

app.use(
  "/api/dashboard",
  dashboardRoutes
);
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Widget platform API is running",
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});