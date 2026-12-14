begin;
create type public.wg_role as enum ('citizen','coordinator','responder');
create type public.wg_status as enum ('submitted','under_review','assigned','accepted','in_progress','resolved','cancelled');
create type public.wg_category as enum ('vehicle_stranded','heating_outage','power_outage','blocked_road','cold_exposure','other');

create table public.profiles (
  id uuid primary key references auth.users(id), role public.wg_role not null default 'citizen'
);
create function public.wg_profile_created() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles(id) values (new.id); return new; end $$;
revoke all on function public.wg_profile_created() from public, anon, authenticated;
create trigger wg_profile_created after insert on auth.users for each row execute function public.wg_profile_created();
insert into public.profiles(id) select id from auth.users on conflict do nothing;

create table public.incidents (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles,
  responder_id uuid references public.profiles, category public.wg_category not null,
  description text not null check (length(trim(description)) between 1 and 4000),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  check ((latitude is null) = (longitude is null)),
  status public.wg_status not null default 'submitted', facts jsonb not null, assessment jsonb not null,
  weather jsonb not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  revision bigint not null default 1
);
create table public.reports (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles,
  client_request_id uuid not null, incident_id uuid not null references public.incidents, submission jsonb not null,
  created_at timestamptz not null default now(), unique(owner_id,client_request_id)
);
create table public.resources (
  id uuid primary key default gen_random_uuid(), responder_id uuid unique not null references public.profiles,
  name text not null, type text not null check (type in ('professional','volunteer')),
  available boolean not null default true, capabilities text[] not null,
  latitude double precision check (latitude between -90 and 90), longitude double precision check (longitude between -180 and 180),
  check ((latitude is null) = (longitude is null))
);
create table public.assignments (
  id uuid primary key default gen_random_uuid(), incident_id uuid not null references public.incidents,
  resource_id uuid not null references public.resources, assigned_by uuid not null references public.profiles,
  created_at timestamptz not null default now(), ended_at timestamptz
);
create unique index wg_active_incident on public.assignments(incident_id) where ended_at is null;
create unique index wg_active_resource on public.assignments(resource_id) where ended_at is null;
create table public.weather_snapshots (
  id uuid primary key default gen_random_uuid(), incident_id uuid not null references public.incidents,
  weather jsonb not null, created_at timestamptz not null default now()
);
create table public.incident_events (
  id uuid primary key default gen_random_uuid(), incident_id uuid not null references public.incidents,
  actor_id uuid not null references public.profiles, kind text not null, status public.wg_status not null,
  created_at timestamptz not null default clock_timestamp()
);
create index wg_owner on public.incidents(owner_id, created_at desc);
create index wg_responder on public.incidents(responder_id, updated_at desc);
create index wg_queue on public.incidents(created_at desc,id);
create index wg_events on public.incident_events(incident_id,created_at);
create index wg_weather on public.weather_snapshots(incident_id,created_at desc);
create index wg_reports_incident on public.reports(incident_id);
create index wg_assignment_history on public.assignments(incident_id);

create function public.wg_coordinator() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id=(select auth.uid()) and role='coordinator')
$$;
revoke all on function public.wg_coordinator() from public,anon;
grant execute on function public.wg_coordinator() to authenticated;

