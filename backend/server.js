const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "4mb" }));

const JWT_SECRET =
  process.env.JWT_SECRET || "your-secret-key-change-in-production";

// User Schema for authentication
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    signature: {
      type: String,
      default: null,
    },
  },
  { timestamps: true },
);

// Hash password before saving
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Method to compare passwords
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);

// Auth middleware to verify JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "No token provided" });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ message: "Invalid or expired token" });
    }
    req.userId = decoded.userId;
    next();
  });
};

const transactionSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      default: Date.now,
    },
    description: {
      type: String,
      default: "",
    },
    credit: {
      type: Number,
      default: 0,
    },
    debit: {
      type: Number,
      default: 0,
    },
    amount: {
      type: Number,
      default: 0,
    },
    type: {
      type: String,
      enum: ["Credit", "Payment"],
      default: undefined,
    },
    note: {
      type: String,
      default: "",
    },
  },
  { _id: false },
);

const calculateTotalDue = (transactions = []) => {
  return transactions.reduce((balance, tx) => {
    const credit =
      Number(tx.credit) || (tx.type === "Payment" ? Number(tx.amount) || 0 : 0);
    const debit =
      Number(tx.debit) || (tx.type === "Credit" ? Number(tx.amount) || 0 : 0);
    return balance + debit - credit;
  }, 0);
};

const customerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    clientId: {
      type: String,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    phoneNumber: {
      type: String,
      required: false,
      default: "",
      trim: true,
    },
    totalDue: {
      type: Number,
      default: 0,
    },
    transactions: {
      type: [transactionSchema],
      default: [],
    },
  },
  { timestamps: true },
);

// Compound unique index for user-specific clientId
customerSchema.index({ userId: 1, clientId: 1 }, { unique: true });

// Pre-save hook to auto-calculate totalDue from transactions
customerSchema.pre("save", function (next) {
  this.totalDue = calculateTotalDue(this.transactions || []);
  next();
});

const Customer = mongoose.model("Customer", customerSchema);

const expenseCategories = [
  "Food",
  "Transportation",
  "Education",
  "Entertainment",
  "Study material",
  "Health",
  "Utility bills",
  "Material",
];

const expensePaymentMethods = ["eSewa", "Khalti", "Mobile banking", "Cash"];

const expenseSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    clientId: { type: String, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    category: { type: String, enum: expenseCategories, required: true },
    paymentMethod: {
      type: String,
      enum: expensePaymentMethods,
      required: true,
    },
    description: { type: String, default: "" },
    date: { type: Date, required: true },
  },
  { timestamps: true },
);

expenseSchema.index({ userId: 1, clientId: 1 }, { unique: true });
expenseSchema.index({ userId: 1, date: -1, _id: -1 });

const Expense = mongoose.model("Expense", expenseSchema);

const globalForMongoose = globalThis;
let cachedConnection = globalForMongoose._mongooseConnection;

if (!cachedConnection) {
  cachedConnection = globalForMongoose._mongooseConnection = {
    conn: null,
    promise: null,
  };
}

async function connectToDatabase() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not set");
  }

  if (cachedConnection.conn) {
    return cachedConnection.conn;
  }

  if (!cachedConnection.promise) {
    cachedConnection.promise = mongoose.connect(process.env.MONGODB_URI);
  }

  cachedConnection.conn = await cachedConnection.promise;
  return cachedConnection.conn;
}

const ensureDatabaseConnection = async (_req, res, next) => {
  try {
    await connectToDatabase();
    next();
  } catch (error) {
    return res.status(500).json({
      message: "Database connection failed",
      error: error.message,
    });
  }
};

// Auth Endpoints
app.get("/", (_req, res) => {
  res.json({ ok: true, message: "Ledger-MS backend is running" });
});

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", ensureDatabaseConnection);
app.use("/api/customers", ensureDatabaseConnection);
app.use("/api/expenses", ensureDatabaseConnection);

app.get("/api/auth/signature", authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("signature");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ signature: user.signature || null });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch signature",
      error: error.message,
    });
  }
});

