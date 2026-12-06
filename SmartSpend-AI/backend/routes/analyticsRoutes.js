const express = require("express");
const router = express.Router();
const protect = require("../middleware/auth");
const {
  getSummary,
  getSpendingByCategory,
  getMonthlyTrend,
} = require("../controllers/analyticsController");

router.use(protect);

router.get("/summary", getSummary);
router.get("/by-category", getSpendingByCategory);
router.get("/monthly-trend", getMonthlyTrend);

module.exports = router;
