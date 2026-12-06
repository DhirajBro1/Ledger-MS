import AsyncStorage from "@react-native-async-storage/async-storage";

export const EXPENSE_CATEGORIES = [
  "Food",
  "Transportation",
  "Education",
  "Entertainment",
  "Study material",
  "Health",
  "Utility bills",
  "Material",
] as const;

export const EXPENSE_PAYMENT_METHODS = [
  "eSewa",
  "Khalti",
  "Mobile banking",
  "Cash",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type ExpensePaymentMethod = (typeof EXPENSE_PAYMENT_METHODS)[number];

export type Expense = {
  id: string;
  amount: number;
  category: ExpenseCategory;
  paymentMethod: ExpensePaymentMethod;
  description: string;
  date: string;
  pendingSync?: boolean;
};

const expensesKey = (userId: string) => `ledger.personalExpenses.v1.${userId}`;
const pendingDeletesKey = (userId: string) =>
  `ledger.personalExpenses.pendingDeletes.v1.${userId}`;

export type ExpensePage = {
  expenses: Expense[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
};

export type ExpenseSummary = {
  totalSpent: number;
  monthTotal: number;
  monthCount: number;
  categoryTotals: Record<string, number>;
  dailyTotals: Record<string, number>;
};

const readJson = async <T>(key: string, fallback: T): Promise<T> => {
  try {
    const stored = await AsyncStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
};

const expenseFromServer = (expense: any): Expense => ({
  id: expense.clientId,
  amount: Number(expense.amount) || 0,
  category: expense.category,
  paymentMethod: expense.paymentMethod,
  description: expense.description || "",
  date: new Date(expense.date).toISOString(),
  pendingSync: false,
});

const expenseApiFetch = async (
  apiBaseUrl: string,
  token: string,
  path: string,
  init?: RequestInit,
) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(
      `${apiBaseUrl.replace(/\/$/, "")}/api/expenses${path}`,
      {
        ...init,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...init?.headers,
        },
        signal: controller.signal,
      },
    );
    if (!response.ok) {
      throw new Error(`Expense API returned ${response.status}`);
    }
    return response.json();
  } finally {
    clearTimeout(timeoutId);
  }
};

export const getExpenses = async (userId: string): Promise<Expense[]> => {
  try {
    const stored = await AsyncStorage.getItem(expensesKey(userId));
    const expenses: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(expenses)
      ? (expenses as Expense[]).map((expense) => ({
          ...expense,
          pendingSync: expense.pendingSync ?? true,
        }))
      : [];
  } catch {
    return [];
  }
};

export const saveExpense = async (
  userId: string,
  input: Omit<Expense, "id" | "date">,
): Promise<Expense> => {
  const expenses = await getExpenses(userId);
  const expense: Expense = {
    ...input,
    id: `expense_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    date: new Date().toISOString(),
    pendingSync: true,
  };

  await AsyncStorage.setItem(
    expensesKey(userId),
    JSON.stringify([expense, ...expenses]),
  );
  return expense;
};

export const deleteExpense = async (
  userId: string,
  expenseId: string,
): Promise<void> => {
  const expenses = await getExpenses(userId);
  const removedExpense = expenses.find((expense) => expense.id === expenseId);
  if (removedExpense?.pendingSync === false) {
    const pendingDeletes = await readJson<string[]>(
      pendingDeletesKey(userId),
      [],
    );
    if (!pendingDeletes.includes(expenseId)) {
      await AsyncStorage.setItem(
        pendingDeletesKey(userId),
        JSON.stringify([...pendingDeletes, expenseId]),
      );
    }
  }
  await AsyncStorage.setItem(
    expensesKey(userId),
    JSON.stringify(expenses.filter((expense) => expense.id !== expenseId)),
  );
};

const markExpensesSynced = async (userId: string, expenseIds: string[]) => {
  const ids = new Set(expenseIds);
  const expenses = await getExpenses(userId);
  await AsyncStorage.setItem(
    expensesKey(userId),
    JSON.stringify(
      expenses.map((expense) =>
        ids.has(expense.id) ? { ...expense, pendingSync: false } : expense,
      ),
    ),
  );
};

export const syncPendingExpenses = async (
  apiBaseUrl: string,
  token: string,
  userId: string,
): Promise<void> => {
  const pendingExpenses = (await getExpenses(userId)).filter(
    (expense) => expense.pendingSync !== false,
  );
  let pendingDeletes = await readJson<string[]>(pendingDeletesKey(userId), []);
  const batchSize = 50;
  const batchCount = Math.max(
    1,
    Math.ceil(pendingExpenses.length / batchSize),
    Math.ceil(pendingDeletes.length / 100),
  );

  for (let batchIndex = 0; batchIndex < batchCount; batchIndex += 1) {
    const batch = pendingExpenses.slice(
      batchIndex * batchSize,
      (batchIndex + 1) * batchSize,
    );
    const deletedClientIds = pendingDeletes.slice(0, 100);
    if (batch.length === 0 && deletedClientIds.length === 0) continue;

    const result = await expenseApiFetch(apiBaseUrl, token, "/sync", {
      method: "POST",
      body: JSON.stringify({
        expenses: batch.map((expense) => ({
          clientId: expense.id,
          amount: expense.amount,
          category: expense.category,
          paymentMethod: expense.paymentMethod,
          description: expense.description,
          date: expense.date,
        })),
        deletedClientIds,
      }),
    });

    await markExpensesSynced(userId, result.syncedClientIds ?? []);
    const acknowledgedDeletes = new Set(result.deletedClientIds ?? []);
    pendingDeletes = pendingDeletes.filter(
      (id) => !acknowledgedDeletes.has(id),
    );
    await AsyncStorage.setItem(
      pendingDeletesKey(userId),
      JSON.stringify(pendingDeletes),
    );
  }
};

export const fetchExpensePage = async (
  apiBaseUrl: string,
  token: string,
  from: string,
  to: string,
  offset: number,
  limit = 8,
): Promise<ExpensePage> => {
  const query = new URLSearchParams({
    from,
    to,
    offset: String(offset),
    limit: String(limit),
  });
  const page = await expenseApiFetch(apiBaseUrl, token, `?${query.toString()}`);
  return { ...page, expenses: page.expenses.map(expenseFromServer) };
};

export const fetchExpenseSummary = async (
  apiBaseUrl: string,
  token: string,
  from: string,
  to: string,
): Promise<ExpenseSummary> => {
  const query = new URLSearchParams({ from, to });
  return expenseApiFetch(apiBaseUrl, token, `/summary?${query.toString()}`);
};

export const mergeRemoteExpenses = async (
  userId: string,
  remoteExpenses: Expense[],
): Promise<Expense[]> => {
  const localExpenses = await getExpenses(userId);
  const expensesById = new Map(
    localExpenses.map((expense) => [expense.id, expense]),
  );
  remoteExpenses.forEach((expense) => expensesById.set(expense.id, expense));
  const mergedExpenses = [...expensesById.values()].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  await AsyncStorage.setItem(
    expensesKey(userId),
    JSON.stringify(mergedExpenses),
  );
  return mergedExpenses;
};
