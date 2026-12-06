-- V5.1: owner-only AI-assisted dictionary review workflow.
create table if not exists public.v5_dictionary_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.v5_dictionary_admins enable row level security;
revoke all on table public.v5_dictionary_admins from public, anon, authenticated;
grant select on table public.v5_dictionary_admins to service_role;

do $bootstrap$
declare user_count bigint; first_user uuid;
begin
  select count(*) into user_count from auth.users;
  if user_count <> 1 then
    raise exception 'V5.1 admin bootstrap requires exactly one existing Auth user; found %', user_count;
  end if;
  select id into first_user from auth.users order by created_at asc limit 1;
  insert into public.v5_dictionary_admins(user_id) values(first_user) on conflict(user_id) do nothing;
end
$bootstrap$;

create table if not exists public.v5_dictionary_proposals (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id),
  operation text not null check(operation in ('add','edit')),
  target_latin text,
  request_text text not null check(char_length(request_text) between 3 and 1200),
  source_note text not null check(char_length(source_note) between 3 and 1000),
  proposed_entry jsonb not null check(jsonb_typeof(proposed_entry)='object'),
  rationale text not null default '',
  uncertainties jsonb not null default '[]'::jsonb check(jsonb_typeof(uncertainties)='array'),
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  decision_by uuid references auth.users(id),
  decision_at timestamptz,
  created_at timestamptz not null default now(),
  check((operation='add' and target_latin is null) or (operation='edit' and target_latin is not null))
);
alter table public.v5_dictionary_proposals enable row level security;
revoke all on table public.v5_dictionary_proposals from public, anon, authenticated;
grant select,insert,update,delete on table public.v5_dictionary_proposals to service_role;
create index if not exists v5_dictionary_proposals_status_created_idx on public.v5_dictionary_proposals(status,created_at desc);

create table if not exists public.v5_dictionary_overrides (
  target_latin text primary key,
  latin text not null,
  cyrillic text not null,
  russian text not null,
  part_of_speech text not null default '',
  example_isv text not null default '',
  example_ru text not null default '',
  approved_by uuid not null references auth.users(id),
  approved_at timestamptz not null default now()
);
alter table public.v5_dictionary_overrides enable row level security;
revoke all on table public.v5_dictionary_overrides from public, anon, authenticated;
grant select on table public.v5_dictionary_overrides to anon, authenticated;
grant select,insert,update,delete on table public.v5_dictionary_overrides to service_role;
drop policy if exists v5_dictionary_overrides_public_read on public.v5_dictionary_overrides;
create policy v5_dictionary_overrides_public_read on public.v5_dictionary_overrides for select to anon,authenticated using(true);

create table if not exists public.v5_dictionary_audit (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.v5_dictionary_proposals(id),
  actor_user_id uuid not null references auth.users(id),
  action text not null check(action in ('approved_add','approved_edit','rejected','rollback')),
  entity_type text check(entity_type in ('dictionary_entry','dictionary_override')),
  entity_key text,
  before_value jsonb,
  after_value jsonb,
  created_at timestamptz not null default now(),
  rolled_back_at timestamptz,
  rolled_back_by uuid references auth.users(id)
);
alter table public.v5_dictionary_audit enable row level security;
revoke all on table public.v5_dictionary_audit from public, anon, authenticated;
grant select,insert,update on table public.v5_dictionary_audit to service_role;
create index if not exists v5_dictionary_audit_created_idx on public.v5_dictionary_audit(created_at desc);

grant select,insert,update,delete on table public.dictionary_entries to service_role;
grant usage,select on sequence public.dictionary_entries_id_seq to service_role;

