// CRUD (Create, Read, Update, Delete) operations for transactions.
const Transaction = require("../models/Transaction");

// POST /api/transactions
const addTransaction = async (req, res) => {
  try {
    const { type, category, amount, note, date } = req.body;

    if (!type || !category || !amount) {
      return res.status(400).json({ message: "Type, category and amount are required" });
    }

    const transaction = await Transaction.create({
      user: req.userId, // comes from the auth middleware
      type,
      category,
      amount,
      note,
      date: date || Date.now(),
    });

    res.status(201).json(transaction);
  } catch (error) {
    res.status(500).json({ message: "Could not add transaction", error: error.message });
  }
};

// GET /api/transactions  (only returns the logged-in user's own transactions)
const getTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find({ user: req.userId }).sort({ date: -1 });
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ message: "Could not fetch transactions", error: error.message });
  }
};

// PUT /api/transactions/:id
const updateTransaction = async (req, res) => {
  try {
    const transaction = await Transaction.findOne({ _id: req.params.id, user: req.userId });

    if (!transaction) {
      return res.status(404).json({ message: "Transaction not found" });
    }

    // Only update the fields that were actually sent
    const { type, category, amount, note, date } = req.body;
    if (type) transaction.type = type;
    if (category) transaction.category = category;
    if (amount !== undefined) transaction.amount = amount;
    if (note !== undefined) transaction.note = note;
    if (date) transaction.date = date;

    const updated = await transaction.save();
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: "Could not update transaction", error: error.message });
  }
};

// DELETE /api/transactions/:id
const deleteTransaction = async (req, res) => {
  try {
    const transaction = await Transaction.findOneAndDelete({ _id: req.params.id, user: req.userId });

    if (!transaction) {
      return res.status(404).json({ message: "Transaction not found" });
    }

    res.json({ message: "Transaction deleted" });
  } catch (error) {
    res.status(500).json({ message: "Could not delete transaction", error: error.message });
  }
};

module.exports = { addTransaction, getTransactions, updateTransaction, deleteTransaction };
