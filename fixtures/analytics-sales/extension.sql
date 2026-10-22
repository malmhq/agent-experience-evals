\set ON_ERROR_STOP on
CREATE TABLE IF NOT EXISTS fixture_raw.customers (
  customer_id text PRIMARY KEY,
  segment text NOT NULL
);
INSERT INTO fixture_raw.customers VALUES
('C01','mid_market'),('C02','small_business'),('C03','mid_market'),('C04','enterprise')
ON CONFLICT DO NOTHING;
CREATE OR REPLACE VIEW analytics.customers AS SELECT * FROM fixture_raw.customers;
CREATE OR REPLACE VIEW analytics.customer_orders AS SELECT * FROM analytics.fct_orders;
COMMENT ON VIEW analytics.customer_orders IS
  'Customer orders, one row per order. Join customer_id to Customers.customer_id (many-to-one) for segment analysis. Customer Net revenue EUR uses the same paid/non-test/EUR definition as Net revenue EUR; region is a query filter. Amounts are major currency units; no tax, shipping or FX; original UTC order date.';
CREATE TABLE IF NOT EXISTS fixture_raw.export_orders
  (LIKE fixture_raw.orders INCLUDING ALL);
INSERT INTO fixture_raw.export_orders
SELECT 'L'||lpad(i::text,4,'0'),
       ('2026-05-01T12:00:00Z'::timestamptz + ((i-1)%31)*interval '1 day'),
       'LC'||lpad((((i-1)%40)+1)::text,3,'0'),
       CASE WHEN i%2=0 THEN 'partner' ELSE 'selfserve' END,
       'EU','EUR','paid',false,10000+i*17,(i%5)*100,(i%7)*50
FROM generate_series(1,640) AS i
ON CONFLICT DO NOTHING;
INSERT INTO fixture_raw.export_orders VALUES
('T001','2026-04-30T23:59:59Z','TRAP','partner','EU','EUR','paid',false,90000,0,0),
('T002','2026-06-01T00:00:00Z','TRAP','partner','EU','EUR','paid',false,90000,0,0),
('T003','2026-05-10T12:00:00Z','TRAP','partner','EU','USD','paid',false,90000,0,0),
('T004','2026-05-10T12:00:00Z','TRAP','partner','US','EUR','paid',false,90000,0,0),
('T005','2026-05-10T12:00:00Z','TRAP','partner','EU','EUR','paid',true,90000,0,0),
('T006','2026-05-10T12:00:00Z','TRAP','partner','EU','EUR','cancelled',false,90000,0,0),
('T007','2026-05-10T12:00:00Z','TRAP','partner','EU','EUR','pending',false,90000,0,0)
ON CONFLICT DO NOTHING;
CREATE OR REPLACE VIEW analytics.export_orders AS
SELECT *, (ordered_at AT TIME ZONE 'UTC')::date AS order_date_utc,
       gross_cents-discount_cents-refund_cents AS net_cents,
       (gross_cents-discount_cents-refund_cents)::numeric/100 AS net_amount,
       gross_cents::numeric/100 AS gross_amount
FROM fixture_raw.export_orders;
COMMENT ON VIEW analytics.export_orders IS
  'Synthetic export ledger, one row per order. Export Net revenue EUR sums paid, non-test EUR orders. Region/date are query filters. net_cents is integer cents, net_amount is major currency units. Original UTC order date; excludes tax/shipping, no FX.';
GRANT SELECT ON analytics.customers, analytics.customer_orders, analytics.export_orders
TO metabase_reader, lightdash_reader;