alter table public.profiles enable row level security;
alter table public.incidents enable row level security;
alter table public.reports enable row level security;
alter table public.resources enable row level security;
alter table public.assignments enable row level security;
alter table public.weather_snapshots enable row level security;
alter table public.incident_events enable row level security;
revoke all on public.profiles,public.incidents,public.reports,public.resources,public.assignments,public.weather_snapshots,public.incident_events from public,anon,authenticated;
grant select on public.profiles,public.incidents,public.reports,public.resources,public.assignments,public.weather_snapshots,public.incident_events to authenticated;
grant select,insert,update on public.profiles,public.incidents,public.reports,public.resources,public.assignments,public.weather_snapshots,public.incident_events to service_role;
create policy self_profile on public.profiles for select to authenticated using(id=(select auth.uid()) or (select public.wg_coordinator()));
create policy scoped_incident on public.incidents for select to authenticated using(owner_id=(select auth.uid()) or (responder_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='responder')) or (select public.wg_coordinator()));
create policy scoped_report on public.reports for select to authenticated using(owner_id=(select auth.uid()) or (select public.wg_coordinator()));
create policy coordinator_resources on public.resources for select to authenticated using((select public.wg_coordinator()));
create policy scoped_assignment on public.assignments for select to authenticated using(exists(select 1 from public.incidents i where i.id=incident_id));
create policy scoped_weather on public.weather_snapshots for select to authenticated using(exists(select 1 from public.incidents i where i.id=incident_id));
create policy scoped_events on public.incident_events for select to authenticated using(exists(select 1 from public.incidents i where i.id=incident_id));

-- The verified server actor is supplied by the Next.js handler. Only service_role can execute commands.
create function public.wg_submit(actor uuid, submission jsonb, confirmed jsonb, forecast jsonb, recommendation jsonb)
returns public.incidents language plpgsql set search_path = public, pg_temp as $$
declare i incidents; prior reports; request_id uuid := (submission->>'clientRequestId')::uuid;
begin
  if not exists(select 1 from profiles where id=actor and role='citizen') then raise exception 'forbidden' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text || request_id::text,0));
  select * into prior from reports where owner_id=actor and client_request_id=request_id;
  if found then
    if prior.submission <> submission then raise exception 'request_id_conflict' using errcode='WG409'; end if;
    select * into strict i from incidents where id=prior.incident_id;
    return i;
  end if;
  insert into incidents(owner_id,category,description,latitude,longitude,facts,assessment,weather)
    values(actor,(submission->>'category')::wg_category,submission->>'description',(submission->>'latitude')::float8,(submission->>'longitude')::float8,confirmed,recommendation,forecast) returning * into i;
  insert into reports(owner_id,client_request_id,incident_id,submission) values(actor,request_id,i.id,submission);
  insert into weather_snapshots(incident_id,weather) values(i.id,forecast);
  insert into incident_events(incident_id,actor_id,kind,status) values(i.id,actor,'reported',i.status);
  return i;
end $$;

create function public.wg_eligible(r public.resources, i public.incidents) returns boolean language sql immutable as $$
 select i.category::text=any(r.capabilities) and (r.type='professional' or
   (i.category='heating_outage' and i.facts->'urgentWarning'='false'::jsonb and i.facts->'injured'='false'::jsonb
    and i.facts->'coldExposure'='false'::jsonb and i.assessment->>'priority' in ('low','moderate')))
$$;

create function public.wg_assess(actor uuid, target uuid, expected_revision bigint, confirmed jsonb, forecast jsonb, recommendation jsonb)
returns public.incidents language plpgsql set search_path = public, pg_temp as $$
declare i incidents; r resources;
begin
  if not exists(select 1 from profiles where id=actor and role='coordinator') then raise exception 'forbidden' using errcode='42501'; end if;
  select * into i from incidents where id=target for update;
  if not found then raise exception 'missing' using errcode='WG404'; end if;
  if i.revision<>expected_revision or i.status in ('resolved','cancelled') then raise exception 'assessment_conflict' using errcode='WG409'; end if;
  i.facts:=confirmed; i.assessment:=recommendation;
  if i.status in ('assigned','accepted','in_progress') then
    select rr.* into strict r from resources rr join assignments a on rr.id=a.resource_id where a.incident_id=target and a.ended_at is null for update of rr;
    if public.wg_eligible(r,i) is not true then
      update assignments set ended_at=now() where incident_id=target and ended_at is null;
      update resources set available=true where id=r.id;
      i.status:='under_review'; i.responder_id:=null;
      insert into incident_events(incident_id,actor_id,kind,status) values(target,actor,'assignment_withdrawn',i.status);
    end if;
  end if;
  update incidents set facts=confirmed, weather=forecast, assessment=recommendation,status=i.status,responder_id=i.responder_id,
    revision=revision+1,updated_at=now() where id=target returning * into i;
  insert into weather_snapshots(incident_id,weather) values(target,forecast);
  insert into incident_events(incident_id,actor_id,kind,status) values(target,actor,'assessed',i.status);
  return i;
