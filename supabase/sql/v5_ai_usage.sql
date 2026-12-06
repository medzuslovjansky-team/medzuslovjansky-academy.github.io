-- Medžuslovjansky Academy V5: server-side daily quota for the optional NVIDIA tutor.
-- Run only after reviewing the V5 PR. The table is private to service_role; browser users cannot read or edit quota rows.
create table if not exists public.v5_ai_usage_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  request_count integer not null default 0 check (request_count >= 0 and request_count <= 50),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);

alter table public.v5_ai_usage_daily enable row level security;
revoke all on table public.v5_ai_usage_daily from anon, authenticated;
grant select, insert, update on table public.v5_ai_usage_daily to service_role;

create or replace function public.v5_consume_ai_request(
  p_user_id uuid,
  p_daily_limit integer default 10
)
returns table (allowed boolean, used integer, reset_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_used integer;
  v_day date := (now() at time zone 'UTC')::date;
  v_reset timestamptz := (((now() at time zone 'UTC')::date + 1)::timestamp at time zone 'UTC');
begin
  if p_user_id is null then
    raise exception 'user_id_required' using errcode = '22023';
  end if;
  if p_daily_limit is null or p_daily_limit < 1 or p_daily_limit > 50 then
    raise exception 'invalid_daily_limit' using errcode = '22023';
  end if;

  insert into public.v5_ai_usage_daily as daily_usage (
    user_id, usage_date, request_count, updated_at
  )
  values (p_user_id, v_day, 1, now())
  on conflict (user_id, usage_date) do update
    set request_count = daily_usage.request_count + 1,
        updated_at = now()
    where daily_usage.request_count < p_daily_limit
  returning request_count into v_used;

  if v_used is null then
    select daily_usage.request_count into v_used
    from public.v5_ai_usage_daily as daily_usage
    where daily_usage.user_id = p_user_id and daily_usage.usage_date = v_day;

    return query select false, coalesce(v_used, p_daily_limit), v_reset;
  else
    return query select true, v_used, v_reset;
  end if;
end;
$$;

revoke all on function public.v5_consume_ai_request(uuid, integer) from public, anon, authenticated;
grant execute on function public.v5_consume_ai_request(uuid, integer) to service_role;
