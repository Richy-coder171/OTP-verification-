// Prepares the numbers the frontend needs to draw charts and reports.
// All the "hard work" here is just grouping and adding up numbers -
// no special library is needed for this, plain JavaScript is enough.
const Transaction = require("../models/Transaction");

// GET /api/analytics/summary?month=12&year=2026
// Returns total income, total expense and balance for one month.
const getSummary = async (req, res) => {
  try {
    const { month, year } = req.query;
    const now = new Date();
    const targetMonth = month ? Number(month) : now.getMonth() + 1;
    const targetYear = year ? Number(year) : now.getFullYear();

    const start = new Date(targetYear, targetMonth - 1, 1);
    const end = new Date(targetYear, targetMonth, 1); // first day of next month

    const transactions = await Transaction.find({
      user: req.userId,
      date: { $gte: start, $lt: end },
    });

    let totalIncome = 0;
    let totalExpense = 0;

    transactions.forEach((t) => {
      if (t.type === "income") totalIncome += t.amount;
      else totalExpense += t.amount;
    });

    res.json({
      month: targetMonth,
      year: targetYear,
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
    });
  } catch (error) {
    res.status(500).json({ message: "Could not build summary", error: error.message });
  }
};

// GET /api/analytics/by-category?month=12&year=2026
// Returns total expense amount grouped by category - perfect for a pie chart.
const getSpendingByCategory = async (req, res) => {
  try {
    const { month, year } = req.query;
    const now = new Date();
    const targetMonth = month ? Number(month) : now.getMonth() + 1;
    const targetYear = year ? Number(year) : now.getFullYear();

    const start = new Date(targetYear, targetMonth - 1, 1);
    const end = new Date(targetYear, targetMonth, 1);

    const transactions = await Transaction.find({
      user: req.userId,
      type: "expense",
      date: { $gte: start, $lt: end },
    });

    // Build a plain object like { Food: 1200, Rent: 8000, Travel: 500 }
    const totals = {};
    transactions.forEach((t) => {
      totals[t.category] = (totals[t.category] || 0) + t.amount;
    });

    // Convert to an array of { category, amount } so it's easy to map into a chart
    const result = Object.keys(totals).map((category) => ({
      category,
      amount: totals[category],
    }));

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: "Could not build category report", error: error.message });
  }
};

// GET /api/analytics/monthly-trend?year=2026
// Returns income vs expense totals for all 12 months - perfect for a line/bar chart.
const getMonthlyTrend = async (req, res) => {
  try {
    const year = req.query.year ? Number(req.query.year) : new Date().getFullYear();

    const start = new Date(year, 0, 1);
    const end = new Date(year + 1, 0, 1);

    const transactions = await Transaction.find({
      user: req.userId,
      date: { $gte: start, $lt: end },
    });

    // Start with 12 empty months
    const months = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      income: 0,
      expense: 0,
    }));

    transactions.forEach((t) => {
      const monthIndex = new Date(t.date).getMonth(); // 0-11
      if (t.type === "income") months[monthIndex].income += t.amount;
      else months[monthIndex].expense += t.amount;
    });

    res.json(months);
  } catch (error) {
    res.status(500).json({ message: "Could not build monthly trend", error: error.message });
  }
};

module.exports = { getSummary, getSpendingByCategory, getMonthlyTrend };
