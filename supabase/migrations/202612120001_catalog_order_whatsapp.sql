begin;

alter table public.catalog_orders
  add column if not exists whatsapp_notification_claimed_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_attribute as column_definition
    where column_definition.attrelid = 'public.catalog_orders'::regclass
      and column_definition.attname = 'whatsapp_notification_claimed_at'
      and not column_definition.attisdropped
      and column_definition.atttypid = 'pg_catalog.timestamptz'::regtype
      and column_definition.atttypmod = -1
      and not column_definition.attnotnull
      and not column_definition.atthasdef
      and column_definition.attidentity = ''
      and column_definition.attgenerated = ''
  ) then
    raise exception 'public.catalog_orders.whatsapp_notification_claimed_at must be a nullable timestamptz column without a default, identity, or generation expression.';
  end if;
end;
$$;

-- Reapply the expected implementation. PostgreSQL rejects incompatible signatures
-- for an existing function instead of replacing it with a different contract.
create or replace function public.claim_catalog_order_whatsapp(order_id uuid)
returns table (
  customer_name text,
  whatsapp_phone text,
  requested_method text,
  delivery_date date,
  items jsonb,
  total numeric
)
language sql
security definer
set search_path = ''
as $$
  update public.catalog_orders as orders
  set whatsapp_notification_claimed_at = now()
  where orders.id = $1
    and orders.whatsapp_notification_claimed_at is null
  returning orders.customer_name, orders.whatsapp_phone, orders.requested_method,
    orders.delivery_date, orders.items, orders.total;
$$;

revoke all on function public.claim_catalog_order_whatsapp(uuid) from public, anon, authenticated;
grant execute on function public.claim_catalog_order_whatsapp(uuid) to service_role;

do $$
begin
  if pg_catalog.has_function_privilege('anon', 'public.claim_catalog_order_whatsapp(uuid)', 'EXECUTE')
    or pg_catalog.has_function_privilege('authenticated', 'public.claim_catalog_order_whatsapp(uuid)', 'EXECUTE')
  then
    raise exception 'The WhatsApp claim function must not be executable by anon or authenticated, including through inherited role grants.';
  end if;
end;
$$;

commit;
