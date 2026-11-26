// import * as Print from "expo-print";
// import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
// import React, { useCallback, useMemo, useState } from "react";
// import {
//   Alert,
//   Modal,
//   Pressable,
//   ScrollView,
//   StyleSheet,
//   Text,
//   TextInput,
//   View,
// } from "react-native";

// import { ThemedView } from "@/components/themed-view";
// import { useAuth } from "@/lib/auth-context";
// import {
//   Customer,
//   Transaction,
//   deleteLocalCustomer,
//   getLocalCustomers,
//   normalizeTransactionRecord,
//   syncLocalCustomersWithServer,
//   updateLocalCustomer,
// } from "@/lib/ledger-store";
// import { useTheme } from "@/lib/theme-context";
// import { calculateNetBalance } from "@/lib/transaction-utils";

// export default function CustomerDetailsScreen() {
//   const router = useRouter();
//   const { token, logout } = useAuth();
//   const { colorScheme } = useTheme();
//   const { id } = useLocalSearchParams<{ id: string }>();
//   const isDark = colorScheme === "dark";
//   const palette = {
//     screen: isDark ? "#0f172a" : "#f5f7fb",
//     card: isDark ? "#111827" : "#ffffff",
//     cardSoft: isDark ? "#0f172a" : "#eef4ff",
//     border: isDark ? "rgba(148,163,184,0.18)" : "rgba(30,64,175,0.14)",
//     text: isDark ? "#f8fafc" : "#0f172a",
//     textMuted: isDark ? "#94a3b8" : "#64748b",
//     accent: "#38bdf8",
//     positive: "#16a34a",
//     negative: "#dc2626",
//     tableHeader: isDark ? "#cbd5e1" : "#475569",
//   };
//   const [customer, setCustomer] = useState<Customer | null>(null);
//   const [modalVisible, setModalVisible] = useState(false);
//   const [description, setDescription] = useState("");
//   const [creditAmount, setCreditAmount] = useState("");
//   const [debitAmount, setDebitAmount] = useState("");
//   const [entryDate, setEntryDate] = useState(() =>
//     new Date().toISOString().slice(0, 10),
//   );

//   const formatCurrency = useCallback((value: number) => {
//     return `₨${value.toFixed(2)}`;
//   }, []);

//   const escapeHtml = useCallback((value: string) => {
//     return value
//       .replaceAll("&", "&amp;")
//       .replaceAll("<", "&lt;")
//       .replaceAll(">", "&gt;")
//       .replaceAll('"', "&quot;")
//       .replaceAll("'", "&#39;");
//   }, []);

//   const loadCustomer = useCallback(async () => {
//     if (!id) {
//       setCustomer(null);
//       return;
//     }

//     const customers = await getLocalCustomers();
//     const current = customers.find((item) => item.clientId === id) ?? null;
//     setCustomer(current);
//   }, [id]);

//   useFocusEffect(
//     useCallback(() => {
//       loadCustomer();
//     }, [loadCustomer]),
//   );

//   const sortedTransactions = useMemo(() => {
//     if (!customer) {
//       return [];
//     }

//     return [...customer.transactions]
//       .map((transaction, originalIndex) => ({ transaction, originalIndex }))
//       .sort((left, right) => {
//         const leftDate = new Date(left.transaction.date).getTime();
//         const rightDate = new Date(right.transaction.date).getTime();

//         if (leftDate !== rightDate) {
//           return leftDate - rightDate;
//         }

//         return right.originalIndex - left.originalIndex;
//       })
//       .map(({ transaction }) => transaction);
//   }, [customer]);

//   const ledgerRows = useMemo(() => {
//     return sortedTransactions.map((transaction, index) => {
//       const normalizedTransaction = normalizeTransactionRecord(transaction);
//       const credit = Number(normalizedTransaction.credit) || 0;
//       const debit = Number(normalizedTransaction.debit) || 0;
//       const rowBalance = debit - credit;

//       return {
//         sn: index + 1,
//         date: new Date(normalizedTransaction.date),
//         description:
//           normalizedTransaction.description?.trim() ||
//           normalizedTransaction.note?.trim() ||
//           (debit > 0 ? "Debit entry" : "Credit entry"),
//         credit,
//         debit,
//         balance: rowBalance,
//         transaction,
//       };
//     });
//   }, [sortedTransactions]);

//   const handlePrintLedger = useCallback(async () => {
//     if (!customer) {
//       return;
//     }

//     const printedAt = new Date().toLocaleString();
//     const rowsHtml = ledgerRows
//       .map(
//         (row) => `
//           <tr>
//             <td class="center">${row.sn}</td>
//             <td>${row.date.toISOString().slice(0, 10)}</td>
//             <td>${escapeHtml(row.description)}</td>
//             <td class="right">${row.credit > 0 ? formatCurrency(row.credit) : "-"}</td>
//             <td class="right">${row.debit > 0 ? formatCurrency(row.debit) : "-"}</td>
//             <td class="right strong">${formatCurrency(row.balance)}</td>
//           </tr>
//         `,
//       )
//       .join("");

//     const html = `
//       <!doctype html>
//       <html>
//         <head>
//           <meta charset="utf-8" />
//           <meta name="viewport" content="width=device-width, initial-scale=1" />
//           <style>
//             @page {
//               size: A4;
//               margin: 18mm;
//             }

//             * {
//               box-sizing: border-box;
//             }

//             body {
//               margin: 0;
//               font-family: Arial, Helvetica, sans-serif;
//               color: #111827;
//               font-size: 12px;
//             }

//             .header {
//               display: flex;
//               justify-content: space-between;
//               align-items: flex-start;
//               gap: 16px;
//               padding-bottom: 12px;
//               border-bottom: 2px solid #111827;
//               margin-bottom: 14px;
//             }

//             .brand {
//               font-size: 22px;
//               font-weight: 800;
//               letter-spacing: 0.5px;
//             }

//             .subtitle {
//               margin-top: 4px;
//               color: #4b5563;
//             }

//             .meta {
//               text-align: right;
//               font-size: 11px;
//               color: #4b5563;
//             }

//             .section {
//               border: 1px solid #d1d5db;
//               border-radius: 10px;
//               padding: 12px;
//               margin-bottom: 14px;
//             }

//             .customer-grid {
//               display: grid;
//               grid-template-columns: repeat(2, minmax(0, 1fr));
//               gap: 10px 18px;
//             }

//             .field-label {
//               font-size: 10px;
//               text-transform: uppercase;
//               letter-spacing: 0.7px;
//               color: #6b7280;
//               margin-bottom: 2px;
//             }

