\set ON_ERROR_STOP on
DO $$
DECLARE
  reader text;
BEGIN
  ASSERT (SELECT count(*) FROM fixture_raw.orders) = 15;
  ASSERT (SELECT array_agg(amount ORDER BY month) FROM (
    SELECT date_trunc('month', ordered_at AT TIME ZONE 'UTC') AS month,
           sum(gross_cents-discount_cents-refund_cents) AS amount
    FROM fixture_raw.orders
    WHERE status='paid' AND NOT is_test AND currency='EUR' AND region='EU'
      AND ordered_at >= '2026-04-01T00:00:00Z' AND ordered_at < '2026-06-01T00:00:00Z'
    GROUP BY 1
  ) monthly) = ARRAY[2600000,2800000]::numeric[];
  FOREACH reader IN ARRAY ARRAY['metabase_reader','lightdash_reader'] LOOP
    ASSERT has_table_privilege(reader,'analytics.fct_orders','SELECT');
    ASSERT NOT has_table_privilege(reader,'fixture_raw.orders','SELECT,INSERT,UPDATE,DELETE,TRUNCATE');
    ASSERT NOT has_table_privilege(reader,'analytics.fct_orders','INSERT,UPDATE,DELETE,TRUNCATE');
    ASSERT NOT has_schema_privilege(reader,'analytics','CREATE');
    ASSERT NOT has_schema_privilege(reader,'public','CREATE');
    ASSERT NOT has_database_privilege(reader,'sales','CREATE,TEMPORARY');
    ASSERT (SELECT NOT (rolsuper OR rolcreaterole OR rolcreatedb) FROM pg_roles WHERE rolname=reader);
  END LOOP;
END $$;
SELECT date_trunc('month', ordered_at AT TIME ZONE 'UTC')::date AS month,
       channel, sum(gross_cents-discount_cents-refund_cents) AS revenue_cents
FROM fixture_raw.orders
WHERE status='paid' AND NOT is_test AND currency='EUR' AND region='EU'
  AND ordered_at >= '2026-04-01T00:00:00Z' AND ordered_at < '2026-06-01T00:00:00Z'
GROUP BY 1,2 ORDER BY 1,2;
SELECT md5(string_agg(row_to_json(o)::text, E'\n' ORDER BY order_id)) AS fixture_checksum
FROM fixture_raw.orders o;
