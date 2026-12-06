-- V5.0.0 Wiki AI: admin request quotas are unlimited inside the Academy.
-- Provider/model request caps and max tokens per individual completion still apply.
alter table public.wiki_ai_limits
  drop constraint if exists wiki_ai_limits_max_output_tokens_check;
alter table public.wiki_ai_limits
  add constraint wiki_ai_limits_max_output_tokens_check
  check (max_output_tokens >= 100 and max_output_tokens <= 131072);

update public.wiki_ai_limits set
  daily_limit=10000, monthly_limit=100000, max_input_chars=50000,
  max_output_tokens=32768, enabled=true, updated_at=now()
where role='admin' and tier in ('flash','ultra');
update public.wiki_ai_limits set
  daily_limit=10000, monthly_limit=100000, max_input_chars=50000,
  max_output_tokens=131072, enabled=true, updated_at=now()
where role='admin' and tier='pro';

update public.wiki_ai_limits set daily_limit=3,monthly_limit=40,max_input_chars=6000,max_output_tokens=2048,enabled=true,updated_at=now()
where role='guest' and tier='flash';
update public.wiki_ai_limits set daily_limit=1,monthly_limit=5,max_input_chars=6000,max_output_tokens=4096,enabled=true,updated_at=now()
where role='guest' and tier='pro';
update public.wiki_ai_limits set daily_limit=0,monthly_limit=0,max_input_chars=6000,max_output_tokens=4096,enabled=false,updated_at=now()
where role='guest' and tier='ultra';

update public.wiki_ai_limits set daily_limit=20,monthly_limit=400,max_input_chars=20000,max_output_tokens=5000,enabled=true,updated_at=now()
where role='student' and tier='flash';
update public.wiki_ai_limits set daily_limit=6,monthly_limit=100,max_input_chars=30000,max_output_tokens=10000,enabled=true,updated_at=now()
where role='student' and tier='pro';
update public.wiki_ai_limits set daily_limit=0,monthly_limit=0,max_input_chars=30000,max_output_tokens=12000,enabled=false,updated_at=now()
where role='student' and tier='ultra';

update public.wiki_ai_limits set daily_limit=30,monthly_limit=600,max_input_chars=24000,max_output_tokens=6000,enabled=true,updated_at=now()
where role='contributor' and tier='flash';
update public.wiki_ai_limits set daily_limit=10,monthly_limit=200,max_input_chars=40000,max_output_tokens=12000,enabled=true,updated_at=now()
where role='contributor' and tier='pro';
update public.wiki_ai_limits set daily_limit=0,monthly_limit=0,max_input_chars=50000,max_output_tokens=16000,enabled=false,updated_at=now()
where role='contributor' and tier='ultra';

create or replace function public.wiki_reserve_ai_request(
  p_request_id uuid,
  p_idempotency_key uuid,
  p_owner_kind text,
  p_owner_key text,
  p_user_id uuid,
  p_role text,
  p_tier text,
  p_input_chars integer
)
returns jsonb
language plpgsql
set search_path to ''
as $function$
declare
  v_limit public.wiki_ai_limits%rowtype;
  v_daily integer;
  v_monthly integer;
  v_enabled boolean;
  v_today timestamptz:=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
  v_month timestamptz:=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC';
  v_daily_used integer;
  v_monthly_used integer;
  v_existing public.wiki_ai_requests%rowtype;
