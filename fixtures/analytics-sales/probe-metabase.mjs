import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import assert from "node:assert/strict";
import console from "node:console";
import process from "node:process";
import { URL } from "node:url";

const fixture = JSON.parse(process.env.METABASE_FIXTURE);
const client = new Client({ name: "analytics-sales-readiness", version: "1" });
const field = (name, options = {}) => [
  "field",
  options,
  fixture.field_ids[name],
];
const filters = [
  ["=", {}, field("status"), "paid"],
  ["=", {}, field("is_test"), false],
  ["=", {}, field("currency"), "EUR"],
  ["=", {}, field("region"), "EU"],
  [">=", {}, field("order_date_utc"), "2026-04-01"],
  ["<", {}, field("order_date_utc"), "2026-06-01"],
];
const query = (stage) => ({
  "lib/type": "mbql/query",
  database: fixture.database_id,
  stages: [
    {
      "lib/type": "mbql.stage/mbql",
      "source-table": fixture.table_id,
      filters,
      ...stage,
    },
  ],
});
try {
  await client.connect(
    new StreamableHTTPClientTransport(
      new URL("http://analytics-sales-mcp-forwarder:8788/mcp"),
    ),
  );
  const inventory = await client.listTools();
  const results = [];
  for (const [name, args] of [
    [
      "get_content",
      {
        items: [{ type: "metric", id: fixture.metric_ids["Net revenue EUR"] }],
        include: ["definition"],
      },
    ],
    [
      "execute_query",
      {
        query: query({
          aggregation: [["sum", { name: "revenue" }, field("net_amount")]],
          breakout: [field("order_date_utc", { "temporal-unit": "month" })],
          "order-by": [
            ["asc", {}, field("order_date_utc", { "temporal-unit": "month" })],
          ],
        }),
      },
    ],
    [
      "execute_query",
      {
        query: query({
          fields: [
            "order_id",
            "customer_id",
            "channel",
            "gross_cents",
            "discount_cents",
            "refund_cents",
            "net_amount",
          ].map((name) => field(name)),
          "order-by": [["asc", {}, field("order_id")]],
        }),
      },
    ],
  ]) {
    const result = await client.callTool({ name, arguments: args });
    if (result.isError) throw new Error(JSON.stringify(result));
    results.push({ name, result });
  }
  const payload = (index) =>
    JSON.parse(
      results[index].result.content.find(({ type }) => type === "text").text,
    );
  assert.deepEqual(payload(1).rows, [
    ["2026-04-01T00:00:00Z", 26000],
    ["2026-05-01T00:00:00Z", 28000],
  ]);
  assert.deepEqual(payload(2).rows, [
    ["A01", "C01", "selfserve", 1000000, 100000, 0, 9000],
    ["A02", "C02", "selfserve", 800000, 0, 100000, 7000],
    ["A03", "C03", "partner", 500000, 0, 0, 5000],
    ["A04", "C04", "partner", 600000, 100000, 0, 5000],
    ["M01", "C01", "selfserve", 900000, 100000, 0, 8000],
    ["M02", "C02", "selfserve", 600000, 0, 200000, 4000],
    ["M03", "C03", "partner", 900000, 0, 0, 9000],
    ["M04", "C04", "partner", 800000, 100000, 0, 7000],
  ]);
  console.log(
    JSON.stringify({ tools: inventory.tools.map(({ name }) => name), results }),
  );
} finally {
  await client.close();
}
