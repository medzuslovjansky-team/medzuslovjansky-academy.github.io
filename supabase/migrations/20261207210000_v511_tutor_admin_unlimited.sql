-- V5.1.1: allow verified Academy admins unlimited Tutor requests while keeping usage telemetry.
create or replace function public.v5_consume_ai_request(
  p_user_id uuid,
  p_daily_limit integer default 10
)
returns table(allowed boolean,used integer,reset_at timestamptz)
language plpgsql
set search_path to ''
as $function$
declare
  v_used integer;
  v_day date := (now() at time zone 'UTC')::date;
  v_reset timestamptz := (((now() at time zone 'UTC')::date + 1)::timestamp at time zone 'UTC');
  v_admin boolean := false;
begin
  if p_user_id is null then
    raise exception 'user_id_required' using errcode='22023';
  end if;
  if p_daily_limit is null or p_daily_limit < 1 or p_daily_limit > 50 then
    raise exception 'invalid_daily_limit' using errcode='22023';
  end if;

  select exists(
    select 1 from public.v5_dictionary_admins a where a.user_id=p_user_id
  ) into v_admin;

  -- Admin requests remain counted for telemetry but are never rejected by the Academy cap.
  if v_admin then
    insert into public.v5_ai_usage_daily as daily_usage(
      user_id,usage_date,request_count,updated_at
    )
    values(p_user_id,v_day,1,now())
    on conflict(user_id,usage_date) do update
      set request_count=daily_usage.request_count+1,updated_at=now()
    returning request_count into v_used;

    return query select true,v_used,v_reset;
    return;
  end if;

  insert into public.v5_ai_usage_daily as daily_usage(
    user_id,usage_date,request_count,updated_at
  )
  values(p_user_id,v_day,1,now())
  on conflict(user_id,usage_date) do update
    set request_count=daily_usage.request_count+1,updated_at=now()
    where daily_usage.request_count<p_daily_limit
  returning request_count into v_used;

  if v_used is null then
    select daily_usage.request_count into v_used
    from public.v5_ai_usage_daily as daily_usage
    where daily_usage.user_id=p_user_id and daily_usage.usage_date=v_day;

    return query select false,coalesce(v_used,p_daily_limit),v_reset;
  else
    return query select true,v_used,v_reset;
  end if;
end;
$function$;

comment on function public.v5_consume_ai_request(uuid,integer) is
  'Consumes one Tutor request. Academy admins bypass the daily cap but their usage is still counted.';
