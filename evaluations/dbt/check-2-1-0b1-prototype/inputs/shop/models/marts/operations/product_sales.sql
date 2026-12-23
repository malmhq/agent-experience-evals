select product_id, sum(total) as sales
from {{ ref('fct_orders') }}
group by 1
