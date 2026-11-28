const path = require("path");
const express = require("express");
const dotEnv = require("dotenv");
const mongoose = require("mongoose");
const authRoutes = require("./routes/authRoutes");

dotEnv.config();

const app = express();
const port = process.env.PORT || 3000;
const localDemoMode = process.env.LOCAL_DEMO_MODE === "true";

const requiredSettings = [
  "MONGODB_URL",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "EMAIL_FROM",
  "OTP_HASH_SECRET",
];

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use("/api/auth", authRoutes);

app.get("/api/health", (request, response) => {
  response.send({ status: "ok" });
});

app.use((error, request, response, next) => {
  const statusCode = error.status || 500;
  const message =
    statusCode === 400
      ? "The request body must contain valid JSON."
      : "Something went wrong. Please try again.";
  response.status(statusCode).send({ message });
});

const startServer = async () => {
  if (localDemoMode) {
    process.env.OTP_HASH_SECRET ||= "local-demo-only-secret-not-for-production";
    app.listen(port, "127.0.0.1", () => {
      console.log(`Local demo server started at http://127.0.0.1:${port}`);
      console.log("OTP codes will be printed here. Data is kept in memory.");
    });
    return;
  }

  const missingSettings = requiredSettings.filter(
    (setting) => !process.env[setting],
  );

  if (missingSettings.length > 0) {
    console.error(
      `Missing environment settings: ${missingSettings.join(", ")}`,
    );
    process.exit(1);
  }

  if (process.env.OTP_HASH_SECRET.length < 32) {
    console.error("OTP_HASH_SECRET must contain at least 32 characters");
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGODB_URL);
    console.log("DB Connected Successfully");
    app.listen(port, () => {
      console.log(`Server started at ${port}`);
    });
  } catch (error) {
    console.error("Unable to connect to MongoDB");
    process.exit(1);
  }
};

startServer();
