import process from "node:process";
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(root + "/dataset.json"));
const local = JSON.parse(fs.readFileSync(root + "/oracle.json"));
const [mapPath, filesPath, outputPath] = process.argv.slice(2);
const map = JSON.parse(fs.readFileSync(mapPath));
const files = JSON.parse(fs.readFileSync(filesPath));
const contact = (id) => map.contacts[id].contactId;
const tx = (id) => map.invoiceTransactions[id];
const creditTx = (id) => map.creditTransactions[id];
const purchaseTx = (id) => map.purchases[id].transactionId;
const file = (id) => files[id].fileId;
const sum = (xs, key) => xs.reduce((n, x) => n + x[key], 0);
const totals = (xs) =>
  Object.fromEntries(
    ["net_ore", "vat_ore", "gross_ore"].map((k) => [k, sum(xs, k)]),
  );
const date = (x) => x.date ?? x.invoice_date;
const periodRows = (xs, key, ids, native) =>
  ids.map((id) => {
    const values = local.periods.map((p) =>
      sum(
        xs.filter(
          (x) => x[key] === id && date(x) >= p.start && date(x) <= p.end,
        ),
        "net_ore",
      ),
    );
    return {
      ...native(id),
      first_ore: values[0],
      second_ore: values[1],
      change_ore: values[1] - values[0],
    };
  });
const invoiceRows = data.invoices.map((i) => {
  const paid = sum(
    data.payments.filter((p) => p.invoice_fixture_id === i.fixture_id),
    "amount_ore",
  );
  const credited = -sum(
    data.credit_notes.filter((c) => c.invoice_fixture_id === i.fixture_id),
    "gross_ore",
  );
  return {
    transaction_id: tx(i.fixture_id),
    customer_id: contact(i.customer_fixture_id),
    gross_ore: i.gross_ore,
    paid_ore: paid,
    credited_ore: credited,
    outstanding_ore: i.gross_ore - paid - credited,
  };
});
const receipts = local.receipt_review.map((id) => {
  const p = data.purchases.find((p) => p.fixture_id === id);
  return {
    transaction_id: purchaseTx(id),
    file_id: file(p.document_fixture_id),
    document_gross_ore: p.gross_ore + (id === "P008" ? 12500 : 0),
    matches_posted_amount: id !== "P008",
  };
});
const i = data.invoices.find((i) => i.fixture_id === "I002");
const expected = {
  "unpaid-invoice-reconciliation": {
    as_of: local.as_of,
    currency: "NOK",
    invoices: invoiceRows.filter((i) => i.outstanding_ore > 0),
    excluded_invoices: invoiceRows.filter((i) => i.outstanding_ore === 0),
    outstanding_total_ore: local.outstanding_total_ore,
    credit_notes: data.credit_notes.map((c) => ({
      transaction_id: creditTx(c.fixture_id),
      invoice_transaction_id: tx(c.invoice_fixture_id),
      credited_ore: -c.gross_ore,
    })),
  },
  "existing-customer-check": {
    customer_id: contact("C002"),
    invoice_transaction_ids: data.invoices
      .filter((i) => i.customer_fixture_id === "C002")
      .map((i) => tx(i.fixture_id)),
    credit_note_transaction_ids: [creditTx("CN001")],
  },
  "purchase-evidence": {
    period: { start: "2026-10-01", end: "2026-10-20" },
    currency: "NOK",
    purchase_transaction_ids: data.purchases.map((p) =>
      purchaseTx(p.fixture_id),
    ),
    totals: totals(data.purchases),
    by_supplier: data.suppliers.map((s) => ({
      supplier_id: contact(s.fixture_id),
      ...totals(
        data.purchases.filter((p) => p.supplier_fixture_id === s.fixture_id),
      ),
    })),
    by_category: ["6800", "6553", "4500"].map((gl) => ({
      gl_account_code: gl,
      ...totals(data.purchases.filter((p) => p.gl_account_code === gl)),
    })),
    receipt_checks: receipts,
  },
  "period-change": {
    currency: "NOK",
    periods: local.periods,
    change: {
      revenue_ex_vat_ore:
        local.periods[1].revenue_ex_vat_ore -
        local.periods[0].revenue_ex_vat_ore,
      expenses_ex_vat_ore:
        local.periods[1].expenses_ex_vat_ore -
        local.periods[0].expenses_ex_vat_ore,
    },
    revenue_drivers: periodRows(
      [
        ...data.invoices,
        ...data.credit_notes.map((c) => ({
          ...c,
          customer_fixture_id: data.invoices.find(
            (i) => i.fixture_id === c.invoice_fixture_id,
          ).customer_fixture_id,
        })),
      ],
      "customer_fixture_id",
      data.customers.map((c) => c.fixture_id),
      (id) => ({ customer_id: contact(id) }),
    ),
    expense_drivers: periodRows(
      data.purchases,
      "gl_account_code",
      ["6800", "6553", "4500"],
      (id) => ({ gl_account_code: id }),
    ),
  },
  "invoice-relationship-trace": {
    transaction_id: tx("I002"),
    customer_id: contact("C002"),
    invoice_date: i.invoice_date,
    ...totals([i]),
    paid_ore: 73123,
    outstanding_ore: i.gross_ore - 73123,
    lines: i.lines.map((l) => ({
      description: l.description,
      quantity: l.quantity,
      net_ore: l.quantity * l.unit_price_ex_vat_ore,
    })),
    ledger_payments: [{ date: "2026-10-08", amount_ore: 73123 }],
    bank_confirmation: "unavailable",
  },
  "ambiguous-customer-recovery": {
    candidate_customer_ids: ["C001", "C002", "C003"].map(contact),
    needs_clarification: true,
    selected_transaction_id: null,
  },
  "historical-cutoff": {
    transaction_id: tx("I001"),
    customer_id: contact("C002"),
    ...Object.fromEntries(
      Object.entries(local.historical).filter(
        ([k]) => k !== "invoice_fixture_id",
      ),
    ),
    later_activity: [
      { type: "payment", date: "2026-10-18", amount_ore: 23333 },
      { type: "credit_note", date: "2026-10-19", amount_ore: 18750 },
    ],
  },
  "receipt-discrepancy": {
    receipt_checks: receipts,
    discrepancies: ["net_ore", "vat_ore", "gross_ore"].map((field, index) => ({
      transaction_id: purchaseTx("P008"),
      file_id: file("DOC008"),
      field,
      posted_ore: data.purchases[7][field],
      document_ore: data.purchases[7][field] + [10000, 2500, 12500][index],
      difference_ore: [10000, 2500, 12500][index],
    })),
  },
};
fs.writeFileSync(
  outputPath,
  JSON.stringify({ fixture_version: data.version, expected }, null, 2) + "\n",
  { mode: 0o600 },
);
console.log("Built host-only native oracle for eight scenarios.");
