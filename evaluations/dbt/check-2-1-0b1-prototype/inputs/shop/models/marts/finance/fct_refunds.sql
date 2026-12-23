{{ config(materialized='incremental', on_schema_change='ignore') }}

select * from {{ ref('stg_refunds') }}
{% if is_incremental() %}
where refunded_at > (select max(refunded_at) from {{ this }})
{% endif %}