end $$;

create function public.wg_assign(actor uuid,target uuid,resource uuid)
returns public.incidents language plpgsql set search_path = public, pg_temp as $$
declare i incidents; r resources;
begin
  if not exists(select 1 from profiles where id=actor and role='coordinator') then raise exception 'forbidden' using errcode='42501'; end if;
  select * into i from incidents where id=target for update;
  if not found then raise exception 'missing' using errcode='WG404'; end if;
  select * into r from resources where id=resource for update;
  if not found then raise exception 'missing' using errcode='WG404'; end if;
  if i.status='assigned' and exists(select 1 from assignments where incident_id=target and resource_id=resource and ended_at is null) then return i; end if;
  if i.status<>'under_review' or not r.available or wg_eligible(r,i) is not true
    or not exists(select 1 from profiles where id=r.responder_id and role='responder') then raise exception 'assignment_conflict' using errcode='WG409'; end if;
  insert into assignments(incident_id,resource_id,assigned_by) values(target,resource,actor);
  update resources set available=false where id=resource;
  update incidents set status='assigned',responder_id=r.responder_id,revision=revision+1,updated_at=now() where id=target returning * into i;
  insert into incident_events(incident_id,actor_id,kind,status) values(target,actor,'assigned',i.status);
  return i;
end $$;

create function public.wg_status_change(actor uuid,target uuid,desired public.wg_status)
returns public.incidents language plpgsql set search_path = public, pg_temp as $$
declare i incidents; actor_role wg_role; released uuid;
begin
  select role into actor_role from profiles where id=actor;
  select * into i from incidents where id=target and (actor_role='coordinator' or responder_id=actor) for update;
  if not found then raise exception 'missing' using errcode='WG404'; end if;
  if not ((actor_role='coordinator' and desired in ('under_review','cancelled','resolved')) or
    (actor_role='responder' and actor=i.responder_id and desired in ('accepted','in_progress','resolved'))) then raise exception 'forbidden' using errcode='42501'; end if;
  if i.status=desired then return i; end if;
  if not ((desired='under_review' and i.status='submitted') or (desired='cancelled' and i.status not in ('cancelled','resolved')) or
    (desired='accepted' and i.status='assigned') or (desired='in_progress' and i.status='accepted') or (desired='resolved' and i.status='in_progress'))
    then raise exception 'transition_conflict' using errcode='WG409'; end if;
  if desired in ('resolved','cancelled') then
    update assignments set ended_at=now() where incident_id=target and ended_at is null returning resource_id into released;
    update resources set available=true where id=released;
  end if;
  update incidents set status=desired,revision=revision+1,updated_at=now() where id=target returning * into i;
  insert into incident_events(incident_id,actor_id,kind,status) values(target,actor,'status_changed',desired);
  return i;
end $$;

revoke all on function public.wg_submit(uuid,jsonb,jsonb,jsonb,jsonb), public.wg_assess(uuid,uuid,bigint,jsonb,jsonb,jsonb),
 public.wg_assign(uuid,uuid,uuid),public.wg_status_change(uuid,uuid,public.wg_status),public.wg_eligible(public.resources,public.incidents) from public,anon,authenticated;
grant execute on function public.wg_submit(uuid,jsonb,jsonb,jsonb,jsonb),public.wg_assess(uuid,uuid,bigint,jsonb,jsonb,jsonb),
 public.wg_assign(uuid,uuid,uuid),public.wg_status_change(uuid,uuid,public.wg_status),public.wg_eligible(public.resources,public.incidents) to service_role;
alter publication supabase_realtime add table public.incidents;
commit;
