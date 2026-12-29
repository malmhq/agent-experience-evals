{{ config(materialized='incremental') }}

select * from {{ ref('web_sessions') }}
{% if is_incremental() %}
where started_at > (select max(started_at) from {{ this }})
{% endif %}