//             .field-value {
//               font-size: 13px;
//               font-weight: 700;
//             }

//             .summary {
//               display: grid;
//               grid-template-columns: repeat(3, minmax(0, 1fr));
//               gap: 12px;
//               margin-bottom: 14px;
//             }

//             .summary-card {
//               border: 1px solid #d1d5db;
//               border-radius: 10px;
//               padding: 10px 12px;
//             }

//             .summary-label {
//               font-size: 10px;
//               text-transform: uppercase;
//               letter-spacing: 0.7px;
//               color: #6b7280;
//               margin-bottom: 6px;
//             }

//             .summary-value {
//               font-size: 14px;
//               font-weight: 800;
//             }

//             table {
//               width: 100%;
//               border-collapse: collapse;
//             }

//             th, td {
//               border: 1px solid #d1d5db;
//               padding: 8px 8px;
//               vertical-align: top;
//             }

//             th {
//               background: #f3f4f6;
//               text-transform: uppercase;
//               letter-spacing: 0.6px;
//               font-size: 10px;
//               text-align: left;
//             }

//             .center {
//               text-align: center;
//             }

//             .right {
//               text-align: right;
//               white-space: nowrap;
//             }

//             .strong {
//               font-weight: 800;
//             }

//             .table-total-label {
//               text-align: right;
//               font-weight: 700;
//               background: #f9fafb;
//             }

//             .table-total-value {
//               text-align: right;
//               font-weight: 800;
//               background: #f9fafb;
//             }

//             .footer {
//               margin-top: 16px;
//               display: flex;
//               justify-content: space-between;
//               gap: 16px;
//               font-size: 11px;
//               color: #4b5563;
//             }
//           </style>
//         </head>
//         <body>
//           <div class="header">
//             <div>
//               <div class="brand">Ledger MS</div>
//               <div class="subtitle">Official customer ledger statement</div>
//             </div>
//             <div class="meta">
//               <div>Printed: ${printedAt}</div>
//               <div>Customer ID: ${escapeHtml(customer.clientId)}</div>
//             </div>
//           </div>

//           <div class="section">
//             <div class="customer-grid">
//               <div>
//                 <div class="field-label">Customer Name</div>
//                 <div class="field-value">${escapeHtml(customer.name)}</div>
//               </div>
//               <div>
//                 <div class="field-label">Phone Number</div>
//                 <div class="field-value">${escapeHtml(customer.phoneNumber || "-")}</div>
//               </div>
//               <div>
//                 <div class="field-label">Current Balance</div>
//                 <div class="field-value">${customer.totalDue > 0 ? formatCurrency(customer.totalDue) : "Cleared"}</div>
//               </div>
//               <div>
//                 <div class="field-label">Ledger Entries</div>
//                 <div class="field-value">${ledgerRows.length}</div>
//               </div>
//             </div>
//           </div>

//           <div class="summary">
//             <div class="summary-card">
//               <div class="summary-label">Opening Balance</div>
//               <div class="summary-value">${formatCurrency(0)}</div>
//             </div>
//             <div class="summary-card">
//               <div class="summary-label">Current Due</div>
//               <div class="summary-value">${customer.totalDue > 0 ? formatCurrency(customer.totalDue) : "Cleared"}</div>
//             </div>
//             <div class="summary-card">
//               <div class="summary-label">Ledger Status</div>
//               <div class="summary-value">${customer.totalDue <= 0 ? "Cleared" : "Unpaid"}</div>
//             </div>
//           </div>

//           <table>
//             <thead>
//               <tr>
//                 <th style="width: 6%">SN</th>
//                 <th style="width: 14%">Date</th>
//                 <th>Description</th>
//                 <th style="width: 14%">Received</th>
//                 <th style="width: 14%">Due</th>
//                 <th style="width: 14%">Balance</th>
//               </tr>
//             </thead>
//             <tbody>
//               ${rowsHtml || `<tr><td colspan="6" class="center">No ledger entries available</td></tr>`}
//               <tr>
//                 <td colspan="5" class="table-total-label">Total Amount</td>
//                 <td class="right strong table-total-value">${customer.totalDue > 0 ? formatCurrency(customer.totalDue) : "Cleared"}</td>
//               </tr>
//             </tbody>
//           </table>

//           <div class="footer">
//             <div>Prepared by Ledger app</div>
//             <div>Signature: ____________________</div>
//           </div>
//         </body>
//       </html>
//     `;

//     await Print.printAsync({ html });
//   }, [customer, escapeHtml, formatCurrency, ledgerRows]);

//   const deleteCustomer = useCallback(async () => {
//     if (!customer) {
//       return;
//     }

//     await deleteLocalCustomer(customer.clientId);

//     if (token) {
//       try {
//         const apiUrl =
//           process.env.EXPO_PUBLIC_API_URL || "http://localhost:5000";
//         const response = await fetch(
//           `${apiUrl.replace(/\/$/, "")}/api/customers/${customer.clientId}`,
//           {
//             method: "DELETE",
//             headers: {
//               "Content-Type": "application/json",
//               Authorization: `Bearer ${token}`,
//             },
//           },
//         );

//         if (!response.ok && response.status !== 404) {
//           throw new Error(
//             `Server returned ${response.status}: ${response.statusText}`,
//           );
//         }
//       } catch (error) {
//         const errorStatus = (error as { status?: number })?.status;

//         if (errorStatus === 401 || errorStatus === 403) {
//           await logout();
//           return;
//         }

//         console.log("Customer delete sync failed:", error);
//       }
//     }

//     router.back();
//   }, [customer, router, token]);

//   const confirmDeleteCustomer = () => {
//     if (!customer) {
//       return;
//     }

//     Alert.alert(
//       "Delete customer?",
//       `Remove ${customer.name} and all of their ledger entries?`,
//       [
//         { text: "Cancel", style: "cancel" },
//         {
//           text: "Delete",
//           style: "destructive",
//           onPress: () => {
//             void deleteCustomer();
//           },
//         },
//       ],
//     );
//   };

//   const deleteLedgerEntry = async (transaction: Transaction) => {
//     if (!customer) {
//       return;
//     }

//     const nextTransactions = customer.transactions.filter(
//       (entry) => entry !== transaction,
//     );
//     const nextDue = calculateNetBalance(nextTransactions);

//     await updateLocalCustomer(customer.clientId, {
//       totalDue: nextDue,
//       transactions: nextTransactions,
//     });

