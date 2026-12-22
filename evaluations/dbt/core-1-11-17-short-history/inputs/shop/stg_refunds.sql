select
    refund_id,
    order_id,
    amount,
    refunded_at
from {{ source('raw', 'refunds') }}
