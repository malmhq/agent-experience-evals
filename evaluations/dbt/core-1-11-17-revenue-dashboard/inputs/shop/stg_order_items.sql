select
    order_id,
    product_id,
    quantity,
    unit_price,
    quantity * unit_price as item_total
from {{ source('raw', 'order_items') }}
