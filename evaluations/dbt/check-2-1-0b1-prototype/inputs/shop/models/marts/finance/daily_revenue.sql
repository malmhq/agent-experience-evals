select ordered_at as day, sum(total) as revenue
from {{ ref('fct_orders') }}
where status = 'shipped'
group by 1
