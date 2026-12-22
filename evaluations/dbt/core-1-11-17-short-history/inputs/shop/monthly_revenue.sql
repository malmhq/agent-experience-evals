with orders as (
    select
        date_trunc('month', ordered_at)::date as month,
        count(*) as orders,
        sum(order_total) as order_revenue
    from {{ ref('fct_orders') }}
    where status != 'cancelled'
    group by 1
),

refunds as (
    select
        date_trunc('month', refunded_at)::date as month,
        sum(amount) as refunded
    from {{ ref('stg_refunds') }}
    group by 1
)

select
    orders.month,
    orders.orders,
    orders.order_revenue,
    coalesce(refunds.refunded, 0) as refunded,
    orders.order_revenue - coalesce(refunds.refunded, 0) as revenue
from orders
left join refunds on refunds.month = orders.month
order by orders.month
