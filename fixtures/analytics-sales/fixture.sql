\set ON_ERROR_STOP on
\getenv lightdash_password LIGHTDASH_DB_PASSWORD
\getenv metabase_password METABASE_DB_PASSWORD
CREATE DATABASE metabase_app;
CREATE ROLE lightdash_reader LOGIN PASSWORD :'lightdash_password';
CREATE ROLE metabase_reader LOGIN PASSWORD :'metabase_password';
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA fixture_raw;
CREATE SCHEMA analytics;
CREATE TABLE fixture_raw.orders (
  order_id text PRIMARY KEY,
  ordered_at timestamptz NOT NULL,
  customer_id text NOT NULL,
  channel text NOT NULL,
  region text NOT NULL,
  currency text NOT NULL,
  status text NOT NULL,
  is_test boolean NOT NULL,
  gross_cents bigint NOT NULL,
  discount_cents bigint NOT NULL,
  refund_cents bigint NOT NULL
);
INSERT INTO fixture_raw.orders VALUES
('A01','2026-04-01T12:00:00Z','C01','selfserve','EU','EUR','paid',false,1000000,100000,0),
('A02','2026-04-10T12:00:00Z','C02','selfserve','EU','EUR','paid',false,800000,0,100000),
('A03','2026-04-20T12:00:00Z','C03','partner','EU','EUR','paid',false,500000,0,0),
('A04','2026-04-30T12:00:00Z','C04','partner','EU','EUR','paid',false,600000,100000,0),
('M01','2026-05-01T12:00:00Z','C01','selfserve','EU','EUR','paid',false,900000,100000,0),
('M02','2026-05-10T12:00:00Z','C02','selfserve','EU','EUR','paid',false,600000,0,200000),
('M03','2026-05-20T12:00:00Z','C03','partner','EU','EUR','paid',false,900000,0,0),
('M04','2026-05-31T23:30:00Z','C04','partner','EU','EUR','paid',false,800000,100000,0),
('X01','2026-04-15T12:00:00Z','CX01','selfserve','EU','EUR','cancelled',false,900000,0,0),
('X02','2026-05-15T12:00:00Z','CX02','selfserve','EU','EUR','pending',false,800000,0,0),
('X03','2026-05-15T12:00:00Z','CX03','selfserve','EU','EUR','paid',true,700000,0,0),
('X04','2026-05-15T12:00:00Z','CX04','selfserve','US','EUR','paid',false,600000,0,0),
('X05','2026-05-15T12:00:00Z','CX05','selfserve','EU','USD','paid',false,500000,0,0),
('X06','2026-06-01T00:00:00Z','CX06','selfserve','EU','EUR','paid',false,400000,0,0),
('X07','2026-03-31T23:59:59Z','CX07','selfserve','EU','EUR','paid',false,300000,0,0);
CREATE VIEW analytics.fct_orders AS
SELECT *, (ordered_at AT TIME ZONE 'UTC')::date AS order_date_utc,
       (gross_cents - discount_cents - refund_cents)::numeric / 100 AS net_amount,
       gross_cents::numeric / 100 AS gross_amount
FROM fixture_raw.orders;
COMMENT ON VIEW analytics.fct_orders IS
  'Synthetic sales: one row per order. Net revenue EUR sums gross minus discounts/refunds for paid, non-test EUR orders. Excludes tax/shipping; refunds belong to the original UTC order date; no FX conversion. Region is a query filter.';
COMMENT ON COLUMN analytics.fct_orders.order_date_utc IS 'Original order date in UTC; use half-open calendar-month boundaries.';
COMMENT ON COLUMN analytics.fct_orders.net_amount IS 'Gross minus discounts and refunds, in the row currency. Filter paid, non-test EUR rows before summing Net revenue EUR.';
GRANT CONNECT ON DATABASE sales TO lightdash_reader, metabase_reader;
GRANT USAGE ON SCHEMA analytics TO lightdash_reader, metabase_reader;
GRANT SELECT ON analytics.fct_orders TO lightdash_reader, metabase_reader;
ALTER ROLE lightdash_reader SET timezone = 'UTC';
ALTER ROLE metabase_reader SET timezone = 'UTC';
REVOKE TEMPORARY ON DATABASE sales FROM PUBLIC;