create or replace function public.v5_review_dictionary_proposal(p_proposal_id uuid,p_admin_id uuid,p_decision text)
returns jsonb language plpgsql security invoker set search_path=''
as $$
declare
  v_proposal public.v5_dictionary_proposals%rowtype;
  v_entry public.dictionary_entries%rowtype;
  v_override public.v5_dictionary_overrides%rowtype;
  v_before jsonb; v_after jsonb; v_audit_id uuid:=gen_random_uuid();
  v_entity_type text; v_entity_key text;
begin
  if not exists(select 1 from public.v5_dictionary_admins a where a.user_id=p_admin_id) then
    raise exception 'admin_only' using errcode='42501';
  end if;
  if p_decision not in ('approve','reject') then raise exception 'invalid_decision' using errcode='22023'; end if;
  select * into v_proposal from public.v5_dictionary_proposals p where p.id=p_proposal_id for update;
  if not found then raise exception 'proposal_not_found' using errcode='P0002'; end if;
  if v_proposal.status<>'pending' then raise exception 'proposal_already_reviewed' using errcode='55000'; end if;

  if p_decision='reject' then
    update public.v5_dictionary_proposals set status='rejected',decision_by=p_admin_id,decision_at=now() where id=p_proposal_id;
    insert into public.v5_dictionary_audit(id,proposal_id,actor_user_id,action)
      values(v_audit_id,p_proposal_id,p_admin_id,'rejected');
    return jsonb_build_object('status','rejected','audit_id',v_audit_id);
  end if;

  if v_proposal.operation='add' then
    insert into public.dictionary_entries(latin,cyrillic,russian,part_of_speech,example_isv,example_ru,source_status)
    values(v_proposal.proposed_entry->>'latin',v_proposal.proposed_entry->>'cyrillic',v_proposal.proposed_entry->>'russian',
      coalesce(v_proposal.proposed_entry->>'part_of_speech',''),coalesce(v_proposal.proposed_entry->>'example_isv',''),
      coalesce(v_proposal.proposed_entry->>'example_ru',''),'reviewed')
    returning * into v_entry;
    v_after:=to_jsonb(v_entry); v_entity_type:='dictionary_entry'; v_entity_key:=v_entry.id::text;
  else
    select * into v_override from public.v5_dictionary_overrides o where o.target_latin=v_proposal.target_latin for update;
    if found then v_before:=to_jsonb(v_override); else v_before:=null; end if;
    insert into public.v5_dictionary_overrides(target_latin,latin,cyrillic,russian,part_of_speech,example_isv,example_ru,approved_by,approved_at)
    values(v_proposal.target_latin,v_proposal.proposed_entry->>'latin',v_proposal.proposed_entry->>'cyrillic',
      v_proposal.proposed_entry->>'russian',coalesce(v_proposal.proposed_entry->>'part_of_speech',''),
      coalesce(v_proposal.proposed_entry->>'example_isv',''),coalesce(v_proposal.proposed_entry->>'example_ru',''),p_admin_id,now())
    on conflict(target_latin) do update set latin=excluded.latin,cyrillic=excluded.cyrillic,russian=excluded.russian,
      part_of_speech=excluded.part_of_speech,example_isv=excluded.example_isv,example_ru=excluded.example_ru,
      approved_by=excluded.approved_by,approved_at=excluded.approved_at
    returning * into v_override;
    v_after:=to_jsonb(v_override); v_entity_type:='dictionary_override'; v_entity_key:=v_proposal.target_latin;
  end if;
  insert into public.v5_dictionary_audit(id,proposal_id,actor_user_id,action,entity_type,entity_key,before_value,after_value)
    values(v_audit_id,p_proposal_id,p_admin_id,case when v_proposal.operation='add' then 'approved_add' else 'approved_edit' end,
      v_entity_type,v_entity_key,v_before,v_after);
  update public.v5_dictionary_proposals set status='approved',decision_by=p_admin_id,decision_at=now() where id=p_proposal_id;
  return jsonb_build_object('status','approved','audit_id',v_audit_id);
end;
$$;

