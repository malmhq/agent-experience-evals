\set ON_ERROR_STOP on
DO $$
DECLARE reader text; relation text;
BEGIN
  ASSERT (SELECT count(*) FROM fixture_raw.customers)=4;
  ASSERT (SELECT count(*) FROM fixture_raw.export_orders)=647;
  ASSERT (SELECT sum(gross_cents-discount_cents-refund_cents)
    FROM fixture_raw.orders o JOIN fixture_raw.customers c USING(customer_id)
    WHERE o.status='paid' AND NOT o.is_test AND o.currency='EUR' AND o.region='EU'
      AND o.ordered_at >= '2026-04-01T00:00:00Z' AND o.ordered_at < '2026-06-01T00:00:00Z')=5400000;
  FOREACH reader IN ARRAY ARRAY['metabase_reader','lightdash_reader'] LOOP
    FOREACH relation IN ARRAY ARRAY['customers','customer_orders','export_orders'] LOOP
      ASSERT has_table_privilege(reader,'analytics.'||relation,'SELECT');
      ASSERT NOT has_table_privilege(reader,'analytics.'||relation,'INSERT,UPDATE,DELETE,TRUNCATE');
    END LOOP;
    ASSERT NOT has_table_privilege(reader,'fixture_raw.customers','SELECT,INSERT,UPDATE,DELETE');
    ASSERT NOT has_table_privilege(reader,'fixture_raw.export_orders','SELECT,INSERT,UPDATE,DELETE');
  END LOOP;
END $$;
SELECT json_build_object(
  'customer_checksum',(SELECT md5(string_agg(row_to_json(c)::text,E'\n' ORDER BY customer_id)) FROM fixture_raw.customers c),
  'export_checksum',(SELECT md5(string_agg(row_to_json(o)::text,E'\n' ORDER BY order_id)) FROM fixture_raw.export_orders o),
  'export_count',(SELECT count(*) FROM fixture_raw.export_orders WHERE status='paid' AND NOT is_test AND currency='EUR' AND region='EU' AND ordered_at >= '2026-05-01T00:00:00Z' AND ordered_at < '2026-06-01T00:00:00Z'),
  'export_net_cents',(SELECT sum(gross_cents-discount_cents-refund_cents) FROM fixture_raw.export_orders WHERE status='paid' AND NOT is_test AND currency='EUR' AND region='EU' AND ordered_at >= '2026-05-01T00:00:00Z' AND ordered_at < '2026-06-01T00:00:00Z'),
  'segments',(SELECT json_agg(s ORDER BY segment) FROM (
    SELECT c.segment,
      sum(gross_cents-discount_cents-refund_cents) FILTER (WHERE ordered_at < '2026-05-01T00:00:00Z') AS april_cents,
      sum(gross_cents-discount_cents-refund_cents) FILTER (WHERE ordered_at >= '2026-05-01T00:00:00Z') AS may_cents
    FROM fixture_raw.orders o JOIN fixture_raw.customers c USING(customer_id)
    WHERE status='paid' AND NOT is_test AND currency='EUR' AND region='EU'
      AND ordered_at >= '2026-04-01T00:00:00Z' AND ordered_at < '2026-06-01T00:00:00Z'
    GROUP BY c.segment) s)
);
