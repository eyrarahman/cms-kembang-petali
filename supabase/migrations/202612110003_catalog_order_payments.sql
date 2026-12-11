
alter table public.catalog_orders
  add column payment_status text not null default 'unpaid',
  add column amount_paid numeric not null default 0,
  add constraint catalog_order_payment_matches_total check (
    amount_paid = round(amount_paid, 2) and (
      (payment_status = 'unpaid' and amount_paid = 0)
      or (payment_status = 'partial' and amount_paid > 0 and amount_paid < total)
      or (payment_status = 'paid' and amount_paid = total)
    )
  );

create function public.record_catalog_order_payment(
  order_id uuid,
  payment_state text,
  partial_amount numeric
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

  if payment_state is null or payment_state not in ('unpaid', 'partial', 'paid') then
    raise exception using errcode = '22023', message = 'Choose a payment status.';
  end if;

  update public.catalog_orders
  set payment_status = payment_state,
      amount_paid = case payment_state
        when 'paid' then total
        when 'partial' then partial_amount
        else 0
      end
  where id = order_id
    and (payment_state <> 'partial' or (
      partial_amount > 0 and partial_amount < total
      and partial_amount = round(partial_amount, 2)
    ));

  return found;
end;
$$;

revoke all on function public.record_catalog_order_payment(uuid, text, numeric) from public;
grant execute on function public.record_catalog_order_payment(uuid, text, numeric) to authenticated;