app.put("/api/auth/signature", authenticateToken, async (req, res) => {
  try {
    const { signature } = req.body;
    if (
      typeof signature !== "string" ||
      signature.length > 3_000_000 ||
      !/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(signature)
    ) {
      return res
        .status(400)
        .json({ message: "A valid PNG or JPEG signature is required" });
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      { signature },
      { new: true, projection: { signature: 1 } },
    );
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ signature: user.signature });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to save signature",
      error: error.message,
    });
  }
});

app.delete("/api/auth/signature", authenticateToken, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.userId,
      { $unset: { signature: 1 } },
      { new: true },
    );
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ message: "Signature removed" });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to remove signature",
      error: error.message,
    });
  }
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password, confirmPassword } = req.body;

    if (!name || !email || !password || !confirmPassword) {
      return res
        .status(400)
        .json({ message: "Name, email, and password are required" });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "Email already registered" });
    }

    const user = new User({ name, email, password });
    await user.save();

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, {
      expiresIn: "30d",
    });

    return res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Registration failed",
      error: error.message,
    });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const isPasswordValid = await user.matchPassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, {
      expiresIn: "30d",
    });

    return res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Login failed",
      error: error.message,
    });
  }
});

app.post("/api/customers", authenticateToken, async (req, res) => {
  try {
    const { clientId, name, phoneNumber = "", transactions = [] } = req.body;
    const userId = req.userId;

    if (!clientId || !name) {
      return res.status(400).json({
        message: "clientId and name are required",
      });
    }

    const normalizedTransactions = transactions.map((tx) => ({
      date: tx.date || new Date().toISOString(),
      description: tx.description || tx.note || "",
      credit: Number(tx.credit) || 0,
      debit: Number(tx.debit) || 0,
      amount: Number(tx.amount) || 0,
      type: tx.type,
      note: tx.note || "",
    }));

    const totalDue = calculateTotalDue(normalizedTransactions);

    const customer = await Customer.findOneAndUpdate(
      { userId, clientId },
      {
        userId,
        clientId,
        name,
        phoneNumber: phoneNumber || "",
        transactions: normalizedTransactions,
        totalDue,
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    return res.status(201).json(customer);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to save customer",
      error: error.message,
    });
  }
});

app.get("/api/customers", authenticateToken, async (req, res) => {
  try {
    const userId = req.userId;
    const customers = await Customer.find({ userId }).sort({ updatedAt: -1 });
    return res.json(customers);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch customers",
      error: error.message,
    });
  }
});

app.delete("/api/customers/:clientId", authenticateToken, async (req, res) => {
  try {
    const userId = req.userId;
    const { clientId } = req.params;

    const deletedCustomer = await Customer.findOneAndDelete({
      userId,
      clientId,
    });

    if (!deletedCustomer) {
      return res.status(404).json({ message: "Customer not found" });
    }

    return res.json({
      message: "Customer deleted successfully",
      clientId,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to delete customer",
      error: error.message,
    });
  }
});

app.post("/api/expenses/sync", authenticateToken, async (req, res) => {
  try {
    const expenses = req.body.expenses ?? [];
    const deletedClientIds = req.body.deletedClientIds ?? [];

    if (!Array.isArray(expenses) || !Array.isArray(deletedClientIds)) {
      return res.status(400).json({
        message: "expenses and deletedClientIds must be arrays",
      });
    }

    if (expenses.length > 100 || deletedClientIds.length > 100) {
      return res
        .status(400)
        .json({ message: "Sync batches are limited to 100 items" });
    }

    const userId = req.userId;
    const idsToDelete = deletedClientIds.filter(
      (clientId) => typeof clientId === "string" && clientId.length > 0,
    );

    const operations = expenses.map((expense) => {
      const date = new Date(expense.date);
      if (
        !expense.clientId ||
        !Number.isFinite(Number(expense.amount)) ||
        Number(expense.amount) <= 0 ||
        !expenseCategories.includes(expense.category) ||
        !expensePaymentMethods.includes(expense.paymentMethod) ||
        Number.isNaN(date.getTime())
      ) {
        throw new Error("Expense sync payload contains an invalid record");
      }

      return {
        updateOne: {
          filter: { userId, clientId: expense.clientId },
          update: {
            $set: {
              amount: Number(expense.amount),
              category: expense.category,
              paymentMethod: expense.paymentMethod,
              description: String(expense.description ?? ""),
              date,
            },
            $setOnInsert: { userId, clientId: expense.clientId },
          },
          upsert: true,
        },
      };
    });

    if (idsToDelete.length) {
      await Expense.deleteMany({ userId, clientId: { $in: idsToDelete } });
    }

    if (operations.length) {
      await Expense.bulkWrite(operations, { ordered: true });
    }

    return res.json({
      syncedClientIds: expenses.map((expense) => expense.clientId),
      deletedClientIds: idsToDelete,
    });
  } catch (error) {
    return res.status(400).json({
      message: "Failed to sync expenses",
      error: error.message,
    });
  }
});

