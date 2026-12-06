// Lets a user set and view category-wise monthly budgets.
const Budget = require("../models/Budget");

// POST /api/budgets  (create OR update a budget for a category/month/year)
const setBudget = async (req, res) => {
  try {
    const { category, limitAmount, month, year } = req.body;

    if (!category || limitAmount === undefined || !month || !year) {
      return res.status(400).json({ message: "category, limitAmount, month and year are required" });
    }

    // findOneAndUpdate with upsert: true means
    // "update it if it exists, otherwise create a new one"
    const budget = await Budget.findOneAndUpdate(
      { user: req.userId, category, month, year },
      { limitAmount },
      { new: true, upsert: true }
    );

    res.status(201).json(budget);
  } catch (error) {
    res.status(500).json({ message: "Could not save budget", error: error.message });
  }
};

// GET /api/budgets?month=12&year=2026
const getBudgets = async (req, res) => {
  try {
    const { month, year } = req.query;
    const filter = { user: req.userId };
    if (month) filter.month = Number(month);
    if (year) filter.year = Number(year);

    const budgets = await Budget.find(filter);
    res.json(budgets);
  } catch (error) {
    res.status(500).json({ message: "Could not fetch budgets", error: error.message });
  }
};

// DELETE /api/budgets/:id
const deleteBudget = async (req, res) => {
  try {
    const budget = await Budget.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!budget) {
      return res.status(404).json({ message: "Budget not found" });
    }
    res.json({ message: "Budget deleted" });
  } catch (error) {
    res.status(500).json({ message: "Could not delete budget", error: error.message });
  }
};

module.exports = { setBudget, getBudgets, deleteBudget };
