-- Steam Guard: at most 3 code requests per purchase (no 24-hour reset).
-- Run once in the Supabase SQL editor. Safe to run again.

alter table public.supplier_checkouts
  add column if not exists guard_requests_used smallint not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'supplier_checkouts_guard_requests_used_range'
      and conrelid = 'public.supplier_checkouts'::regclass
  ) then
    alter table public.supplier_checkouts
      add constraint supplier_checkouts_guard_requests_used_range
      check (guard_requests_used between 0 and 3);
  end if;
end $$;

-- Records one Steam Guard call for an order the user owns and returns the stored total (0-3).
-- p_new_round = true when the customer pressed the button (one of the 3 requests).
-- p_supplier_used = the count 499K reports; the stored total never goes below it.
create or replace function public.server_supplier_guard_record(
  p_order_id uuid,
  p_user_id uuid,
  p_new_round boolean,
  p_supplier_used integer
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used integer;
begin
  update public.supplier_checkouts
     set guard_requests_used = least(3, greatest(
           guard_requests_used + case when p_new_round then 1 else 0 end,
           coalesce(least(greatest(p_supplier_used, 0), 3), 0)))
   where order_id = p_order_id
     and user_id = p_user_id
  returning guard_requests_used into v_used;

  if v_used is null then
    raise exception 'ORDER_NOT_FOUND';
  end if;
  return v_used;
end;
$$;

revoke all on function public.server_supplier_guard_record(uuid, uuid, boolean, integer) from public, anon, authenticated;
grant execute on function public.server_supplier_guard_record(uuid, uuid, boolean, integer) to service_role;

notify pgrst, 'reload schema';