app.get("/api/expenses", authenticateToken, async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(Number.parseInt(req.query.limit, 10) || 8, 1),
      100,
    );
    const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);
    const query = { userId: req.userId };
    const from = req.query.from ? new Date(req.query.from) : null;
    const to = req.query.to ? new Date(req.query.to) : null;

    if (
      (from && Number.isNaN(from.getTime())) ||
      (to && Number.isNaN(to.getTime()))
    ) {
      return res.status(400).json({ message: "Invalid date range" });
    }

    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = from;
      if (to) query.date.$lt = to;
    }

    const [expenses, total] = await Promise.all([
      Expense.find(query)
        .sort({ date: -1, _id: -1 })
        .skip(offset)
        .limit(limit)
        .lean(),
      Expense.countDocuments(query),
    ]);

    return res.json({
      expenses,
      total,
      offset,
      limit,
      hasMore: offset + expenses.length < total,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch expenses",
      error: error.message,
    });
  }
});

app.get("/api/expenses/summary", authenticateToken, async (req, res) => {
  try {
    const from = new Date(req.query.from);
    const to = new Date(req.query.to);
    if (
      Number.isNaN(from.getTime()) ||
      Number.isNaN(to.getTime()) ||
      from >= to
    ) {
      return res
        .status(400)
        .json({ message: "A valid month date range is required" });
    }

    const userId = new mongoose.Types.ObjectId(req.userId);
    const [allTime, monthly] = await Promise.all([
      Expense.aggregate([
        { $match: { userId } },
        { $group: { _id: null, totalSpent: { $sum: "$amount" } } },
      ]),
      Expense.aggregate([
        { $match: { userId, date: { $gte: from, $lt: to } } },
        {
          $facet: {
            total: [
              {
                $group: {
                  _id: null,
                  amount: { $sum: "$amount" },
                  count: { $sum: 1 },
                },
              },
            ],
            categories: [
              { $group: { _id: "$category", amount: { $sum: "$amount" } } },
            ],
            days: [
              {
                $group: {
                  _id: {
                    $dayOfMonth: { date: "$date", timezone: "Asia/Kathmandu" },
                  },
                  amount: { $sum: "$amount" },
                },
              },
              { $sort: { _id: 1 } },
            ],
          },
        },
      ]),
    ]);

    const month = monthly[0] ?? { total: [], categories: [], days: [] };
    return res.json({
      totalSpent: allTime[0]?.totalSpent ?? 0,
      monthTotal: month.total[0]?.amount ?? 0,
      monthCount: month.total[0]?.count ?? 0,
      categoryTotals: Object.fromEntries(
        month.categories.map((item) => [item._id, item.amount]),
      ),
      dailyTotals: Object.fromEntries(
        month.days.map((item) => [item._id, item.amount]),
      ),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to calculate expense summary",
      error: error.message,
    });
  }
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectToDatabase();
    console.log("Connected to MongoDB");

    app.listen(PORT, () => {
      console.log(`Backend running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server failed to start:", error.message);
    process.exit(1);
  }
}

if (process.env.VERCEL) {
  module.exports = app;
} else {
  if (require.main === module) {
    startServer();
  }
}

module.exports = app;
