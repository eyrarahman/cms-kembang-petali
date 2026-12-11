
create table public.catalog_orders (
  id uuid primary key,
  customer_name text not null,
  whatsapp_phone text not null,
  delivery_date date not null,
  items jsonb not null,
  total numeric not null check (total >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.catalog_orders enable row level security;
revoke all on public.catalog_orders from public, anon, authenticated;
grant select, update (status) on public.catalog_orders to authenticated;

create policy "Admins can read catalog orders" on public.catalog_orders
  for select to authenticated using ((select public.is_admin()));

create policy "Admins can review pending catalog orders" on public.catalog_orders
  for update to authenticated using (status = 'pending' and (select public.is_admin()))
  with check (status in ('approved', 'rejected') and (select public.is_admin()));

create function public.submit_catalog_order(
  order_id uuid,
  customer_name text,
  whatsapp_phone text,
  delivery_date date,
  requested_items jsonb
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

  insert into public.catalog_orders (id, customer_name, whatsapp_phone, delivery_date, items, total)
  values (order_id, btrim(customer_name), whatsapp_phone, delivery_date, order_items, order_total)
  on conflict (id) do nothing;

  return order_id;
end;
$$;

revoke all on function public.submit_catalog_order(uuid, text, text, date, jsonb) from public;
grant execute on function public.submit_catalog_order(uuid, text, text, date, jsonb) to anon, authenticated;