create or replace function public.v5_rollback_dictionary_change(p_audit_id uuid,p_admin_id uuid)
returns jsonb language plpgsql security invoker set search_path=''
as $$
declare
  v_audit public.v5_dictionary_audit%rowtype;
  v_entry public.dictionary_entries%rowtype;
  v_override public.v5_dictionary_overrides%rowtype;
  v_rollback_id uuid:=gen_random_uuid();
begin
  if not exists(select 1 from public.v5_dictionary_admins a where a.user_id=p_admin_id) then
    raise exception 'admin_only' using errcode='42501';
  end if;
  select * into v_audit from public.v5_dictionary_audit a where a.id=p_audit_id for update;
  if not found then raise exception 'audit_not_found' using errcode='P0002'; end if;
  if v_audit.action not in ('approved_add','approved_edit') or v_audit.rolled_back_at is not null then
    raise exception 'change_not_rollbackable' using errcode='55000';
  end if;
  if v_audit.entity_type='dictionary_entry' then
    select * into v_entry from public.dictionary_entries e where e.id=v_audit.entity_key::bigint for update;
    if not found then raise exception 'dictionary_entry_not_found' using errcode='P0002'; end if;
    if to_jsonb(v_entry) is distinct from v_audit.after_value then
      raise exception 'rollback_conflict_rollback_newer_changes_first' using errcode='40001';
    end if;
    delete from public.dictionary_entries where id=v_entry.id;
  elsif v_audit.entity_type='dictionary_override' then
    select * into v_override from public.v5_dictionary_overrides o where o.target_latin=v_audit.entity_key for update;
    if not found then raise exception 'dictionary_override_not_found' using errcode='P0002'; end if;
    if to_jsonb(v_override) is distinct from v_audit.after_value then
      raise exception 'rollback_conflict_rollback_newer_changes_first' using errcode='40001';
    end if;
    if v_audit.before_value is null then
      delete from public.v5_dictionary_overrides where target_latin=v_audit.entity_key;
    else
      insert into public.v5_dictionary_overrides(target_latin,latin,cyrillic,russian,part_of_speech,example_isv,example_ru,approved_by,approved_at)
      values(v_audit.before_value->>'target_latin',v_audit.before_value->>'latin',v_audit.before_value->>'cyrillic',
        v_audit.before_value->>'russian',coalesce(v_audit.before_value->>'part_of_speech',''),
        coalesce(v_audit.before_value->>'example_isv',''),coalesce(v_audit.before_value->>'example_ru',''),
        (v_audit.before_value->>'approved_by')::uuid,coalesce((v_audit.before_value->>'approved_at')::timestamptz,now()))
      on conflict(target_latin) do update set latin=excluded.latin,cyrillic=excluded.cyrillic,russian=excluded.russian,
        part_of_speech=excluded.part_of_speech,example_isv=excluded.example_isv,example_ru=excluded.example_ru,
        approved_by=excluded.approved_by,approved_at=excluded.approved_at;
    end if;
  else
    raise exception 'unknown_entity_type' using errcode='22023';
  end if;
  update public.v5_dictionary_audit set rolled_back_at=now(),rolled_back_by=p_admin_id where id=p_audit_id;
  insert into public.v5_dictionary_audit(id,proposal_id,actor_user_id,action,entity_type,entity_key,before_value,after_value)
    values(v_rollback_id,v_audit.proposal_id,p_admin_id,'rollback',v_audit.entity_type,v_audit.entity_key,v_audit.after_value,v_audit.before_value);
  return jsonb_build_object('status','rolled_back','audit_id',v_rollback_id);
end;
$$;

revoke all on function public.v5_review_dictionary_proposal(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.v5_rollback_dictionary_change(uuid,uuid) from public,anon,authenticated;
grant execute on function public.v5_review_dictionary_proposal(uuid,uuid,text) to service_role;
grant execute on function public.v5_rollback_dictionary_change(uuid,uuid) to service_role;
