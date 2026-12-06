// "AI Insights" - this project uses a simple RULE-BASED engine, not an
// external AI API. This is easier to explain to a teacher because every
// suggestion has a clear, readable "if this, then suggest that" reason
// behind it - there is no hidden black-box model.
const Transaction = require("../models/Transaction");
const Budget = require("../models/Budget");

// GET /api/ai/insights?month=12&year=2026
const getInsights = async (req, res) => {
  try {
    const { month, year } = req.query;
    const now = new Date();
    const targetMonth = month ? Number(month) : now.getMonth() + 1;
    const targetYear = year ? Number(year) : now.getFullYear();

    const start = new Date(targetYear, targetMonth - 1, 1);
    const end = new Date(targetYear, targetMonth, 1);

    const transactions = await Transaction.find({
      user: req.userId,
      date: { $gte: start, $lt: end },
    });

    const budgets = await Budget.find({ user: req.userId, month: targetMonth, year: targetYear });

    const insights = [];

    // 1) Compare spending in each category against its budget
    const spendByCategory = {};
    let totalIncome = 0;
    let totalExpense = 0;

    transactions.forEach((t) => {
      if (t.type === "expense") {
        spendByCategory[t.category] = (spendByCategory[t.category] || 0) + t.amount;
        totalExpense += t.amount;
      } else {
        totalIncome += t.amount;
      }
    });

    budgets.forEach((budget) => {
      const spent = spendByCategory[budget.category] || 0;
      const percentUsed = budget.limitAmount > 0 ? (spent / budget.limitAmount) * 100 : 0;

      if (percentUsed >= 100) {
        insights.push({
          type: "warning",
          message: `You have crossed your "${budget.category}" budget: spent ${spent} out of ${budget.limitAmount}.`,
        });
      } else if (percentUsed >= 80) {
        insights.push({
          type: "caution",
          message: `You have used ${percentUsed.toFixed(0)}% of your "${budget.category}" budget. Slow down a little.`,
        });
      }
    });

    // 2) Overall savings rate for the month
    if (totalIncome > 0) {
      const savingsRate = ((totalIncome - totalExpense) / totalIncome) * 100;
      if (savingsRate < 0) {
        insights.push({
          type: "warning",
          message: "Your expenses are higher than your income this month. Review non-essential spending.",
        });
      } else if (savingsRate < 10) {
        insights.push({
          type: "caution",
          message: `You are saving only ${savingsRate.toFixed(0)}% of your income. Try to aim for at least 20%.`,
        });
      } else {
        insights.push({
          type: "positive",
          message: `Good job! You are saving ${savingsRate.toFixed(0)}% of your income this month.`,
        });
      }
    }

    // 3) Find the single biggest expense category
    const categories = Object.keys(spendByCategory);
    if (categories.length > 0) {
      const topCategory = categories.reduce((a, b) =>
        spendByCategory[a] > spendByCategory[b] ? a : b
      );
      insights.push({
        type: "info",
        message: `Your highest spending category this month is "${topCategory}" (${spendByCategory[topCategory]}).`,
      });
    }

    // If nothing could be said yet (e.g. brand new account), give a friendly default
    if (insights.length === 0) {
      insights.push({
        type: "info",
        message: "Add some transactions and a budget to start getting personalized insights.",
      });
    }

    res.json({ month: targetMonth, year: targetYear, insights });
  } catch (error) {
    res.status(500).json({ message: "Could not generate insights", error: error.message });
  }
};

module.exports = { getInsights };
