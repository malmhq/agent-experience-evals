{{ config(materialized='incremental', docs={'show': false}) }}

select * from {{ ref('stg_payments') }}
{% if is_incremental() %}
where paid_at > (select max(paid_at) from {{ this }})
{% endif %}
