select date_trunc('month', day) as month, sum(revenue) as revenue
from {{ ref('daily_revenue') }}
group by 1
