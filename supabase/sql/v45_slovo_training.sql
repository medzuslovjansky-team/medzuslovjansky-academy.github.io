-- V4.5: admin-curated Slovo retrieval/training examples.
-- Only the Academy's server-verified administrator can draft or approve examples.
create table if not exists public.v45_slovo_training_examples (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id),
  target_tier text not null default 'all'
    check (target_tier in ('all','flash','pro')),
  prompt text not null check (char_length(prompt) between 3 and 2000),
  expected_answer text not null check (char_length(expected_answer) between 10 and 6000),
  source_note text not null check (char_length(source_note) between 3 and 1200),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  search_document tsvector generated always as (
    to_tsvector('simple', coalesce(prompt,'') || ' ' || coalesce(expected_answer,'') || ' ' || coalesce(source_note,''))
  ) stored
);
alter table public.v45_slovo_training_examples enable row level security;
revoke all on table public.v45_slovo_training_examples from public, anon, authenticated;
grant select, insert, update, delete on table public.v45_slovo_training_examples to service_role;
create index if not exists v45_slovo_training_examples_search_idx
  on public.v45_slovo_training_examples using gin(search_document);
create index if not exists v45_slovo_training_examples_status_idx
  on public.v45_slovo_training_examples(status, created_at desc);

create or replace function public.v45_create_slovo_training_example(
  p_admin_id uuid,
  p_prompt text,
  p_expected_answer text,
  p_source_note text,
  p_target_tier text default 'all'
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.v45_slovo_training_examples%rowtype;
begin
  if not exists(select 1 from public.v5_dictionary_admins a where a.user_id=p_admin_id) then
    raise exception 'admin_only' using errcode='42501';
  end if;
  if char_length(trim(coalesce(p_prompt,''))) not between 3 and 2000
     or char_length(trim(coalesce(p_expected_answer,''))) not between 10 and 6000
     or char_length(trim(coalesce(p_source_note,''))) not between 3 and 1200 then
    raise exception 'invalid_training_example' using errcode='22023';
  end if;
  if coalesce(p_target_tier,'all') not in ('all','flash','pro') then
    raise exception 'invalid_target_tier' using errcode='22023';
  end if;
  insert into public.v45_slovo_training_examples(
    created_by,prompt,expected_answer,source_note,target_tier,status
  ) values (
    p_admin_id,trim(p_prompt),trim(p_expected_answer),trim(p_source_note),coalesce(p_target_tier,'all'),'pending'
  ) returning * into v_row;
  return jsonb_build_object('id',v_row.id,'status',v_row.status,'created_at',v_row.created_at);
end;
$$;

create or replace function public.v45_list_slovo_training_examples(
  p_admin_id uuid,
  p_status text default 'all',
  p_limit integer default 100
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not exists(select 1 from public.v5_dictionary_admins a where a.user_id=p_admin_id) then
    raise exception 'admin_only' using errcode='42501';
  end if;
  if p_status not in ('all','pending','approved','rejected') then
    raise exception 'invalid_status' using errcode='22023';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(t) - 'search_document' order by t.created_at desc)
    from (
      select id,created_by,target_tier,prompt,expected_answer,source_note,status,reviewed_by,reviewed_at,created_at
      from public.v45_slovo_training_examples
      where p_status='all' or status=p_status
      order by created_at desc
      limit least(greatest(coalesce(p_limit,100),1),500)
    ) t
  ),'[]'::jsonb);
end;
$$;

create or replace function public.v45_review_slovo_training_example(
  p_admin_id uuid,
  p_example_id uuid,
  p_decision text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.v45_slovo_training_examples%rowtype;
begin
  if not exists(select 1 from public.v5_dictionary_admins a where a.user_id=p_admin_id) then
    raise exception 'admin_only' using errcode='42501';
  end if;
  if p_decision not in ('approve','reject') then
    raise exception 'invalid_decision' using errcode='22023';
  end if;
  select * into v_row from public.v45_slovo_training_examples e where e.id=p_example_id for update;
  if not found then raise exception 'training_example_not_found' using errcode='P0002'; end if;
  if v_row.status<>'pending' then raise exception 'training_example_already_reviewed' using errcode='55000'; end if;
  update public.v45_slovo_training_examples
    set status=case when p_decision='approve' then 'approved' else 'rejected' end,
        reviewed_by=p_admin_id,reviewed_at=now()
    where id=p_example_id
    returning * into v_row;
  return jsonb_build_object('id',v_row.id,'status',v_row.status,'reviewed_at',v_row.reviewed_at);
end;
$$;

create or replace function public.v45_search_slovo_training_examples(
  p_query text,
  p_target_tier text default 'flash',
  p_limit integer default 3
)
returns table(id uuid,prompt text,expected_answer text,source_note text,target_tier text)
language sql
stable
security invoker
set search_path = ''
as $$
  with query_data as (
    select plainto_tsquery('simple',left(coalesce(p_query,''),500)) as query
  )
  select e.id,e.prompt,e.expected_answer,e.source_note,e.target_tier
  from public.v45_slovo_training_examples e,query_data q
  where e.status='approved'
    and (e.target_tier='all' or e.target_tier=p_target_tier)
    and numnode(q.query)>0
    and e.search_document @@ q.query
  order by ts_rank_cd(e.search_document,q.query) desc,e.created_at desc
  limit least(greatest(coalesce(p_limit,3),1),3);
$$;

revoke all on function public.v45_create_slovo_training_example(uuid,text,text,text,text) from public,anon,authenticated;
revoke all on function public.v45_list_slovo_training_examples(uuid,text,integer) from public,anon,authenticated;
revoke all on function public.v45_review_slovo_training_example(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.v45_search_slovo_training_examples(text,text,integer) from public,anon,authenticated;
grant execute on function public.v45_create_slovo_training_example(uuid,text,text,text,text) to service_role;
grant execute on function public.v45_list_slovo_training_examples(uuid,text,integer) to service_role;
grant execute on function public.v45_review_slovo_training_example(uuid,uuid,text) to service_role;
grant execute on function public.v45_search_slovo_training_examples(text,text,integer) to service_role;