//     if (token) {
//       try {
//         const apiUrl =
//           process.env.EXPO_PUBLIC_API_URL || "http://localhost:5000";
//         await syncLocalCustomersWithServer(apiUrl, token);
//       } catch (error) {
//         const errorStatus = (error as { status?: number })?.status;

//         if (errorStatus === 401 || errorStatus === 403) {
//           await logout();
//           return;
//         }

//         console.log("Auto-sync after transaction delete failed:", error);
//       }
//     }

//     await loadCustomer();
//   };

//   const confirmDeleteLedgerEntry = (transaction: Transaction) => {
//     const normalizedTransaction = normalizeTransactionRecord(transaction);
//     const entryLabel =
//       normalizedTransaction.description?.trim() ||
//       normalizedTransaction.note?.trim() ||
//       "this ledger entry";

//     Alert.alert("Delete ledger entry?", `Remove ${entryLabel}?`, [
//       { text: "Cancel", style: "cancel" },
//       {
//         text: "Delete",
//         style: "destructive",
//         onPress: () => {
//           void deleteLedgerEntry(transaction);
//         },
//       },
//     ]);
//   };

//   const openModal = () => {
//     setDescription("");
//     setCreditAmount("");
//     setDebitAmount("");
//     setEntryDate(new Date().toISOString().slice(0, 10));
//     setModalVisible(true);
//   };

//   const saveTransaction = async () => {
//     if (!customer) {
//       return;
//     }

//     const parsedCredit = Number(creditAmount);
//     const parsedDebit = Number(debitAmount);

//     if (
//       (!parsedCredit || parsedCredit <= 0) &&
//       (!parsedDebit || parsedDebit <= 0)
//     ) {
//       alert("Enter amount received or amount due");
//       return;
//     }

//     const parsedDate = new Date(`${entryDate}T12:00:00`);

//     if (Number.isNaN(parsedDate.getTime())) {
//       alert("Enter a valid date in YYYY-MM-DD format");
//       return;
//     }

//     const transaction: Transaction = {
//       date: parsedDate.toISOString(),
//       description: description.trim() || "Ledger entry",
//       credit: parsedCredit > 0 ? parsedCredit : 0,
//       debit: parsedDebit > 0 ? parsedDebit : 0,
//     };

//     const nextDue =
//       (Number(customer.totalDue) || 0) + transaction.debit - transaction.credit;

//     await updateLocalCustomer(customer.clientId, {
//       totalDue: nextDue,
//       transactions: [transaction, ...customer.transactions],
//     });

//     if (token) {
//       try {
//         const apiUrl =
//           process.env.EXPO_PUBLIC_API_URL || "http://localhost:5000";
//         await syncLocalCustomersWithServer(apiUrl, token);
//       } catch (error) {
//         const errorStatus = (error as { status?: number })?.status;

//         if (errorStatus === 401 || errorStatus === 403) {
//           await logout();
//           return;
//         }

//         console.log("Auto-sync after transaction save failed:", error);
//       }
//     }

//     setModalVisible(false);
//     await loadCustomer();
//   };

//   const balance = Number(customer?.totalDue) || 0;
//   const isCleared = balance <= 0;

//   if (!customer) {
//     return (
//       <ThemedView style={[styles.screen, { backgroundColor: palette.screen }]}>
//         <View style={styles.centerContent}>
//           <Text style={[styles.emptyTitle, { color: palette.text }]}>
//             Customer not found
//           </Text>
//           <Pressable
//             onPress={() => router.back()}
//             style={[styles.backButton, { backgroundColor: palette.accent }]}
//           >
//             <Text style={styles.backButtonText}>Go Back</Text>
//           </Pressable>
//         </View>
//       </ThemedView>
//     );
//   }

//   return (
//     <ThemedView style={[styles.screen, { backgroundColor: palette.screen }]}>
//       <ScrollView contentContainerStyle={styles.content}>
//         <View
//           style={[
//             styles.summaryCard,
//             { backgroundColor: palette.card, borderColor: palette.border },
//           ]}
//         >
//           <Text style={[styles.customerName, { color: palette.text }]}>
//             {customer.name}
//           </Text>
//           <Text style={[styles.customerPhone, { color: palette.textMuted }]}>
//             {customer.phoneNumber}
//           </Text>
//           <View style={styles.summaryRow}>
//             <Text style={[styles.summaryLabel, { color: palette.textMuted }]}>
//               Current Due
//             </Text>
//             <Text
//               style={[
//                 styles.summaryValue,
//                 isCleared ? styles.green : styles.red,
//               ]}
//             >
//               {isCleared ? "Cleared" : `₨${balance.toFixed(2)}`}
//             </Text>
//           </View>
//           <Pressable
//             style={[
//               styles.deleteCustomerButton,
//               { borderColor: palette.negative },
//             ]}
//             onPress={confirmDeleteCustomer}
//           >
//             <Text
//               style={[styles.deleteCustomerText, { color: palette.negative }]}
//             >
//               Delete customer
//             </Text>
//           </Pressable>
//         </View>

//         <View style={styles.sectionHeader}>
//           <Text style={[styles.sectionTitle, { color: palette.text }]}>
//             Ledger Table
//           </Text>
//           <Text style={[styles.historyCount, { color: palette.textMuted }]}>
//             {ledgerRows.length} entries
//           </Text>
//         </View>

//         {ledgerRows.length === 0 ? (
//           <View
//             style={[
//               styles.emptyHistoryCard,
//               { backgroundColor: palette.card, borderColor: palette.border },
//             ]}
//           >
//             <Text
//               style={[styles.emptyHistoryText, { color: palette.textMuted }]}
//             >
//               No ledger entries yet.
//             </Text>
//           </View>
//         ) : (
//           <View
//             style={[
//               styles.ledgerWrap,
//               { backgroundColor: palette.card, borderColor: palette.border },
//             ]}
//           >
//             <View
//               style={[
//                 styles.ledgerHeaderRow,
//                 { borderBottomColor: palette.border },
//               ]}
//             >
//               <Text
//                 style={[
//                   styles.ledgerHeaderCell,
//                   styles.snCell,
//                   { color: palette.tableHeader },
//                 ]}
//               >
//                 SN
//               </Text>
//               <Text
//                 style={[
//                   styles.ledgerHeaderCell,
//                   styles.dateCell,
//                   { color: palette.tableHeader },
//                 ]}
//               >
//                 Date
//               </Text>
//               <Text
//                 style={[
//                   styles.ledgerHeaderCell,
//                   { color: palette.tableHeader },
//                 ]}
//               >
//                 Received
//               </Text>
//               <Text
//                 style={[
//                   styles.ledgerHeaderCell,
//                   styles.amountCell,
//                   { color: palette.tableHeader },
//                 ]}
//               >
//                 Due
//               </Text>
//               <Text
//                 style={[
//                   styles.ledgerHeaderCell,
//                   styles.amountCell,
//                   { color: palette.tableHeader },
//                 ]}
//               >
//                 Balance
//               </Text>
//             </View>

