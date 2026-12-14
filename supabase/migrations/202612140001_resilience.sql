begin;
-- One row per authenticated actor and budget. No client-controlled quota or clock.
create table public.wg_budgets(
  actor_id uuid references public.profiles on delete cascade,
  bucket text not null, window_start timestamptz not null, hits integer not null check (hits>0),
  primary key (actor_id,bucket)
);
alter table public.wg_budgets enable row level security;
revoke all on public.wg_budgets from public,anon,authenticated;
grant select,insert,update on public.wg_budgets to service_role;

create function public.wg_consume(actor uuid, action_name text) returns boolean
language plpgsql set search_path = '' as $$
declare
  ceiling integer;
  used integer;
  stamp timestamptz := date_trunc('minute',clock_timestamp());
begin
  ceiling := case action_name when 'parse' then 8 when 'submit' then 12 when 'simulate' then 90
    when 'intelligence' then 60 when 'mutation' then 60 else null end;
  if ceiling is null or not exists(select 1 from public.profiles where id=actor) then
    raise exception 'forbidden' using errcode='42501';
  end if;
  insert into public.wg_budgets as b values(actor,action_name,stamp,1)
  on conflict(actor_id,bucket) do update set
    hits=case when b.window_start<stamp then 1 else b.hits+1 end,
    window_start=greatest(stamp,b.window_start)
  where b.window_start<stamp or b.hits<ceiling returning hits into used;
  return used is not null;
end $$;
revoke all on function public.wg_consume(uuid,text) from public,anon,authenticated;
grant execute on function public.wg_consume(uuid,text) to service_role;

create table public.assessment_history (
  incident_id uuid references public.incidents on delete cascade,
  revision bigint not null, assessment jsonb not null, recorded_at timestamptz not null default now(),
  primary key(incident_id,revision)
);
alter table public.assessment_history enable row level security;
revoke all on public.assessment_history from public,anon,authenticated;
grant select on public.assessment_history to authenticated;
grant insert,select on public.assessment_history to service_role;
create policy assessment_review on public.assessment_history for select to authenticated using ((select public.wg_coordinator()));
create function public.wg_snapshot() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' or old.assessment is distinct from new.assessment then
    insert into public.assessment_history(incident_id,revision,assessment) values(new.id,new.revision,new.assessment);
  end if;
  return new;
end $$;
revoke all on function public.wg_snapshot() from public,anon,authenticated;
create trigger wg_snapshot after insert or update of assessment on public.incidents for each row execute function public.wg_snapshot();
insert into public.assessment_history(incident_id,revision,assessment) select id,revision,assessment from public.incidents;

-- Both outcomes share the existing unique edge key. Lock both incidents in a stable order.
alter table public.incident_links add column decision text not null default 'confirmed' check(decision in ('confirmed','rejected'));
create function public.wg_reject_link(actor uuid, source uuid, target uuid, relation text, evidence text[], source_revision bigint, target_revision bigint)
returns public.incident_links language plpgsql set search_path='' as $$
declare a public.incidents; b public.incidents; result public.incident_links;
begin
  if not exists(select 1 from public.profiles where id=actor and role='coordinator') then raise exception 'forbidden' using errcode='42501'; end if;
  perform id from public.incidents where id in (source,target) order by id for update;
  select * into a from public.incidents where id=source;
  select * into b from public.incidents where id=target;
  if a.id is null or b.id is null then raise exception 'missing' using errcode='WG404'; end if;
  select * into result from public.incident_links where source_id=source and target_id=target and kind=relation;
  if found then
    if result.decision='rejected' then return result; end if;
    raise exception 'already decided' using errcode='WG409';
  end if;
  if a.revision is distinct from source_revision or b.revision is distinct from target_revision or
     a.status in ('resolved','cancelled') or b.status in ('resolved','cancelled') then raise exception 'changed' using errcode='WG409'; end if;
  insert into public.incident_links(source_id,target_id,kind,confirmed_by,reasons,decision)
    values(source,target,relation,actor,evidence,'rejected') returning * into result;
  insert into public.incident_events(incident_id,actor_id,kind,status)
    values(a.id,actor,relation||'_rejected',a.status),(b.id,actor,relation||'_rejected',b.status);
  return result;
end $$;
revoke all on function public.wg_reject_link(uuid,uuid,uuid,text,text[],bigint,bigint) from public,anon,authenticated;
grant execute on function public.wg_reject_link(uuid,uuid,uuid,text,text[],bigint,bigint) to service_role;
create or replace function public.wg_confirm_link(actor uuid, source uuid, target uuid, relation text, evidence text[], source_revision bigint, target_revision bigint)
returns public.incident_links language plpgsql set search_path = public,pg_temp as $$
declare a incidents; b incidents; result incident_links;
begin
  if not exists(select 1 from profiles where id=actor and role='coordinator') then raise exception 'forbidden' using errcode='42501'; end if;
  perform id from incidents where id in (source,target) order by id for update;
  select * into a from incidents where id=source; select * into b from incidents where id=target;
  if a.id is null or b.id is null then raise exception 'missing' using errcode='WG404'; end if;
  select * into result from incident_links where source_id=source and target_id=target and kind=relation;
  if found then
    if result.decision='confirmed' then return result; end if;
    raise exception 'already decided' using errcode='WG409';
  end if;
  if a.revision is distinct from source_revision or b.revision is distinct from target_revision or a.status in ('resolved','cancelled') or b.status in ('resolved','cancelled')
    then raise exception 'changed' using errcode='WG409'; end if;
  insert into incident_links(source_id,target_id,kind,confirmed_by,reasons) values(source,target,relation,actor,evidence) returning * into result;
  insert into incident_events(incident_id,actor_id,kind,status) values(a.id,actor,relation||'_confirmed',a.status),(b.id,actor,relation||'_confirmed',b.status);
  return result;
end $$;
commit;
