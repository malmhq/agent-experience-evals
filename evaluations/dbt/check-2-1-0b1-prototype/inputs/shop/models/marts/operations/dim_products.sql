{{ config(docs={'show': true}) }}

select * from {{ ref('stg_products') }}