//             {ledgerRows.map((row) => (
//               <Pressable
//                 key={`${row.sn}-${row.date.toISOString()}`}
//                 style={[
//                   styles.ledgerRow,
//                   { borderBottomColor: palette.border },
//                 ]}
//                 onLongPress={() => confirmDeleteLedgerEntry(row.transaction)}
//                 delayLongPress={350}
//               >
//                 <Text
//                   style={[
//                     styles.ledgerCell,
//                     styles.snCell,
//                     { color: palette.text },
//                   ]}
//                 >
//                   {row.sn}
//                 </Text>
//                 <Text
//                   style={[
//                     styles.ledgerCell,
//                     styles.dateCell,
//                     { color: palette.text },
//                   ]}
//                 >
//                   {row.date.toISOString().slice(0, 10)}
//                 </Text>
//                 <Text
//                   style={[
//                     styles.ledgerCell,
//                     styles.amountCell,
//                     row.credit > 0 ? styles.creditText : styles.mutedText,
//                     {
//                       color:
//                         row.credit > 0 ? palette.positive : palette.textMuted,
//                     },
//                   ]}
//                 >
//                   {row.credit > 0 ? row.credit.toFixed(2) : "-"}
//                 </Text>
//                 <Text
//                   style={[
//                     styles.ledgerCell,
//                     styles.amountCell,
//                     row.debit > 0 ? styles.debitText : styles.mutedText,
//                     {
//                       color:
//                         row.debit > 0 ? palette.negative : palette.textMuted,
//                     },
//                   ]}
//                 >
//                   {row.debit > 0 ? row.debit.toFixed(2) : "-"}
//                 </Text>
//                 <Text
//                   style={[
//                     styles.ledgerCell,
//                     styles.amountCell,
//                     styles.balanceText,
//                     { color: palette.text },
//                   ]}
//                 >
//                   {row.balance.toFixed(2)}
//                 </Text>
//               </Pressable>
//             ))}

//             <View style={[styles.totalRow, { borderTopColor: palette.border }]}>
//               <Text style={[styles.totalLabel, { color: palette.textMuted }]}>
//                 Total balance
//               </Text>
//               <Text
//                 style={[
//                   styles.totalValue,
//                   isCleared ? styles.green : styles.red,
//                 ]}
//               >
//                 {isCleared ? "Cleared" : `₨${balance.toFixed(2)}`}
//               </Text>
//             </View>
//           </View>
//         )}
//       </ScrollView>

//       <View style={styles.actionBar}>
//         <Pressable
//           style={[styles.actionButton, styles.printButton]}
//           onPress={() => {
//             void handlePrintLedger();
//           }}
//         >
//           <Text style={styles.actionButtonText}>Print Ledger</Text>
//         </Pressable>
//         <Pressable
//           style={[styles.actionButton, styles.creditButton]}
//           onPress={openModal}
//         >
//           <Text style={styles.actionButtonText}>Add Ledger Entry</Text>
//         </Pressable>
//       </View>

//       <Modal
//         visible={modalVisible}
//         transparent
//         animationType="fade"
//         onRequestClose={() => setModalVisible(false)}
//       >
//         <View style={styles.modalOverlay}>
//           <View
//             style={[
//               styles.modalCard,
//               { backgroundColor: palette.card, borderColor: palette.border },
//             ]}
//           >
//             <Text style={[styles.modalTitle, { color: palette.text }]}>
//               Add Ledger Entry
//             </Text>
//             <Text style={[styles.modalSubtitle, { color: palette.textMuted }]}>
//               Record payment received or amount due.
//             </Text>

//             <TextInput
//               value={entryDate}
//               onChangeText={setEntryDate}
//               placeholder="YYYY-MM-DD"
//               placeholderTextColor={palette.textMuted}
//               style={[
//                 styles.modalInput,
//                 {
//                   backgroundColor: palette.cardSoft,
//                   color: palette.text,
//                   borderColor: palette.border,
//                 },
//               ]}
//             />
//             <TextInput
//               value={description}
//               onChangeText={setDescription}
//               placeholder="Description"
//               placeholderTextColor={palette.textMuted}
//               style={[
//                 styles.modalInput,
//                 {
//                   backgroundColor: palette.cardSoft,
//                   color: palette.text,
//                   borderColor: palette.border,
//                 },
//               ]}
//             />
//             <TextInput
//               value={creditAmount}
//               onChangeText={setCreditAmount}
//               placeholder="Amount Received (Payment)"
//               placeholderTextColor={palette.textMuted}
//               keyboardType="numeric"
//               style={[
//                 styles.modalInput,
//                 {
//                   backgroundColor: palette.cardSoft,
//                   color: palette.text,
//                   borderColor: palette.border,
//                 },
//               ]}
//             />
//             <TextInput
//               value={debitAmount}
//               onChangeText={setDebitAmount}
//               placeholder="Amount Due (Goods/Services)"
//               placeholderTextColor={palette.textMuted}
//               keyboardType="numeric"
//               style={[
//                 styles.modalInput,
//                 {
//                   backgroundColor: palette.cardSoft,
//                   color: palette.text,
//                   borderColor: palette.border,
//                 },
//               ]}
//             />

//             <View style={styles.modalActions}>
//               <Pressable
//                 style={[styles.modalActionButton, styles.cancelButton]}
//                 onPress={() => setModalVisible(false)}
//               >
//                 <Text style={styles.cancelText}>Cancel</Text>
//               </Pressable>
//               <Pressable
//                 style={[styles.modalActionButton, styles.creditButton]}
//                 onPress={saveTransaction}
//               >
//                 <Text style={styles.actionButtonText}>Save</Text>
//               </Pressable>
//             </View>
//           </View>
//         </View>
//       </Modal>
//     </ThemedView>
//   );
// }

