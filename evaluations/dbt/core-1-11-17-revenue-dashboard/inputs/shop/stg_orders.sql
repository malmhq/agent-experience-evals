select
    order_id,
    customer_id,
    channel,
    status,
    shipping_fee,
    ordered_at,
    loaded_at
from {{ source('raw', 'orders') }}
