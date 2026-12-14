begin;
alter table public.incidents add column assigned_resource_id uuid references public.resources(id);
update public.incidents i set assigned_resource_id=r.id from public.resources r where r.responder_id=i.responder_id;
create function public.wg_resource_binding() returns trigger language plpgsql set search_path = public,pg_temp as $$
begin
  select id into new.assigned_resource_id from resources where responder_id=new.responder_id;
  return new;
end $$;
revoke all on function public.wg_resource_binding() from public,anon,authenticated;
create trigger wg_resource_binding before update of responder_id on public.incidents for each row execute function public.wg_resource_binding();
create function public.wg_my_resource() returns uuid language sql stable security definer set search_path = '' as $$
  select r.id from public.resources r join public.profiles p on p.id=r.responder_id where p.id=(select auth.uid()) and p.role='responder'
$$;
revoke all on function public.wg_my_resource() from public,anon;
grant execute on function public.wg_my_resource() to authenticated;

create or replace function public.wg_eligible(r public.resources, i public.incidents) returns boolean language sql immutable as $$
 select (i.category::text=any(r.capabilities) or r.capabilities && (case i.category
   when 'vehicle_stranded' then array['tow','4x4'] when 'heating_outage' then array['heating','shelter']
   when 'power_outage' then array['electrical'] when 'blocked_road' then array['snow_clearing']
   when 'cold_exposure' then array['medical','shelter'] else array['general_support'] end))
  and (r.type='professional' or (i.category='heating_outage' and 'shelter'=any(r.capabilities)
    and i.facts->'urgentWarning'='false'::jsonb and i.facts->'injured'='false'::jsonb
    and i.facts->'coldExposure'='false'::jsonb and i.assessment->>'priority' in ('low','moderate')))
$$;

create table public.incident_links (
  id uuid primary key default gen_random_uuid(), source_id uuid not null references public.incidents,
  target_id uuid not null references public.incidents, kind text not null check (kind in ('duplicate','cascade')),
  confirmed_by uuid not null references public.profiles, reasons text[] not null, created_at timestamptz not null default now(),
  check(source_id<>target_id), unique(source_id,target_id,kind)
);
alter table public.incident_links enable row level security;
revoke all on public.incident_links from public,anon,authenticated;
grant select on public.incident_links to authenticated;
grant select,insert on public.incident_links to service_role;
create policy review_links on public.incident_links for select to authenticated using((select public.wg_coordinator()));
create function public.wg_confirm_link(actor uuid, source uuid, target uuid, relation text, evidence text[], source_revision bigint, target_revision bigint)
returns public.incident_links language plpgsql set search_path = public,pg_temp as $$
declare a incidents; b incidents; result incident_links;
begin
  if not exists(select 1 from profiles where id=actor and role='coordinator') then raise exception 'forbidden' using errcode='42501'; end if;
  perform id from incidents where id in (source,target) order by id for update;
  select * into a from incidents where id=source; select * into b from incidents where id=target;
  if a.id is null or b.id is null then raise exception 'missing' using errcode='WG404'; end if;
  select * into result from incident_links where source_id=source and target_id=target and kind=relation;
  if found then return result; end if;
  if a.revision<>source_revision or b.revision<>target_revision or a.status in ('resolved','cancelled') or b.status in ('resolved','cancelled')
    then raise exception 'changed' using errcode='WG409'; end if;
  insert into incident_links(source_id,target_id,kind,confirmed_by,reasons) values(source,target,relation,actor,evidence) returning * into result;
  insert into incident_events(incident_id,actor_id,kind,status) values(a.id,actor,relation||'_confirmed',a.status),(b.id,actor,relation||'_confirmed',b.status);
  return result;
end $$;
revoke all on function public.wg_confirm_link(uuid,uuid,uuid,text,text[],bigint,bigint) from public,anon,authenticated;
grant execute on function public.wg_confirm_link(uuid,uuid,uuid,text,text[],bigint,bigint) to service_role;
commit;