// const styles = StyleSheet.create({
//   screen: {
//     flex: 1,
//   },
//   content: {
//     padding: 16,
//     paddingBottom: 130,
//     gap: 12,
//   },
//   summaryCard: {
//     borderRadius: 24,
//     padding: 20,
//     borderWidth: 1,
//   },
//   customerName: {
//     fontSize: 26,
//     fontWeight: "800",
//   },
//   customerPhone: {
//     marginTop: 6,
//   },
//   summaryRow: {
//     marginTop: 16,
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "space-between",
//   },
//   summaryLabel: {
//     fontSize: 15,
//   },
//   summaryValue: {
//     fontSize: 18,
//     fontWeight: "800",
//   },
//   deleteCustomerButton: {
//     marginTop: 14,
//     borderWidth: 1,
//     borderRadius: 16,
//     paddingVertical: 12,
//     alignItems: "center",
//     backgroundColor: "rgba(220,38,38,0.06)",
//   },
//   deleteCustomerText: {
//     fontSize: 14,
//     fontWeight: "800",
//   },
//   red: {
//     color: "#dc2626",
//   },
//   green: {
//     color: "#16a34a",
//   },
//   sectionHeader: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "space-between",
//     marginTop: 6,
//   },
//   sectionTitle: {
//     fontSize: 18,
//     fontWeight: "800",
//   },
//   historyCount: {
//     fontSize: 13,
//   },
//   emptyHistoryCard: {
//     padding: 24,
//     borderRadius: 18,
//     borderWidth: 1,
//     alignItems: "center",
//   },
//   emptyHistoryText: {
//     fontSize: 14,
//   },
//   ledgerWrap: {
//     borderRadius: 20,
//     borderWidth: 1,
//     overflow: "hidden",
//   },
//   ledgerHeaderRow: {
//     flexDirection: "row",
//     borderBottomWidth: 1,
//     backgroundColor: "rgba(148,163,184,0.06)",
//     alignItems: "center",
//   },
//   ledgerRow: {
//     flexDirection: "row",
//     borderBottomWidth: 1,
//     alignItems: "center",
//   },
//   ledgerHeaderCell: {
//     paddingVertical: 11,
//     paddingHorizontal: 5,
//     fontSize: 10,
//     fontWeight: "800",
//     textTransform: "uppercase",
//     letterSpacing: 0.8,
//   },
//   ledgerCell: {
//     paddingVertical: 11,
//     paddingHorizontal: 5,
//     fontSize: 11,
//     lineHeight: 16,
//   },
//   snCell: {
//     width: 34,
//     textAlign: "center",
//   },
//   dateCell: {
//     width: 82,
//   },
//   amountCell: {
//     width: 54,
//     textAlign: "right",
//   },
//   creditText: {
//     fontWeight: "700",
//   },
//   debitText: {
//     fontWeight: "700",
//   },
//   mutedText: {
//     fontWeight: "600",
//   },
//   balanceText: {
//     fontWeight: "800",
//   },
//   totalRow: {
//     flexDirection: "row",
//     justifyContent: "space-between",
//     alignItems: "center",
//     paddingHorizontal: 14,
//     paddingVertical: 14,
//     borderTopWidth: 1,
//   },
//   totalLabel: {
//     fontSize: 14,
//     fontWeight: "700",
//   },
//   totalValue: {
//     fontSize: 16,
//     fontWeight: "900",
//   },
//   actionBar: {
//     position: "absolute",
//     left: 16,
//     right: 16,
//     bottom: 18,
//     flexDirection: "row",
//     gap: 12,
//   },
//   actionButton: {
//     flex: 1,
//     paddingVertical: 16,
//     borderRadius: 18,
//     alignItems: "center",
//     justifyContent: "center",
//     shadowColor: "#000",
//     shadowOpacity: 0.16,
//     shadowRadius: 12,
//     elevation: 5,
//   },
//   creditButton: {
//     backgroundColor: "#ef4444",
//   },
//   printButton: {
//     backgroundColor: "#ef4444",
//   },
//   paymentButton: {
//     backgroundColor: "#22c55e",
//   },
//   actionButtonText: {
//     color: "#fff",
//     fontWeight: "800",
//     fontSize: 15,
//   },
//   modalOverlay: {
//     flex: 1,
//     backgroundColor: "rgba(15,23,42,0.72)",
//     justifyContent: "center",
//     padding: 20,
//   },
//   modalCard: {
//     borderRadius: 24,
//     padding: 20,
//     borderWidth: 1,
//   },
//   modalTitle: {
//     fontSize: 22,
//     fontWeight: "800",
//   },
//   modalSubtitle: {
//     marginTop: 8,
//     marginBottom: 18,
//     lineHeight: 20,
//   },
//   modalInput: {
//     borderRadius: 16,
//     paddingHorizontal: 16,
//     paddingVertical: 14,
//     fontSize: 16,
//     borderWidth: 1,
//     marginBottom: 12,
//   },
//   modalActions: {
//     flexDirection: "row",
//     gap: 12,
//     marginTop: 6,
//   },
//   modalActionButton: {
//     flex: 1,
//     borderRadius: 16,
//     alignItems: "center",
//     justifyContent: "center",
//     paddingVertical: 14,
//   },
//   cancelButton: {
//     backgroundColor: "rgba(148,163,184,0.12)",
//     borderWidth: 1,
//   },
//   cancelText: {
//     fontWeight: "800",
//   },
//   centerContent: {
//     flex: 1,
//     justifyContent: "center",
//     alignItems: "center",
//     padding: 24,
//   },
//   emptyTitle: {
//     fontSize: 20,
//     fontWeight: "800",
//   },
//   backButton: {
//     marginTop: 16,
//     paddingHorizontal: 18,
//     paddingVertical: 12,
//     borderRadius: 14,
//   },
//   backButtonText: {
//     color: "#fff",
//     fontWeight: "800",
//   },
// });



import * as Print from "expo-print";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ThemedView } from "@/components/themed-view";
import { useAuth } from "@/lib/auth-context";
import {
  fetchRemoteSignature,
  getLocalSignature,
  saveLocalSignature,
} from "@/lib/signature-store";
import {
  Customer,
  Transaction,
  deleteLocalCustomer,
  getLocalCustomers,
  normalizeTransactionRecord,
  syncLocalCustomersWithServer,
  updateLocalCustomer,
} from "@/lib/ledger-store";
import { useTheme } from "@/lib/theme-context";
import { calculateNetBalance } from "@/lib/transaction-utils";

