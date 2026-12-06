import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import Svg, { Circle, Line, Rect } from "react-native-svg";

import { useAuth } from "@/lib/auth-context";
import {
    deleteExpense,
    Expense,
    EXPENSE_CATEGORIES,
    EXPENSE_PAYMENT_METHODS,
    ExpenseCategory,
    ExpensePaymentMethod,
    ExpenseSummary,
    fetchExpensePage,
    fetchExpenseSummary,
    getExpenses,
    mergeRemoteExpenses,
    saveExpense,
    syncPendingExpenses,
} from "@/lib/expense-store";
import { useTheme } from "@/lib/theme-context";

type ChartMode = "pie" | "bar";

const CATEGORY_COLORS = [
  "#e76f51",
  "#2a9d8f",
  "#e9c46a",
  "#6c8ead",
  "#bd6b8c",
  "#75a85b",
  "#9b7bb5",
  "#d18a3d",
];

const monthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const formatMoney = (amount: number) =>
  `₨${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:5000";

const getMonthRange = (date: Date) => ({
  from: new Date(date.getFullYear(), date.getMonth(), 1).toISOString(),
  to: new Date(date.getFullYear(), date.getMonth() + 1, 1).toISOString(),
});

export default function ExpensesScreen() {
  const { user, token } = useAuth();
  const { colorScheme } = useTheme();
  const isDark = colorScheme === "dark";
  const palette = {
    screen: isDark ? "#0f172a" : "#f3f6fc",
    card: isDark ? "#111827" : "#ffffff",
    soft: isDark ? "#1e293b" : "#eef4ff",
    border: isDark ? "rgba(148,163,184,0.18)" : "rgba(30,64,175,0.14)",
    text: isDark ? "#f8fafc" : "#0f172a",
    muted: isDark ? "#94a3b8" : "#475569",
    accent: "#0e9f8a",
  };

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>(
    EXPENSE_CATEGORIES[0],
  );
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>(
    EXPENSE_PAYMENT_METHODS[0],
  );
  const [selectedMonth, setSelectedMonth] = useState(() => new Date());
  const [chartMode, setChartMode] = useState<ChartMode>("pie");
  const [chartWidth, setChartWidth] = useState(320);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteCandidateId, setDeleteCandidateId] = useState<string | null>(
    null,
  );
  const [visibleExpenseCount, setVisibleExpenseCount] = useState(8);
  const [serverExpenses, setServerExpenses] = useState<Expense[]>([]);
  const [serverSummary, setServerSummary] = useState<ExpenseSummary | null>(
    null,
  );
  const [serverAvailable, setServerAvailable] = useState(false);
  const [serverHasMore, setServerHasMore] = useState(false);
  const [serverOffset, setServerOffset] = useState(0);
  const [serverTotal, setServerTotal] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const loadExpenses = useCallback(async () => {
    if (!user?.id) {
      setExpenses([]);
      setServerExpenses([]);
      setServerSummary(null);
      setServerAvailable(false);
      return;
    }

    setExpenses(await getExpenses(user.id));
    setServerExpenses([]);
    setServerSummary(null);
    setServerAvailable(false);
    setServerHasMore(false);
    setServerOffset(0);
    setVisibleExpenseCount(8);
    if (!token) return;

    try {
      await syncPendingExpenses(API_BASE_URL, token, user.id);
      const { from, to } = getMonthRange(selectedMonth);
      const [page, summary] = await Promise.all([
        fetchExpensePage(API_BASE_URL, token, from, to, 0),
        fetchExpenseSummary(API_BASE_URL, token, from, to),
      ]);
      const mergedExpenses = await mergeRemoteExpenses(user.id, page.expenses);
      setExpenses(mergedExpenses);
      setServerExpenses(page.expenses);
      setServerSummary(summary);
      setServerAvailable(true);
      setServerHasMore(page.hasMore);
      setServerOffset(page.expenses.length);
      setServerTotal(page.total);
    } catch (error) {
      console.warn("Expense API unavailable; using local expenses", error);
    }
  }, [selectedMonth, token, user?.id]);

  const loadMoreExpenses = async () => {
    if (isLoadingMore) return;
    if (!serverAvailable || !token || !user?.id) {
      setVisibleExpenseCount((count) => count + 8);
      return;
    }

    setIsLoadingMore(true);
    try {
      const { from, to } = getMonthRange(selectedMonth);
      const page = await fetchExpensePage(
        API_BASE_URL,
        token,
        from,
        to,
        serverOffset,
      );
      const mergedExpenses = await mergeRemoteExpenses(user.id, page.expenses);
      setExpenses(mergedExpenses);
      setServerExpenses((current) => {
        const existingIds = new Set(current.map((expense) => expense.id));
        return [
          ...current,
          ...page.expenses.filter((expense) => !existingIds.has(expense.id)),
        ];
      });
      setServerOffset(page.offset + page.expenses.length);
      setServerTotal(page.total);
      setServerHasMore(page.hasMore);
    } catch (error) {
      console.warn("Failed to load more expenses; using cached records", error);
      setServerAvailable(false);
      setVisibleExpenseCount(serverExpenses.length);
    } finally {
      setIsLoadingMore(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadExpenses();
    }, [loadExpenses]),
  );

  const monthExpenses = useMemo(
    () =>
      expenses.filter(
        (expense) =>
          monthKey(new Date(expense.date)) === monthKey(selectedMonth),
      ),
    [expenses, selectedMonth],
  );
  const localMonthTotal = useMemo(
    () => monthExpenses.reduce((total, expense) => total + expense.amount, 0),
    [monthExpenses],
  );
  const localTotalSpent = useMemo(
    () => expenses.reduce((total, expense) => total + expense.amount, 0),
    [expenses],
  );
  const monthTotal = serverSummary?.monthTotal ?? localMonthTotal;
  const totalSpent = serverSummary?.totalSpent ?? localTotalSpent;
  const monthExpenseCount = serverSummary?.monthCount ?? monthExpenses.length;
  const categoryTotals = useMemo(
    () =>
      EXPENSE_CATEGORIES.map((name, index) => ({
        name,
        color: CATEGORY_COLORS[index],
        total: serverSummary
          ? (serverSummary.categoryTotals[name] ?? 0)
          : monthExpenses
              .filter((expense) => expense.category === name)
              .reduce((sum, expense) => sum + expense.amount, 0),
      })).filter((item) => item.total > 0),
    [monthExpenses, serverSummary],
  );
  const dailyExpenses = useMemo(() => {
    const daysInMonth = new Date(
      selectedMonth.getFullYear(),
      selectedMonth.getMonth() + 1,
      0,
    ).getDate();
    const totals = Array.from(
      { length: daysInMonth },
      (_, index) => serverSummary?.dailyTotals[String(index + 1)] ?? 0,
    );
    monthExpenses.forEach((expense) => {
      if (serverSummary) return;
      const day = new Date(expense.date).getDate();
      totals[day - 1] += expense.amount;
    });
    return totals.map((total, index) => ({ day: index + 1, total }));
  }, [monthExpenses, selectedMonth, serverSummary]);
  const recentExpenses = useMemo(
    () => [...monthExpenses].sort((a, b) => b.date.localeCompare(a.date)),
    [monthExpenses],
  );
  const visibleExpenses = serverAvailable
    ? serverExpenses
    : recentExpenses.slice(0, visibleExpenseCount);
  const hasMoreExpenses = serverAvailable
    ? serverHasMore
    : visibleExpenseCount < recentExpenses.length;
  const canShowLess = serverAvailable
    ? serverExpenses.length > 8
    : visibleExpenseCount > 8;
  const monthLabel = selectedMonth.toLocaleDateString("en", {
    month: "long",
    year: "numeric",
  });
  const canAdvanceMonth = monthKey(selectedMonth) < monthKey(new Date());

  const addExpense = async () => {
    const parsedAmount = Number(amount.replace(/,/g, "").trim());
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError("Enter an amount greater than zero.");
      return;
    }

    setFormError("");
    setIsSaving(true);
    try {
      if (!user?.id) return;
      await saveExpense(user.id, {
        amount: parsedAmount,
        category,
        paymentMethod,
        description: description.trim(),
      });
      setAmount("");
      setDescription("");
      setSelectedMonth(new Date());
      await loadExpenses();
    } finally {
      setIsSaving(false);
    }
  };

  const changeMonth = (offset: number) => {
    setVisibleExpenseCount(8);
    setSelectedMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + offset, 1),
    );
  };

  const removeExpense = async (expenseId: string) => {
    if (!user?.id) return;
    await deleteExpense(user.id, expenseId);
    setDeleteCandidateId(null);
    await loadExpenses();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={[styles.flex, { backgroundColor: palette.screen }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.pageHeader}>
          <View>
            <Text style={[styles.eyebrow, { color: palette.accent }]}>
              PERSONAL FINANCE
            </Text>
            <Text style={[styles.pageTitle, { color: palette.text }]}>
              Expenses
            </Text>
          </View>
          <View
            style={[
              styles.headerIcon,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Ionicons name="wallet-outline" size={22} color={palette.accent} />
          </View>
        </View>

        <View
          style={[
            styles.summary,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.summaryTop}>
            <View>
              <Text style={[styles.mutedLabel, { color: palette.muted }]}>
                Total spent so far
              </Text>
              <Text style={[styles.totalAmount, { color: palette.text }]}>
                {formatMoney(totalSpent)}
              </Text>
              <Text style={[styles.allTimeLabel, { color: palette.muted }]}>
                Spent this month
              </Text>
              <Text style={[styles.allTimeAmount, { color: palette.text }]}>
                {formatMoney(monthTotal)}
              </Text>
            </View>
            <View
              style={[styles.entryCount, { backgroundColor: palette.soft }]}
            >
              <Text style={[styles.entryCountNumber, { color: palette.text }]}>
                {monthExpenseCount}
              </Text>
              <Text style={[styles.entryCountLabel, { color: palette.muted }]}>
                entries
              </Text>
            </View>
          </View>
          <View
            style={[styles.monthPicker, { borderTopColor: palette.border }]}
          >
            <Pressable
              onPress={() => changeMonth(-1)}
              hitSlop={10}
              accessibilityLabel="Previous month"
            >
              <Ionicons name="chevron-back" size={20} color={palette.text} />
            </Pressable>
            <Text style={[styles.monthLabel, { color: palette.text }]}>
              {monthLabel}
            </Text>
            <Pressable
              onPress={() => changeMonth(1)}
              hitSlop={10}
              disabled={!canAdvanceMonth}
              accessibilityLabel="Next month"
            >
              <Ionicons
                name="chevron-forward"
                size={20}
                color={canAdvanceMonth ? palette.text : palette.muted}
              />
            </Pressable>
          </View>
        </View>

        <View
          style={[
            styles.section,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Add an expense
          </Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            placeholder="Amount (₨)"
            placeholderTextColor={palette.muted}
            keyboardType="decimal-pad"
            style={[
              styles.amountInput,
              {
                backgroundColor: palette.soft,
                borderColor: palette.border,
                color: palette.text,
              },
            ]}
          />

          <Text style={[styles.fieldLabel, { color: palette.muted }]}>
            Category
          </Text>
          <View style={styles.optionGrid}>
            {EXPENSE_CATEGORIES.map((item, index) => {
              const active = category === item;
              return (
                <Pressable
                  key={item}
                  onPress={() => setCategory(item)}
                  style={[
                    styles.option,
                    {
                      backgroundColor: active
                        ? `${CATEGORY_COLORS[index]}22`
                        : palette.soft,
                      borderColor: active
                        ? CATEGORY_COLORS[index]
                        : palette.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.categoryDot,
                      { backgroundColor: CATEGORY_COLORS[index] },
                    ]}
                  />
                  <Text style={[styles.optionText, { color: palette.text }]}>
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.fieldLabel, { color: palette.muted }]}>
            Paid via
          </Text>
          <View style={styles.paymentOptions}>
            {EXPENSE_PAYMENT_METHODS.map((method) => {
              const active = paymentMethod === method;
              return (
                <Pressable
                  key={method}
                  onPress={() => setPaymentMethod(method)}
                  style={[
                    styles.paymentOption,
                    {
                      backgroundColor: active ? palette.accent : palette.soft,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.paymentText,
                      { color: active ? "#fff" : palette.text },
                    ]}
                  >
                    {method}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Note (optional)"
            placeholderTextColor={palette.muted}
            style={[
              styles.noteInput,
              {
                backgroundColor: palette.soft,
                borderColor: palette.border,
                color: palette.text,
              },
            ]}
          />
          {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
          <Pressable
            onPress={addExpense}
            disabled={isSaving}
            style={({ pressed }) => [
              styles.saveButton,
              pressed && styles.pressed,
              isSaving && styles.disabled,
            ]}
          >
            {isSaving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="add" size={20} color="#fff" />
                <Text style={styles.saveButtonText}>Save expense</Text>
              </>
            )}
          </Pressable>
        </View>

        <View
          style={[
            styles.section,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.chartHeader}>
            <View>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>
                Monthly breakdown
              </Text>
              <Text style={[styles.chartSubtitle, { color: palette.muted }]}>
                {monthLabel}
              </Text>
            </View>
            <View
              style={[styles.chartToggle, { backgroundColor: palette.soft }]}
            >
              <Pressable
                onPress={() => setChartMode("pie")}
                style={[
                  styles.chartToggleButton,
                  chartMode === "pie" && { backgroundColor: palette.accent },
                ]}
                accessibilityLabel="Pie chart"
              >
                <Ionicons
                  name="pie-chart-outline"
                  size={17}
                  color={chartMode === "pie" ? "#fff" : palette.muted}
                />
              </Pressable>
              <Pressable
                onPress={() => setChartMode("bar")}
                style={[
                  styles.chartToggleButton,
                  chartMode === "bar" && {
                    backgroundColor: palette.accent,
                  },
                ]}
                accessibilityLabel="Bar chart"
              >
                <Ionicons
                  name="bar-chart-outline"
                  size={17}
                  color={chartMode === "bar" ? "#fff" : palette.muted}
                />
              </Pressable>
            </View>
          </View>
          {monthTotal > 0 ? (
            chartMode === "pie" ? (
              <View style={styles.pieLayout}>
                <Svg width={184} height={184} viewBox="0 0 184 184">
                  <Circle
                    cx="92"
                    cy="92"
                    r="68"
                    fill="none"
                    stroke={palette.soft}
                    strokeWidth="24"
                  />
                  {(() => {
                    let offset = 0;
                    const circumference = 2 * Math.PI * 68;
                    return categoryTotals.map((item) => {
                      const portion = (item.total / monthTotal) * circumference;
                      const circle = (
                        <Circle
                          key={item.name}
                          cx="92"
                          cy="92"
                          r="68"
                          fill="none"
                          stroke={item.color}
                          strokeWidth="24"
                          strokeDasharray={`${portion} ${circumference - portion}`}
                          strokeDashoffset={-offset}
                          rotation="-90"
                          origin="92, 92"
                        />
                      );
                      offset += portion;
                      return circle;
                    });
                  })()}
                </Svg>
                <View style={styles.pieLegend}>
                  {categoryTotals.map((item) => (
                    <View key={item.name} style={styles.legendRow}>
                      <View
                        style={[
                          styles.legendDot,
                          { backgroundColor: item.color },
                        ]}
                      />
                      <Text
                        style={[styles.legendName, { color: palette.text }]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      <Text
                        style={[styles.legendAmount, { color: palette.muted }]}
                      >
                        {formatMoney(item.total)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : (
              <View
                onLayout={(event) =>
                  setChartWidth(Math.max(240, event.nativeEvent.layout.width))
                }
              >
                <Svg
                  width="100%"
                  height={220}
                  viewBox={`0 0 ${chartWidth} 220`}
                >
                  {[0, 1, 2, 3].map((line) => {
                    const y = 16 + line * 48;
                    return (
                      <Line
                        key={line}
                        x1="8"
                        x2={chartWidth - 8}
                        y1={y}
                        y2={y}
                        stroke={palette.border}
                        strokeWidth="1"
                      />
                    );
                  })}
                  {(() => {
                    const maxValue = Math.max(
                      ...dailyExpenses.map((item) => item.total),
                      1,
                    );
                    const spacing =
                      (chartWidth - 24) / Math.max(dailyExpenses.length, 1);
                    return dailyExpenses.map((item, index) => {
                      const center = 12 + spacing * index + spacing / 2;
                      const barHeight = (item.total / maxValue) * 168;
                      return (
                        <Rect
                          key={item.day}
                          x={center - Math.max(2, spacing * 0.34)}
                          y={196 - barHeight}
                          width={Math.max(4, spacing * 0.68)}
                          height={barHeight}
                          fill={palette.accent}
                          rx="2"
                        />
                      );
                    });
                  })()}
                </Svg>
                <View style={styles.dayLabels}>
                  {dailyExpenses
                    .filter(
                      (_, index) =>
                        index %
                          Math.max(1, Math.ceil(dailyExpenses.length / 6)) ===
                          0 || index === dailyExpenses.length - 1,
                    )
                    .map((item) => (
                      <Text
                        key={item.day}
                        style={[styles.dayLabel, { color: palette.muted }]}
                      >
                        {item.day}
                      </Text>
                    ))}
                </View>
                <Text style={[styles.chartSubtitle, { color: palette.muted }]}>
                  Daily expense total (₨)
                </Text>
              </View>
            )
          ) : (
            <View style={styles.chartEmpty}>
              <Ionicons
                name="bar-chart-outline"
                size={27}
                color={palette.muted}
              />
              <Text style={[styles.chartEmptyText, { color: palette.muted }]}>
                Add expenses to see this month&apos;s chart.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.listHeading}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Expenses this month
          </Text>
          <Text style={[styles.chartSubtitle, { color: palette.muted }]}>
            {monthExpenseCount} this month
          </Text>
        </View>
        {recentExpenses.length ? (
          <>
            {visibleExpenses.map((expense) => {
              const color =
                CATEGORY_COLORS[EXPENSE_CATEGORIES.indexOf(expense.category)];
              return (
                <Pressable
                  key={expense.id}
                  onLongPress={() => setDeleteCandidateId(expense.id)}
                  delayLongPress={400}
                  accessibilityRole="button"
                  accessibilityLabel={`${expense.category}, ${formatMoney(expense.amount)}`}
                  accessibilityHint="Hold to show delete options"
                  style={[
                    styles.expenseRow,
                    {
                      backgroundColor: palette.card,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.expenseIcon,
                      { backgroundColor: `${color}22` },
                    ]}
                  >
                    <View
                      style={[styles.categoryDot, { backgroundColor: color }]}
                    />
                  </View>
                  <View style={styles.expenseInfo}>
                    <Text
                      style={[styles.expenseTitle, { color: palette.text }]}
                      numberOfLines={1}
                    >
                      {expense.description || expense.category}
                    </Text>
                    <Text
                      style={[styles.expenseMeta, { color: palette.muted }]}
                    >
                      {expense.category} · {expense.paymentMethod} ·{" "}
                      {new Date(expense.date).toLocaleDateString()}
                    </Text>
                  </View>
                  {deleteCandidateId === expense.id ? (
                    <View style={styles.deleteActions}>
                      <Pressable
                        onPress={() => setDeleteCandidateId(null)}
                        style={styles.cancelDeleteButton}
                        accessibilityLabel="Cancel delete"
                      >
                        <Text
                          style={[
                            styles.deleteButtonText,
                            { color: palette.text },
                          ]}
                        >
                          Cancel
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => removeExpense(expense.id)}
                        style={styles.deleteButton}
                        accessibilityLabel="Delete expense"
                      >
                        <Ionicons name="trash-outline" size={15} color="#fff" />
                        <Text style={styles.deleteButtonText}>Delete</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Text
                      style={[styles.expenseAmount, { color: palette.text }]}
                    >
                      {formatMoney(expense.amount)}
                    </Text>
                  )}
                </Pressable>
              );
            })}
            {hasMoreExpenses && (
              <Pressable
                onPress={loadMoreExpenses}
                disabled={isLoadingMore}
                style={[
                  styles.seeMoreButton,
                  {
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="See more expenses"
              >
                {isLoadingMore ? (
                  <ActivityIndicator size="small" color={palette.accent} />
                ) : (
                  <>
                    <Text
                      style={[styles.seeMoreText, { color: palette.accent }]}
                    >
                      See more
                    </Text>
                    <Ionicons
                      name="chevron-down"
                      size={17}
                      color={palette.accent}
                    />
                  </>
                )}
              </Pressable>
            )}
            {canShowLess && (
              <Pressable
                onPress={() => {
                  if (serverAvailable) {
                    setServerExpenses((current) => current.slice(0, 8));
                    setServerOffset(8);
                    setServerHasMore(serverTotal > 8);
                  } else {
                    setVisibleExpenseCount(8);
                  }
                }}
                style={styles.showLessButton}
                accessibilityRole="button"
                accessibilityLabel="Show fewer expenses"
              >
                <Text style={[styles.seeMoreText, { color: palette.muted }]}>
                  Show less
                </Text>
              </Pressable>
            )}
          </>
        ) : (
          <View style={[styles.noExpenses, { borderColor: palette.border }]}>
            <Text style={[styles.chartSubtitle, { color: palette.muted }]}>
              No expenses recorded for {monthLabel}.
            </Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 36,
    gap: 16,
  },
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 1.2 },
  pageTitle: { fontSize: 29, fontWeight: "800", marginTop: 3 },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  summary: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  summaryTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 15,
  },
  mutedLabel: { fontSize: 13, fontWeight: "500" },
  totalAmount: { fontSize: 29, fontWeight: "800", marginTop: 4 },
  allTimeLabel: { fontSize: 11, fontWeight: "600", marginTop: 8 },
  allTimeAmount: { fontSize: 17, fontWeight: "800", marginTop: 2 },
  entryCount: {
    minWidth: 66,
    borderRadius: 10,
    paddingVertical: 7,
    alignItems: "center",
  },
  entryCountNumber: { fontSize: 16, fontWeight: "800" },
  entryCountLabel: { fontSize: 10, marginTop: 1 },
  monthPicker: {
    borderTopWidth: 1,
    height: 45,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  monthLabel: { fontSize: 14, fontWeight: "700" },
  section: { borderWidth: 1, borderRadius: 14, padding: 16 },
  sectionTitle: { fontSize: 17, fontWeight: "800" },
  amountInput: {
    height: 52,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 18,
    fontWeight: "700",
    marginTop: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 16,
    marginBottom: 8,
  },
  optionGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  option: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    gap: 7,
  },
  categoryDot: { width: 8, height: 8, borderRadius: 4 },
  optionText: { fontSize: 12, fontWeight: "600" },
  paymentOptions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  paymentOption: {
    minHeight: 36,
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 11,
  },
  paymentText: { fontSize: 12, fontWeight: "700" },
  noteInput: {
    height: 44,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 12,
    fontSize: 14,
    marginTop: 16,
  },
  errorText: { color: "#dc2626", fontSize: 12, marginTop: 8 },
  saveButton: {
    height: 46,
    backgroundColor: "#0e9f8a",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
    marginTop: 12,
  },
  saveButtonText: { color: "#fff", fontSize: 14, fontWeight: "800" },
  pressed: { opacity: 0.84 },
  disabled: { opacity: 0.6 },
  chartHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  chartSubtitle: { fontSize: 12, marginTop: 4 },
  chartToggle: { flexDirection: "row", borderRadius: 9, padding: 3, gap: 2 },
  chartToggleButton: {
    width: 34,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 7,
  },
  pieLayout: { alignItems: "center", paddingTop: 14 },
  pieLegend: { width: "100%", gap: 10, marginTop: 12 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendName: { flex: 1, fontSize: 12, fontWeight: "600" },
  legendAmount: { fontSize: 12, fontWeight: "700" },
  chartEmpty: {
    height: 150,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  chartEmptyText: { fontSize: 13 },
  chartLegendLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    rowGap: 6,
    marginTop: 4,
  },
  dayLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    marginTop: -7,
  },
  dayLabel: { fontSize: 10 },
  candleKey: { flexDirection: "row", alignItems: "center", gap: 4 },
  candleSwatch: { width: 8, height: 8, borderRadius: 2 },
  listHeading: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginTop: 2,
  },
  expenseRow: {
    minHeight: 68,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  expenseIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  expenseInfo: { flex: 1 },
  expenseTitle: { fontSize: 13, fontWeight: "700" },
  expenseMeta: { fontSize: 10, marginTop: 4 },
  expenseAmount: { fontSize: 13, fontWeight: "800" },
  deleteActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  cancelDeleteButton: {
    minHeight: 34,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.35)",
    borderRadius: 8,
    paddingHorizontal: 8,
  },
  deleteButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 8,
    backgroundColor: "#dc4c4c",
    paddingHorizontal: 9,
  },
  deleteButtonText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  seeMoreButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 10,
  },
  seeMoreText: { fontSize: 13, fontWeight: "700" },
  showLessButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  noExpenses: {
    minHeight: 60,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