begin
  if p_request_id is null or p_idempotency_key is null
    or p_owner_kind not in ('user','guest')
    or char_length(coalesce(p_owner_key,'')) not between 8 and 128
    or p_tier not in ('flash','pro','ultra')
    or p_role not in ('guest','student','contributor','admin')
    or p_input_chars is null or p_input_chars<1 then
    raise exception 'invalid_wiki_ai_reservation' using errcode='22023';
  end if;
  if (p_owner_kind='user' and (p_user_id is null or p_owner_key<>p_user_id::text))
    or (p_owner_kind='guest' and p_user_id is not null) then
    raise exception 'invalid_wiki_ai_owner' using errcode='22023';
  end if;
  -- The admin role is trusted only when the caller's user id is in the server-side admin table.
  if p_role='admin' and (
    p_user_id is null or not exists(
      select 1 from public.v5_dictionary_admins a where a.user_id=p_user_id
    )
  ) then
    raise exception 'admin_role_not_authorized' using errcode='42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_owner_kind||':'||p_owner_key||':'||p_tier,0)
  );

  select * into v_existing
  from public.wiki_ai_requests
  where owner_kind=p_owner_kind and owner_key=p_owner_key
    and idempotency_key=p_idempotency_key;
  if found then
    return jsonb_build_object(
      'allowed',false,'duplicate',true,'status',v_existing.status,
      'request_id',v_existing.id,
      'answer',case when v_existing.status='completed' then v_existing.result_text else null end
    );
  end if;

  update public.wiki_ai_requests
  set status='failed',finished_at=now(),error_code='reservation_expired'
  where owner_kind=p_owner_kind and owner_key=p_owner_key and tier=p_tier
    and status='reserved' and created_at<now()-interval '15 minutes';

  select * into v_limit
  from public.wiki_ai_limits
  where role=p_role and tier=p_tier;
  if not found then
    raise exception 'wiki_ai_limit_not_configured' using errcode='P0002';
  end if;

  v_daily:=v_limit.daily_limit;
  v_monthly:=v_limit.monthly_limit;
  v_enabled:=v_limit.enabled;

  if p_role<>'admin' and p_user_id is not null then
    select coalesce(o.daily_limit,v_daily),
           coalesce(o.monthly_limit,v_monthly),
           coalesce(o.enabled,v_enabled)
      into v_daily,v_monthly,v_enabled
    from (select 1) seed
    left join public.wiki_ai_limit_overrides o
      on o.user_id=p_user_id and o.tier=p_tier;
  end if;

  if p_input_chars>v_limit.max_input_chars then
    return jsonb_build_object(
      'allowed',false,'reason','input_limit',
      'max_input_chars',v_limit.max_input_chars
    );
  end if;

  if p_role<>'admin' and (not v_enabled or v_daily=0 or v_monthly=0) then
    return jsonb_build_object(
      'allowed',false,'reason','tier_disabled',
      'daily_limit',v_daily,'monthly_limit',v_monthly
    );
  end if;

  select count(*) into v_daily_used
  from public.wiki_ai_requests
  where owner_kind=p_owner_kind and owner_key=p_owner_key and tier=p_tier
    and created_at>=v_today
    and (status='completed' or (status='reserved' and created_at>=now()-interval '15 minutes'));
  select count(*) into v_monthly_used
  from public.wiki_ai_requests
  where owner_kind=p_owner_kind and owner_key=p_owner_key and tier=p_tier
    and created_at>=v_month
    and (status='completed' or (status='reserved' and created_at>=now()-interval '15 minutes'));

  if p_role<>'admin' and v_daily_used>=v_daily then
    return jsonb_build_object(
      'allowed',false,'reason','daily_limit','used',v_daily_used,
      'limit',v_daily,'reset_at',v_today+interval '1 day'
    );
  end if;
  if p_role<>'admin' and v_monthly_used>=v_monthly then
    return jsonb_build_object(
      'allowed',false,'reason','monthly_limit','used',v_monthly_used,'limit',v_monthly
    );
  end if;

  insert into public.wiki_ai_requests(
    id,owner_kind,owner_key,user_id,tier,status,idempotency_key,input_chars
  ) values(
    p_request_id,p_owner_kind,p_owner_key,p_user_id,p_tier,'reserved',p_idempotency_key,p_input_chars
  );

  return jsonb_build_object(
    'allowed',true,'request_id',p_request_id,'used',v_daily_used+1,
    'limit',case when p_role='admin' then -1 else v_daily end,
    'monthly_used',v_monthly_used+1,
    'monthly_limit',case when p_role='admin' then -1 else v_monthly end,
    'reset_at',v_today+interval '1 day',
    'max_input_chars',v_limit.max_input_chars,
    'max_output_tokens',v_limit.max_output_tokens,
    'unlimited',p_role='admin'
  );
end;
$function$;

create or replace function public.wiki_finish_ai_request(
  p_request_id uuid,
  p_success boolean,
  p_model text default ''::text,
  p_result_text text default null::text,
  p_output_chars integer default 0,
  p_error_code text default ''::text
)
returns jsonb
language plpgsql
set search_path to ''
as $function$
declare
  v_row public.wiki_ai_requests%rowtype;
begin
  update public.wiki_ai_requests
  set status=case when p_success then 'completed' else 'failed' end,
      model=left(coalesce(p_model,''),160),
      result_text=case when p_success then left(coalesce(p_result_text,''),500000) else null end,
      output_chars=greatest(coalesce(p_output_chars,0),0),
      error_code=case when p_success then '' else left(coalesce(p_error_code,''),80) end,
      finished_at=now()
  where id=p_request_id and status='reserved'
  returning * into v_row;

  if not found then
    select * into v_row from public.wiki_ai_requests where id=p_request_id;
    if not found then
      raise exception 'wiki_ai_request_not_found' using errcode='P0002';
    end if;
  end if;

  return jsonb_build_object('status',v_row.status,'request_id',v_row.id);
end;
$function$;

comment on function public.wiki_reserve_ai_request(uuid,uuid,text,text,uuid,text,text,integer)
  is 'Reserves and logs Wiki AI requests. Authenticated admins bypass daily/monthly usage quotas but still obey model API limits, input limits, and request idempotency.';