export default function CustomerDetailsScreen() {
  const router = useRouter();
  const { token, user, logout } = useAuth();
  const { colorScheme } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isDark = colorScheme === "dark";
  const palette = {
    screen: isDark ? "#0f172a" : "#f5f7fb",
    card: isDark ? "#111827" : "#ffffff",
    cardSoft: isDark ? "#0f172a" : "#eef4ff",
    border: isDark ? "rgba(148,163,184,0.18)" : "rgba(30,64,175,0.14)",
    text: isDark ? "#f8fafc" : "#0f172a",
    textMuted: isDark ? "#94a3b8" : "#64748b",
    accent: "#38bdf8",
    positive: "#16a34a",
    negative: "#dc2626",
    tableHeader: isDark ? "#cbd5e1" : "#475569",
  };
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [description, setDescription] = useState("");
  const [creditAmount, setCreditAmount] = useState("");
  const [debitAmount, setDebitAmount] = useState("");
  const [entryDate, setEntryDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );

  const formatCurrency = useCallback((value: number) => {
    return `₨${value.toFixed(2)}`;
  }, []);

  const escapeHtml = useCallback((value: string) => {
    return value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }, []);

  const loadCustomer = useCallback(async () => {
    if (!id) {
      setCustomer(null);
      return;
    }

    const customers = await getLocalCustomers();
    const current = customers.find((item) => item.clientId === id) ?? null;
    setCustomer(current);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadCustomer();
    }, [loadCustomer]),
  );

  const sortedTransactions = useMemo(() => {
    if (!customer) {
      return [];
    }

    return [...customer.transactions]
      .map((transaction, originalIndex) => ({ transaction, originalIndex }))
      .sort((left, right) => {
        const leftDate = new Date(left.transaction.date).getTime();
        const rightDate = new Date(right.transaction.date).getTime();

        if (leftDate !== rightDate) {
          return leftDate - rightDate;
        }

        return right.originalIndex - left.originalIndex;
      })
      .map(({ transaction }) => transaction);
  }, [customer]);

  const ledgerRows = useMemo(() => {
    return sortedTransactions.map((transaction, index) => {
      const normalizedTransaction = normalizeTransactionRecord(transaction);
      const credit = Number(normalizedTransaction.credit) || 0;
      const debit = Number(normalizedTransaction.debit) || 0;
      const rowBalance = debit - credit;

      return {
        sn: index + 1,
        date: new Date(normalizedTransaction.date),
        description:
          normalizedTransaction.description?.trim() ||
          normalizedTransaction.note?.trim() ||
          (debit > 0 ? "Debit entry" : "Credit entry"),
        credit,
        debit,
        balance: rowBalance,
        transaction,
      };
    });
  }, [sortedTransactions]);

  const handlePrintLedger = useCallback(async () => {
    if (!customer) {
      return;
    }

    let signature = await getLocalSignature(user?.id ?? "guest");
    if (!signature && token) {
      try {
        signature = await fetchRemoteSignature(
          process.env.EXPO_PUBLIC_API_URL || "http://localhost:5000",
          token,
        );
        if (signature) {
          await saveLocalSignature(user?.id ?? "guest", signature);
        }
      } catch (error) {
        console.error("Failed to load signature for printing:", error);
      }
    }

    const signatureImage =
      signature &&
      /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(signature)
        ? `<img class="signature-image" src="${signature}" alt="Signature" />`
        : "";
    const printedAt = new Date().toLocaleString();
    const rowsHtml = ledgerRows
      .map(
        (row) => `
          <tr>
            <td class="center">${row.sn}</td>
            <td>${row.date.toISOString().slice(0, 10)}</td>
            <td>${escapeHtml(row.description)}</td>
            <td class="right">${row.credit > 0 ? formatCurrency(row.credit) : "-"}</td>
            <td class="right">${row.debit > 0 ? formatCurrency(row.debit) : "-"}</td>
            <td class="right strong">${formatCurrency(row.balance)}</td>
          </tr>
        `,
      )
      .join("");

    const html = `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <style>
            @page { size: A4; margin: 18mm; }
            * { box-sizing: border-box; }
            body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111827; font-size: 12px; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; padding-bottom: 12px; border-bottom: 2px solid #111827; margin-bottom: 14px; }
            .brand { font-size: 22px; font-weight: 800; letter-spacing: 0.5px; }
            .subtitle { margin-top: 4px; color: #4b5563; }
            .meta { text-align: right; font-size: 11px; color: #4b5563; }
            .section { border: 1px solid #d1d5db; border-radius: 10px; padding: 12px; margin-bottom: 14px; }
            .customer-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 18px; }
            .field-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.7px; color: #6b7280; margin-bottom: 2px; }
            .field-value { font-size: 13px; font-weight: 700; }
            .summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }
            .summary-card { border: 1px solid #d1d5db; border-radius: 10px; padding: 10px 12px; }
            .summary-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.7px; color: #6b7280; margin-bottom: 6px; }
            .summary-value { font-size: 14px; font-weight: 800; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #d1d5db; padding: 8px 8px; vertical-align: top; }
            th { background: #f3f4f6; text-transform: uppercase; letter-spacing: 0.6px; font-size: 10px; text-align: left; }
            .center { text-align: center; }
            .right { text-align: right; white-space: nowrap; }
            .strong { font-weight: 800; }
            .table-total-label { text-align: right; font-weight: 700; background: #f9fafb; }
            .table-total-value { text-align: right; font-weight: 800; background: #f9fafb; }
            .footer { margin-top: 16px; display: flex; justify-content: space-between; gap: 16px; font-size: 11px; color: #4b5563; }
            .signature { min-width: 180px; text-align: center; }
            .signature-image { display: block; width: 180px; height: 55px; object-fit: contain; margin: 0 auto 3px; }
            .signature-line { border-top: 1px solid #111827; padding-top: 4px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="brand">Ledger MS</div>
              <div class="subtitle">Official customer ledger statement</div>
            </div>
            <div class="meta">
              <div>Printed: ${printedAt}</div>
              <div>Customer ID: ${escapeHtml(customer.clientId)}</div>
            </div>
          </div>
          <div class="section">
            <div class="customer-grid">
              <div>
                <div class="field-label">Customer Name</div>
                <div class="field-value">${escapeHtml(customer.name)}</div>
              </div>
              <div>
                <div class="field-label">Phone Number</div>
                <div class="field-value">${escapeHtml(customer.phoneNumber || "-")}</div>
              </div>
              <div>
                <div class="field-label">Current Balance</div>
                <div class="field-value">${customer.totalDue > 0 ? formatCurrency(customer.totalDue) : "Cleared"}</div>
              </div>
              <div>
                <div class="field-label">Ledger Entries</div>
                <div class="field-value">${ledgerRows.length}</div>
              </div>
            </div>
          </div>
          <div class="summary">
            <div class="summary-card">
              <div class="summary-label">Opening Balance</div>
              <div class="summary-value">${formatCurrency(0)}</div>
            </div>
            <div class="summary-card">
              <div class="summary-label">Current Due</div>
              <div class="summary-value">${customer.totalDue > 0 ? formatCurrency(customer.totalDue) : "Cleared"}</div>
            </div>
            <div class="summary-card">
              <div class="summary-label">Ledger Status</div>
              <div class="summary-value">${customer.totalDue <= 0 ? "Cleared" : "Unpaid"}</div>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width: 6%">SN</th>
                <th style="width: 14%">Date</th>
                <th>Description</th>
                <th style="width: 14%">Received</th>
                <th style="width: 14%">Due</th>
                <th style="width: 14%">Balance</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || `<tr><td colspan="6" class="center">No ledger entries available</td></tr>`}
              <tr>
                <td colspan="5" class="table-total-label">Total Amount</td>
                <td class="right strong table-total-value">${customer.totalDue > 0 ? formatCurrency(customer.totalDue) : "Cleared"}</td>
              </tr>
            </tbody>
          </table>
          <div class="footer">
            <div>Prepared by Ledger app</div>
            <div class="signature">
              ${signatureImage}
              <div class="signature-line">Signature</div>
            </div>
          </div>
        </body>
      </html>
    `;

    await Print.printAsync({ html });
  }, [customer, escapeHtml, formatCurrency, ledgerRows, token, user?.id]);

  const deleteCustomer = useCallback(async () => {
    if (!customer) return;
    await deleteLocalCustomer(customer.clientId);
    if (token) {
      try {
        const apiUrl = process.env.EXPO_PUBLIC_API_URL || "http://localhost:5000";
        await fetch(`${apiUrl.replace(/\/$/, "")}/api/customers/${customer.clientId}`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        });
      } catch (error) {
        console.log("Customer delete sync failed:", error);
      }
    }
    router.back();
  }, [customer, router, token]);

  const confirmDeleteCustomer = () => {
    if (!customer) return;
    Alert.alert("Delete customer?", `Remove ${customer.name}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void deleteCustomer() },
    ]);
  };

  const deleteLedgerEntry = async (transaction: Transaction) => {
    if (!customer) return;
    const nextTransactions = customer.transactions.filter((entry) => entry !== transaction);
    const nextDue = calculateNetBalance(nextTransactions);
    await updateLocalCustomer(customer.clientId, { totalDue: nextDue, transactions: nextTransactions });
    await loadCustomer();
  };

  const confirmDeleteLedgerEntry = (transaction: Transaction) => {
    Alert.alert("Delete ledger entry?", "Remove this ledger entry?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void deleteLedgerEntry(transaction) },
    ]);
  };

  const openModal = () => {
    setDescription(""); setCreditAmount(""); setDebitAmount("");
    setEntryDate(new Date().toISOString().slice(0, 10));
    setModalVisible(true);
  };

  const saveTransaction = async () => {
    if (!customer) return;
    const parsedCredit = Number(creditAmount);
    const parsedDebit = Number(debitAmount);
    const parsedDate = new Date(`${entryDate}T12:00:00`);

    const transaction: Transaction = {
      date: parsedDate.toISOString(),
      description: description.trim() || "Ledger entry",
      credit: parsedCredit > 0 ? parsedCredit : 0,
      debit: parsedDebit > 0 ? parsedDebit : 0,
    };

    const nextDue = (Number(customer.totalDue) || 0) + transaction.debit - transaction.credit;
    await updateLocalCustomer(customer.clientId, { totalDue: nextDue, transactions: [transaction, ...customer.transactions] });
    setModalVisible(false);
    await loadCustomer();
  };

  const balance = Number(customer?.totalDue) || 0;
  const isCleared = balance <= 0;

  if (!customer) {
    return (
      <ThemedView style={[styles.screen, { backgroundColor: palette.screen }]}>
        <View style={styles.centerContent}>
          <Text style={[styles.emptyTitle, { color: palette.text }]}>Customer not found</Text>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.screen, { backgroundColor: palette.screen }]}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Customer Summary Card */}
        <View style={[styles.summaryCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.customerName, { color: palette.text }]}>{customer.name}</Text>
          <Text style={[styles.customerPhone, { color: palette.textMuted }]}>{customer.phoneNumber}</Text>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: palette.textMuted }]}>Current Due</Text>
            <Text style={[styles.summaryValue, isCleared ? styles.green : styles.red]}>
              {isCleared ? "Cleared" : `₨${balance.toFixed(2)}`}
            </Text>
          </View>
          <Pressable style={[styles.deleteCustomerButton, { borderColor: palette.negative }]} onPress={confirmDeleteCustomer}>
            <Text style={[styles.deleteCustomerText, { color: palette.negative }]}>Delete customer</Text>
          </Pressable>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Ledger Table</Text>
          <Text style={[styles.historyCount, { color: palette.textMuted }]}>{ledgerRows.length} entries</Text>
        </View>

        {ledgerRows.length === 0 ? (
          <View style={[styles.emptyHistoryCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.emptyHistoryText, { color: palette.textMuted }]}>No ledger entries yet.</Text>
          </View>
        ) : (
          /* SOLUTION 1: Wrap table inside a horizontal ScrollView */
          <ScrollView horizontal showsHorizontalScrollIndicator={true}>
            <View style={[styles.ledgerWrap, { backgroundColor: palette.card, borderColor: palette.border, width: 420 }]}>
              <View style={[styles.ledgerHeaderRow, { borderBottomColor: palette.border }]}>
                <Text style={[styles.ledgerHeaderCell, styles.snCell, { color: palette.tableHeader }]}>SN</Text>
                <Text style={[styles.ledgerHeaderCell, styles.dateCell, { color: palette.tableHeader }]}>Date</Text>
                <Text style={[styles.ledgerHeaderCell, styles.amountCell, { color: palette.tableHeader }]}>Received</Text>
                <Text style={[styles.ledgerHeaderCell, styles.amountCell, { color: palette.tableHeader }]}>Due</Text>
                <Text style={[styles.ledgerHeaderCell, styles.amountCell, { color: palette.tableHeader }]}>Balance</Text>
              </View>

              {ledgerRows.map((row) => (
                <Pressable
                  key={`${row.sn}-${row.date.toISOString()}`}
                  style={[styles.ledgerRow, { borderBottomColor: palette.border }]}
                  onLongPress={() => confirmDeleteLedgerEntry(row.transaction)}
                  delayLongPress={350}
                >
                  <Text style={[styles.ledgerCell, styles.snCell, { color: palette.text }]}>{row.sn}</Text>
                  <Text style={[styles.ledgerCell, styles.dateCell, { color: palette.text }]}>{row.date.toISOString().slice(0, 10)}</Text>
                  <Text style={[styles.ledgerCell, styles.amountCell, { color: row.credit > 0 ? palette.positive : palette.textMuted, fontWeight: row.credit > 0 ? "700" : "600" }]}>
                    {row.credit > 0 ? row.credit.toFixed(2) : "-"}
                  </Text>
                  <Text style={[styles.ledgerCell, styles.amountCell, { color: row.debit > 0 ? palette.negative : palette.textMuted, fontWeight: row.debit > 0 ? "700" : "600" }]}>
                    {row.debit > 0 ? row.debit.toFixed(2) : "-"}
                  </Text>
                  <Text style={[styles.ledgerCell, styles.amountCell, styles.balanceText, { color: palette.text }]}>{row.balance.toFixed(2)}</Text>
                </Pressable>
              ))}

              <View style={[styles.totalRow, { borderTopColor: palette.border }]}>
                <Text style={[styles.totalLabel, { color: palette.textMuted }]}>Total balance</Text>
                <Text style={[styles.totalValue, isCleared ? styles.green : styles.red]}>
                  {isCleared ? "Cleared" : `₨${balance.toFixed(2)}`}
                </Text>
              </View>
            </View>
          </ScrollView>
        )}
      </ScrollView>

      {/* Action Bar */}
      <View style={styles.actionBar}>
        <Pressable style={[styles.actionButton, styles.printButton]} onPress={() => { void handlePrintLedger(); }}>
          <Text style={styles.actionButtonText}>Print Ledger</Text>
        </Pressable>
        <Pressable style={[styles.actionButton, styles.creditButton]} onPress={openModal}>
          <Text style={styles.actionButtonText}>Add Ledger Entry</Text>
        </Pressable>
      </View>

      {/* Entry Modal */}
      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>Add Ledger Entry</Text>
            <TextInput value={entryDate} onChangeText={setEntryDate} placeholder="YYYY-MM-DD" placeholderTextColor={palette.textMuted} style={[styles.modalInput, { backgroundColor: palette.cardSoft, color: palette.text, borderColor: palette.border }]} />
            <TextInput value={description} onChangeText={setDescription} placeholder="Description" placeholderTextColor={palette.textMuted} style={[styles.modalInput, { backgroundColor: palette.cardSoft, color: palette.text, borderColor: palette.border }]} />
            <TextInput value={creditAmount} onChangeText={setCreditAmount} placeholder="Amount Received" keyboardType="numeric" placeholderTextColor={palette.textMuted} style={[styles.modalInput, { backgroundColor: palette.cardSoft, color: palette.text, borderColor: palette.border }]} />
            <TextInput value={debitAmount} onChangeText={setDebitAmount} placeholder="Amount Due" keyboardType="numeric" placeholderTextColor={palette.textMuted} style={[styles.modalInput, { backgroundColor: palette.cardSoft, color: palette.text, borderColor: palette.border }]} />
            <View style={styles.modalActions}>
              <Pressable style={[styles.modalActionButton, styles.cancelButton]} onPress={() => setModalVisible(false)}><Text style={styles.cancelText}>Cancel</Text></Pressable>
              <Pressable style={[styles.modalActionButton, styles.creditButton]} onPress={saveTransaction}><Text style={styles.actionButtonText}>Save</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 130, gap: 12 },
  summaryCard: { borderRadius: 24, padding: 20, borderWidth: 1 },
  customerName: { fontSize: 26, fontWeight: "800" },
  customerPhone: { marginTop: 6 },
  summaryRow: { marginTop: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  summaryLabel: { fontSize: 15 },
  summaryValue: { fontSize: 18, fontWeight: "800" },
  deleteCustomerButton: { marginTop: 14, borderWidth: 1, borderRadius: 16, paddingVertical: 12, alignItems: "center", backgroundColor: "rgba(220,38,38,0.06)" },
  deleteCustomerText: { fontSize: 14, fontWeight: "800" },
  red: { color: "#dc2626" },
  green: { color: "#16a34a" },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 },
  sectionTitle: { fontSize: 18, fontWeight: "800" },
  historyCount: { fontSize: 13 },
  emptyHistoryCard: { padding: 24, borderRadius: 18, borderWidth: 1, alignItems: "center" },
  emptyHistoryText: { fontSize: 14 },
  ledgerWrap: { borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  ledgerHeaderRow: { flexDirection: "row", borderBottomWidth: 1, backgroundColor: "rgba(148,163,184,0.06)", alignItems: "center" },
  ledgerRow: { flexDirection: "row", borderBottomWidth: 1, alignItems: "center" },
  ledgerHeaderCell: { paddingVertical: 11, paddingHorizontal: 4, fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8 },
  ledgerCell: { paddingVertical: 11, paddingHorizontal: 4, fontSize: 11, lineHeight: 16 },
  centerContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 8,
  },
  /* Retained explicit widths for horizontal scrolling layout clarity */
  snCell: { width: 34, textAlign: "center" },
  dateCell: { width: 86 },
  amountCell: { width: 84, textAlign: "right" }, // Increased significantly to support larger digits safely
  
  balanceText: { fontWeight: "800" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 40, paddingVertical: 14, borderTopWidth: 1 },
  totalLabel: { fontSize: 14, fontWeight: "700" },
  totalValue: { fontSize: 16, fontWeight: "900" },
  actionBar: { position: "absolute", left: 16, right: 16, bottom: 18, flexDirection: "row", gap: 12 },
  actionButton: { flex: 1, paddingVertical: 16, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  creditButton: { backgroundColor: "#ef4444" },
  printButton: { backgroundColor: "#ef4444" },
  actionButtonText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(15,23,42,0.72)", justifyContent: "center", padding: 20 },
  modalCard: { borderRadius: 24, padding: 20, borderWidth: 1 },
  modalTitle: { fontSize: 22, fontWeight: "800" },
  modalInput: { borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, borderWidth: 1, marginBottom: 12 },
  modalActions: { flexDirection: "row", gap: 12, marginTop: 6 },
  modalActionButton: { flex: 1, borderRadius: 16, alignItems: "center", justifyContent: "center", paddingVertical: 14 },
  cancelButton: { backgroundColor: "rgba(148,163,184,0.12)", borderWidth: 1 },
  cancelText: { fontWeight: "800" },
});