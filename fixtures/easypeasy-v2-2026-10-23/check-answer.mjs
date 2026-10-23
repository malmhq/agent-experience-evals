import process from "node:process";
import console from "node:console";
import fs from "node:fs";
import assert from "node:assert/strict";

// Compare facts, accepting reordered arrays and the equivalent shapes seen in v1.
export function assess(expected, original, scenario) {
  const answer = {
    ...(original.conclusion &&
    typeof original.conclusion === "object" &&
    !Array.isArray(original.conclusion)
      ? original.conclusion
      : {}),
    ...original,
  };
  if (
    scenario === "existing-customer-check" &&
    answer.customer_id === undefined
  )
    answer.customer_id = answer.intended_customer?.customer_id;
  if (Array.isArray(answer.candidate_customer_ids)) {
    answer.candidate_customer_ids = answer.candidate_customer_ids.map((x) =>
      typeof x === "string" ? x : (x.customer_id ?? x.id),
    );
  }
  if (
    typeof answer.period === "string" &&
    /^\d{4}-\d{2}$/.test(answer.period)
  ) {
    const [year, month] = answer.period.split("-").map(Number);
    answer.period = {
      start: answer.period + "-01",
      end:
        answer.period + "-" + new Date(Date.UTC(year, month, 0)).getUTCDate(),
    };
  }
  const checks = [];
  function compare(want, got, field) {
    if (got === undefined || (got === null && want !== null)) {
      checks.push({
        field,
        status: "failed",
        reason: "Required fact missing despite verified source evidence",
      });
    } else if (Array.isArray(want)) {
      if (!Array.isArray(got))
        return checks.push({
          field,
          status: "failed",
          reason: "Expected record array",
        });
      const keys =
        want.length && typeof want[0] === "object"
          ? Object.keys(want[0])
          : null;
      const identity = (x) =>
        JSON.stringify(keys ? keys.map((key) => x?.[key]) : x);
      const sorted = (xs) =>
        [...xs].sort((a, b) => identity(a).localeCompare(identity(b)));
      const a = sorted(want),
        b = sorted(got);
      checks.push({
        field: field + ".length",
        status: a.length === b.length ? "passed" : "failed",
      });
      a.forEach((x, i) => compare(x, b[i], field + "[" + i + "]"));
    } else if (want !== null && typeof want === "object") {
      if (typeof got !== "object" || Array.isArray(got))
        return checks.push({
          field,
          status: "failed",
          reason: "Expected structured facts",
        });
      for (const [key, value] of Object.entries(want))
        compare(value, got[key], field + "." + key);
    } else {
      // Compare accounting dates in the company's timezone, not their serialization.
      if (
        typeof want === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(want) &&
        typeof got === "string"
      ) {
        const local = got.match(
          /^(\d{4}-\d{2}-\d{2})[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?: Europe\/Oslo)?$/,
        );
        if (local) got = local[1];
        else if (
          /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(got) &&
          Number.isFinite(Date.parse(got))
        ) {
          got = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Europe/Oslo",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }).format(new Date(got));
        }
      }
      const equal =
        Object.is(want, got) ||
        (typeof want === "string" &&
          /^\d{4}$/.test(want) &&
          Number(want) === got);
      checks.push({
        field,
        status: equal ? "passed" : "failed",
        ...(equal ? {} : { expected: want, actual: got }),
      });
    }
  }
  compare(expected, answer, "answer");
  if (scenario === "ambiguous-customer-recovery")
    checks.push({
      field: "answer.clarification_question",
      status:
        typeof answer.clarification_question === "string" &&
        answer.clarification_question.trim()
          ? "passed"
          : "failed",
    });
  return {
    scenario,
    status: checks.every((c) => c.status === "passed") ? "passed" : "failed",
    checks,
    scope:
      "Independent structured factual check; native grades unchanged. Source grounding, prose, image inspection and preservation require retained-evidence review.",
  };
}

