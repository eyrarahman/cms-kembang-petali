
alter table public.catalog_orders
  add column requested_method text check (requested_method in ('pickup', 'delivery')),
  add column delivery_method text check (delivery_method in ('pickup', 'postage', 'lalamove')),
  add column tracking_value text,
  add constraint catalog_order_tracking_matches_method check (
    tracking_value is null or (
      delivery_method is not null and (
        (delivery_method = 'postage' and tracking_value ~ '^[A-Za-z0-9][A-Za-z0-9 -]{0,99}$')
        or (delivery_method = 'lalamove' and char_length(tracking_value) <= 2048
          and tracking_value ~ '^https://[^[:space:]]+$')
      )
    )
  );

drop function public.submit_catalog_order(uuid, text, text, date, jsonb);

create function public.submit_catalog_order(
  order_id uuid,
  customer_name text,
  whatsapp_phone text,
  delivery_date date,
  requested_items jsonb,
  requested_method text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_items jsonb;
  order_total numeric;
  matched_items integer;
begin
  if requested_method is null or requested_method not in ('pickup', 'delivery') then
    raise exception using errcode = 'P0001', message = 'Choose pickup or delivery.';
  end if;

  if order_id is null
    or customer_name is null or char_length(btrim(customer_name)) not between 1 and 100
    or whatsapp_phone is null or whatsapp_phone !~ '^\+?[0-9][0-9 ()-]{6,24}$'
    or char_length(regexp_replace(whatsapp_phone, '[^0-9]', '', 'g')) not between 7 and 15
    or delivery_date is null or not isfinite(delivery_date)
    or requested_items is null or jsonb_typeof(requested_items) <> 'array'
  then
    raise exception using errcode = 'P0001', message = 'Check your contact details and delivery date.';
  end if;

  if jsonb_array_length(requested_items) not between 1 and 50 then
    raise exception using errcode = 'P0001', message = 'Your order must contain 1 to 50 different items.';
  end if;

  if delivery_date < (now() at time zone 'Asia/Kuala_Lumpur')::date then
    raise exception using errcode = 'P0001', message = 'Choose today or a future delivery date.';
  end if;

  select count(distinct product.id),
    jsonb_agg(jsonb_build_object(
      'name', product.name, 'code', product.product_code,
      'quantity', requested.quantity, 'unit_price', round(product.selling_price::numeric, 2)
    ) order by product.name, product.id),
    sum(requested.quantity * round(product.selling_price::numeric, 2))
  into matched_items, order_items, order_total
  from jsonb_to_recordset(requested_items) as requested(product_id uuid, quantity integer, unit_price numeric)
  join public.products product on product.id = requested.product_id
  where product.status in ('available', 'pre_order')
    and requested.quantity between 1 and 99
    and product.selling_price >= 0
    and requested.unit_price = round(product.selling_price::numeric, 2);

  if matched_items <> jsonb_array_length(requested_items) then
    raise exception using errcode = 'P0001', message = 'An item or price has changed. Refresh the cart and review your order.';
  end if;

  insert into public.catalog_orders (id, customer_name, whatsapp_phone, delivery_date, items, total, requested_method, delivery_method)
  values (order_id, btrim(customer_name), whatsapp_phone, delivery_date, order_items, order_total,
    requested_method, case when requested_method = 'pickup' then 'pickup' end)
  on conflict (id) do nothing;

  return order_id;
end;
$$;

revoke all on function public.submit_catalog_order(uuid, text, text, date, jsonb, text) from public;
grant execute on function public.submit_catalog_order(uuid, text, text, date, jsonb, text) to anon, authenticated;

create function public.save_catalog_order_delivery(
  order_id uuid,
  method text,
  tracking text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_admin() is distinct from true then
    raise exception using errcode = '42501', message = 'Admin access is required.';
  end if;

  if method is null or method not in ('pickup', 'postage', 'lalamove') then
    raise exception using errcode = '22023', message = 'Choose a delivery type.';
  end if;

  update public.catalog_orders
  set delivery_method = method, tracking_value = nullif(btrim(tracking), '')
  where id = order_id;

  return found;
end;
$$;

revoke all on function public.save_catalog_order_delivery(uuid, text, text) from public;
grant execute on function public.save_catalog_order_delivery(uuid, text, text) to authenticated;
