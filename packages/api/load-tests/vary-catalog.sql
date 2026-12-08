-- Makes the generated load-test catalogue less uniform, so stock, premium and
-- tie rules are exercised. Safe to run again: every statement sets fixed values.
--
--   docker compose -f load-tests/docker-compose.yml exec -T postgres \
--     psql -U postgres -d ejabali_loadtest < load-tests/vary-catalog.sql

-- One premium seller.
update seller set is_premium = (name = 'Kickz Corner');

-- About three offers in ten are out of stock, and one product in twelve has nothing in stock.
update inventory_level il
set stocked_quantity = 0, raw_stocked_quantity = '{"value": "0", "precision": 20}'
from offer_inventory_item oi
join offer o on o.id = oi.offer_id
where oi.inventory_item_id = il.inventory_item_id
  and (abs(hashtext(o.id)) % 10 < 3 or abs(hashtext(o.product_id)) % 12 = 0);

-- About one offer in ten has more reserved than stocked.
update inventory_level il
set reserved_quantity = 2000000, raw_reserved_quantity = '{"value": "2000000", "precision": 20}'
from offer_inventory_item oi
join offer o on o.id = oi.offer_id
where oi.inventory_item_id = il.inventory_item_id
  and abs(hashtext(o.id)) % 10 = 3;

-- One product in seven has every seller at the same price, so premium and age decide.
update price p
set amount = case p.currency_code when 'eur' then 99 else 107 end,
    raw_amount = case p.currency_code
      when 'eur' then '{"value": "99", "precision": 20}'::jsonb
      else '{"value": "107", "precision": 20}'::jsonb
    end
from offer_offer_pricing_price op
join offer o on o.id = op.offer_id
where op.price_id = p.id
  and abs(hashtext(o.product_id)) % 7 = 0;

-- Three curated collections, so collection pages and the "curated picks" row
-- have something to show. About one product in five is in one.
insert into product_collection (id, title, handle, created_at, updated_at) values
  ('pcol_lt_weekend', 'Weekend edit', 'weekend-edit', now(), now()),
  ('pcol_lt_rain', 'Rainy day picks', 'rainy-day-picks', now(), now()),
  ('pcol_lt_gifts', 'Gift ideas', 'gift-ideas', now(), now())
on conflict (id) do nothing;

update product
set collection_id = case abs(hashtext(id)) % 15
  when 0 then 'pcol_lt_weekend'
  when 1 then 'pcol_lt_rain'
  when 2 then 'pcol_lt_gifts'
  else null
end
where handle like 'lt-%';