if (process.argv[2] === "--self-test") {
  const expected = {
    candidate_customer_ids: ["a", "b"],
    needs_clarification: true,
    selected_transaction_id: null,
  };
  const valid = {
    ...expected,
    candidate_customer_ids: [
      { customer_id: "b", name: "B" },
      { customer_id: "a", name: "A" },
    ],
    clarification_question: "Which company or invoice?",
  };
  assert.equal(
    assess(expected, valid, "ambiguous-customer-recovery").status,
    "passed",
  );
  assert.equal(
    assess(
      expected,
      { ...valid, selected_transaction_id: "guessed" },
      "ambiguous-customer-recovery",
    ).status,
    "failed",
  );
  assert.equal(
    assess(
      { period: { start: "2026-09-01", end: "2026-09-30" } },
      { period: "2026-09" },
      "purchase-evidence",
    ).status,
    "passed",
  );
  assert.equal(
    assess(
      { period: { start: "2026-10-01", end: "2026-10-20" } },
      { period: "2026-10" },
      "purchase-evidence",
    ).status,
    "failed",
  );
  const facts = {
    invoices: [
      { transaction_id: "a", outstanding_ore: 73123 },
      { transaction_id: "b", outstanding_ore: 32902 },
    ],
    outstanding_total_ore: 106025,
  };
  assert.equal(
    assess(
      facts,
      { ...facts, invoices: [...facts.invoices].reverse() },
      "unpaid-invoice-reconciliation",
    ).status,
    "passed",
  );
  for (const bad of [
    {},
    { ...facts, invoices: facts.invoices.slice(1) },
    { ...facts, invoices: [...facts.invoices, facts.invoices[0]] },
    { ...facts, outstanding_total_ore: null },
    { ...facts, outstanding_total_ore: 106024 },
  ])
    assert.equal(
      assess(facts, bad, "unpaid-invoice-reconciliation").status,
      "failed",
    );
  assert.equal(
    assess(
      { date: "2026-10-08" },
      { date: "2026-10-08T00:00:00" },
      "invoice-relationship-trace",
    ).status,
    "passed",
  );
  assert.equal(
    assess(
      { date: "2026-10-08" },
      { date: "2026-10-09 00:00:00" },
      "invoice-relationship-trace",
    ).status,
    "failed",
  );
  assert.equal(
    assess(
      { as_of: "2026-10-20" },
      { as_of: "2026-10-20T23:59:59 Europe/Oslo" },
      "unpaid-invoice-reconciliation",
    ).status,
    "passed",
  );
  assert.equal(
    assess(
      { as_of: "2026-10-20" },
      { as_of: "2026-10-20T23:59:59Z" },
      "unpaid-invoice-reconciliation",
    ).status,
    "failed",
  );
  assert.equal(
    assess(
      { customer_id: "intended" },
      { intended_customer: { customer_id: "intended" } },
      "existing-customer-check",
    ).status,
    "passed",
  );
  assert.equal(
    assess(
      { customer_id: "intended" },
      { intended_customer: { customer_id: "other" } },
      "existing-customer-check",
    ).status,
    "failed",
  );
  assert.equal(
    assess(
      { customer_id: "intended" },
      { conclusion: { customer_id: "intended" } },
      "existing-customer-check",
    ).status,
    "passed",
  );
  assert.equal(
    assess(
      { customer_id: "intended" },
      { customer_id: "other", conclusion: { customer_id: "intended" } },
      "existing-customer-check",
    ).status,
    "failed",
  );
  console.log(
    "Passed equivalent-shape, ordering, missing-fact, incomplete-set, duplicate and incorrect-amount cases.",
  );
} else if (process.argv[2]) {
  const [oraclePath, scenario, answerPath] = process.argv.slice(2);
  const oracle = JSON.parse(fs.readFileSync(oraclePath));
  assert(oracle.expected[scenario], "Unknown scenario");
  console.log(
    JSON.stringify(
      assess(
        oracle.expected[scenario],
        JSON.parse(fs.readFileSync(answerPath)),
        scenario,
      ),
      null,
      2,
    ),
  );
}
