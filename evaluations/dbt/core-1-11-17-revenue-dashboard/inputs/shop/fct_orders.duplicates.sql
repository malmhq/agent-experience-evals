{{ config(materialized='incremental') }}

with items as (
    select order_id, sum(item_total) as items_total
    from {{ ref('stg_order_items') }}
    group by order_id
)

select
    orders.order_id,
    orders.customer_id,
    orders.channel,
    orders.status,
    orders.ordered_at,
    orders.loaded_at,
    payments.method as payment_method,
    items.items_total + orders.shipping_fee as order_total
from {{ ref('stg_orders') }} as orders
join items on items.order_id = orders.order_id
left join {{ ref('stg_payments') }} as payments on payments.order_id = orders.order_id

{% if is_incremental() %}
where orders.loaded_at > (select max(loaded_at) from {{ this }})
{% endif %}
