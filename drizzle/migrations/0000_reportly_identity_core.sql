
create type public.app_role as enum ('super_admin','admin','member');
create type public.personal_status as enum ('available','working','away','on_leave');
create type public.verification_status as enum ('pending','verified','rejected','needs_correction');
create type public.request_status as enum ('pending','approved','rejected');
create type public.relation_type as enum ('sponsor','team_leader');

create table public.organisation_settings (
  id int primary key default 1 check (id = 1),
  name text not null default 'Reportly',
  timezone text not null default 'Europe/London',
  reporting_currency text not null default 'GBP',
  exchange_rates jsonb not null default '{}'::jsonb,
  working_days int[] not null default '{1,2,3,4,5}',
  deadline_time time not null default '18:00',
  email_notifications boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.organisation_settings (id) values (1);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  legal_name text not null,
  nickname text not null,
  email text not null,
  avatar_url text,
  phone text,
  personal_status public.personal_status not null default 'available',
  status_message text,
  account_status text not null default 'active' check (account_status in ('active','suspended','inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_email_idx on public.profiles (lower(email));

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
create index user_roles_user_idx on public.user_roles (user_id);

create table public.role_permissions (
  role public.app_role not null,
  permission text not null,
  primary key (role, permission)
);
insert into public.role_permissions values
 ('member','submit_reports'),('member','manage_own_orders'),('member','manage_own_finances'),('member','view_own_analytics'),
 ('admin','submit_reports'),('admin','view_team'),('admin','review_team_finances'),('admin','send_feedback'),('admin','request_team_members'),
 ('super_admin','view_all'),('super_admin','approve_team_leaders'),('super_admin','approve_memberships'),('super_admin','approve_access'),('super_admin','configure_schedules'),('super_admin','manage_settings');

create table public.team_memberships (
  id uuid primary key default gen_random_uuid(),
  leader_id uuid not null references public.profiles(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  active boolean not null default true,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  approved_by uuid,
  ended_by uuid,
  request_id uuid,
  check (leader_id <> member_id)
);
create unique index team_memberships_one_active on public.team_memberships (member_id) where active;
create index team_memberships_leader_idx on public.team_memberships (leader_id) where active;

create table public.reporting_access_permissions (
  id uuid primary key default gen_random_uuid(),
  grantee_id uuid not null references public.profiles(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  scopes text[] not null check (array_length(scopes,1) > 0),
  relationship_id uuid,
  note text,
  active boolean not null default true,
  approved_by uuid,
  approved_at timestamptz not null default now(),
  revoked_by uuid,
  revoked_at timestamptz,
  check (grantee_id <> member_id)
);
create index rap_grantee_idx on public.reporting_access_permissions (grantee_id, member_id) where active;
create index rap_member_idx on public.reporting_access_permissions (member_id);

-- access helpers
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
create or replace function public.is_super_admin(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(_uid, 'super_admin')
$$;
create or replace function public.leads(_leader uuid, _member uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_memberships where leader_id = _leader and member_id = _member and active)
$$;
create or replace function public.has_access(_viewer uuid, _member uuid, _scope text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.reporting_access_permissions
    where grantee_id = _viewer and member_id = _member and active and (_scope = any(scopes) or 'full' = any(scopes)))
$$;
create or replace function public.can_view(_viewer uuid, _member uuid, _scope text)
returns boolean language sql stable security definer set search_path = public as $$
  select _viewer is not null and (_viewer = _member or public.is_super_admin(_viewer) or public.leads(_viewer, _member) or public.has_access(_viewer, _member, _scope))
$$;
create or replace function public.can_manage(_viewer uuid, _member uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select _viewer is not null and (public.is_super_admin(_viewer) or (_viewer <> _member and public.leads(_viewer, _member)))
$$;

-- Tables continue
create table public.member_relationships (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  relation public.relation_type not null,
  entered_name text not null,
  matched_user_id uuid references public.profiles(id) on delete set null,
  status public.verification_status not null default 'pending',
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  unique (member_id, relation)
);
create index member_relationships_matched_idx on public.member_relationships (matched_user_id);
create index member_relationships_status_idx on public.member_relationships (status);

create table public.relationship_verifications (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.member_relationships(id) on delete cascade,
  member_id uuid not null,
  previous_status public.verification_status,
  new_status public.verification_status not null,
  previous_match uuid,
  new_match uuid,
  note text,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index relationship_verifications_rel_idx on public.relationship_verifications (relationship_id);

create table public.team_leader_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  experience text,
  message text,
  status public.request_status not null default 'pending',
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);
create unique index tla_one_pending on public.team_leader_applications (user_id) where status = 'pending';
create index tla_status_idx on public.team_leader_applications (status);

create table public.team_membership_requests (
  id uuid primary key default gen_random_uuid(),
  leader_id uuid not null references public.profiles(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  leader_name text,
  member_name text,
  member_email text,
  note text,
  status public.request_status not null default 'pending',
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text,
  requested_at timestamptz not null default now(),
  check (leader_id <> member_id)
);
create unique index tmr_one_pending on public.team_membership_requests (leader_id, member_id) where status = 'pending';
create index tmr_member_idx on public.team_membership_requests (member_id);
create index tmr_status_idx on public.team_membership_requests (status);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  event_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, event_key)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  table_name text not null,
  record_id text,
  affected_user_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index activity_logs_affected_idx on public.activity_logs (affected_user_id, created_at desc);
create index activity_logs_created_idx on public.activity_logs (created_at desc);

-- notification helpers (internal)
create or replace function public.notify_user(_uid uuid, _type text, _title text, _body text, _link text, _key text)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, link, event_key)
  values (_uid, _type, _title, _body, _link, _key) on conflict (user_id, event_key) do nothing
$$;
create or replace function public.notify_super_admins(_type text, _title text, _body text, _link text, _key text, _except uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, link, event_key)
  select user_id, _type, _title, _body, _link, _key from public.user_roles
  where role = 'super_admin' and user_id is distinct from _except
  on conflict (user_id, event_key) do nothing
$$;
create or replace function public.notify_supervisors(_member uuid, _type text, _title text, _body text, _link text, _key text)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, link, event_key)
  select r.uid, _type, _title, _body, _link, _key from (
    select user_id as uid from public.user_roles where role = 'super_admin'
    union select leader_id from public.team_memberships where member_id = _member and active
  ) r where r.uid <> _member
  on conflict (user_id, event_key) do nothing
$$;
revoke execute on function public.notify_user(uuid,text,text,text,text,text) from public, anon, authenticated;
revoke execute on function public.notify_super_admins(text,text,text,text,text,uuid) from public, anon, authenticated;
revoke execute on function public.notify_supervisors(uuid,text,text,text,text,text) from public, anon, authenticated;

-- activity log trigger
create or replace function public.log_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare rec jsonb; old_j jsonb; affected uuid;
begin
  if tg_op = 'DELETE' then rec := to_jsonb(old); else rec := to_jsonb(new); end if;
  if tg_op = 'UPDATE' then old_j := to_jsonb(old); end if;
  affected := coalesce(nullif(rec->>'user_id','')::uuid, nullif(rec->>'member_id','')::uuid,
    case when tg_table_name = 'profiles' then (rec->>'id')::uuid end);
  insert into public.activity_logs (actor_id, action, table_name, record_id, affected_user_id, old_data, new_data)
  values (auth.uid(), lower(tg_op), tg_table_name, rec->>'id', affected, old_j, case when tg_op = 'DELETE' then null else rec end);
  return null;
end $$;

create or replace function public.prevent_delete()
returns trigger language plpgsql as $$
begin
  raise exception 'Records in % are permanent and cannot be deleted', tg_table_name;
end $$;

-- signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  sp uuid; tl uuid; is_first boolean;
begin
  insert into public.profiles (id, legal_name, nickname, email)
  values (new.id, coalesce(nullif(trim(m->>'legal_name'),''), split_part(new.email,'@',1)),
          coalesce(nullif(trim(m->>'nickname'),''), split_part(new.email,'@',1)), new.email);
  select not exists (select 1 from public.user_roles where role = 'super_admin') into is_first;
  insert into public.user_roles (user_id, role) values (new.id, case when is_first then 'super_admin'::public.app_role else 'member'::public.app_role end);
  if (m->>'sponsor_user_id') ~* '^[0-9a-f-]{36}$' then select id into sp from public.profiles where id = (m->>'sponsor_user_id')::uuid and id <> new.id; end if;
  if (m->>'team_leader_user_id') ~* '^[0-9a-f-]{36}$' then select id into tl from public.profiles where id = (m->>'team_leader_user_id')::uuid and id <> new.id; end if;
  if nullif(trim(m->>'sponsor_name'),'') is not null then
    insert into public.member_relationships (member_id, relation, entered_name, matched_user_id) values (new.id, 'sponsor', trim(m->>'sponsor_name'), sp);
  end if;
  if nullif(trim(m->>'team_leader_name'),'') is not null then
    insert into public.member_relationships (member_id, relation, entered_name, matched_user_id) values (new.id, 'team_leader', trim(m->>'team_leader_name'), tl);
  end if;
  if not is_first then
    perform public.notify_super_admins('relationship_verification', 'New member to verify',
      coalesce(m->>'legal_name', new.email) || ' registered and named a Sponsor and Team Leader.', '/approvals?tab=relationships', 'relationship:' || new.id);
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- profile guard
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_super_admin(auth.uid()) then
    if new.legal_name is distinct from old.legal_name or new.email is distinct from old.email
       or new.account_status is distinct from old.account_status or new.id <> old.id then
      raise exception 'Only the Super Admin can change legal name, email or account status';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_guard before update on public.profiles for each row execute function public.guard_profile_update();
create trigger profiles_log after insert or update on public.profiles for each row execute function public.log_activity();
create trigger user_roles_log after insert or update or delete on public.user_roles for each row execute function public.log_activity();
create trigger team_memberships_log after insert or update on public.team_memberships for each row execute function public.log_activity();
create trigger rap_log after insert or update on public.reporting_access_permissions for each row execute function public.log_activity();
create trigger relationships_log after insert or update on public.member_relationships for each row execute function public.log_activity();
create trigger org_settings_log after update on public.organisation_settings for each row execute function public.log_activity();
create trigger activity_no_delete before delete on public.activity_logs for each row execute function public.prevent_delete();
create trigger relver_no_delete before delete on public.relationship_verifications for each row execute function public.prevent_delete();

-- relationship guard + verification log
create or replace function public.guard_relationship_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.member_id <> old.member_id or new.relation <> old.relation then raise exception 'Relationship owner cannot change'; end if;
  if auth.uid() is not null and not public.is_super_admin(auth.uid()) then
    if auth.uid() <> old.member_id then raise exception 'Not allowed'; end if;
    if old.status not in ('needs_correction','rejected','pending') then raise exception 'This relationship is already verified'; end if;
    new.status := 'pending'; new.reviewed_by := old.reviewed_by; new.reviewed_at := old.reviewed_at; new.review_note := old.review_note;
  else
    if new.status is distinct from old.status or new.matched_user_id is distinct from old.matched_user_id then
      new.reviewed_by := auth.uid(); new.reviewed_at := now();
    end if;
  end if;
  if new.matched_user_id = new.member_id then raise exception 'A member cannot be their own Sponsor or Team Leader'; end if;
  insert into public.relationship_verifications (relationship_id, member_id, previous_status, new_status, previous_match, new_match, note, actor_id)
  values (new.id, new.member_id, old.status, new.status, old.matched_user_id, new.matched_user_id, new.review_note, auth.uid());
  if new.status is distinct from old.status then
    perform public.notify_user(new.member_id, 'relationship_verification', 'Relationship ' || replace(new.status::text,'_',' '),
      'Your ' || replace(new.relation::text,'_',' ') || ' (' || new.entered_name || ') is now ' || replace(new.status::text,'_',' ') || '.',
      '/profile', 'relver:' || new.id || ':' || extract(epoch from now())::bigint);
  end if;
  return new;
end $$;
create trigger member_relationships_guard before update on public.member_relationships for each row execute function public.guard_relationship_update();

-- TL application / membership request triggers
create or replace function public.before_tla_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.has_role(new.user_id, 'admin') or public.has_role(new.user_id, 'super_admin') then raise exception 'You already have Team Leader access'; end if;
  new.status := 'pending'; new.reviewed_by := null; new.reviewed_at := null; new.review_note := null;
  return new;
end $$;
create trigger tla_before_insert before insert on public.team_leader_applications for each row execute function public.before_tla_insert();
create or replace function public.after_tla_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare n text;
begin
  select legal_name into n from public.profiles where id = new.user_id;
  perform public.notify_super_admins('team_leader_application', 'Team Leader application', n || ' applied to become a Team Leader.', '/approvals?tab=leaders', 'tla:' || new.id);
  return null;
end $$;
create trigger tla_after_insert after insert on public.team_leader_applications for each row execute function public.after_tla_insert();
create trigger tla_log after insert or update on public.team_leader_applications for each row execute function public.log_activity();

create or replace function public.before_tmr_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(new.leader_id, 'admin') then raise exception 'Only approved Team Leaders can request team members'; end if;
  if public.is_super_admin(new.member_id) then raise exception 'The Super Admin cannot be placed in a team'; end if;
  if public.leads(new.leader_id, new.member_id) then raise exception 'This person is already in your team'; end if;
  if exists (select 1 from public.team_memberships where member_id = new.leader_id and leader_id = new.member_id and active) then
    raise exception 'You cannot add your own Team Leader to your team';
  end if;
  new.status := 'pending'; new.reviewed_by := null; new.reviewed_at := null;
  select legal_name into new.leader_name from public.profiles where id = new.leader_id;
  select legal_name, email into new.member_name, new.member_email from public.profiles where id = new.member_id;
  return new;
end $$;
create trigger tmr_before_insert before insert on public.team_membership_requests for each row execute function public.before_tmr_insert();
create or replace function public.after_tmr_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_super_admins('membership_request', 'Team membership request',
    new.leader_name || ' wants to add ' || new.member_name || ' to their team.', '/approvals?tab=memberships', 'tmr:' || new.id);
  return null;
end $$;
create trigger tmr_after_insert after insert on public.team_membership_requests for each row execute function public.after_tmr_insert();
create trigger tmr_log after insert or update on public.team_membership_requests for each row execute function public.log_activity();

-- RPCs
create or replace function public.review_team_leader_application(_id uuid, _approve boolean, _note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare a public.team_leader_applications;
begin
  if not public.is_super_admin(auth.uid()) then raise exception 'Only the Super Admin can review applications'; end if;
  select * into a from public.team_leader_applications where id = _id for update;
  if a.id is null or a.status <> 'pending' then raise exception 'Application is not pending'; end if;
  if a.user_id = auth.uid() then raise exception 'You cannot approve your own application'; end if;
  update public.team_leader_applications set status = case when _approve then 'approved'::public.request_status else 'rejected'::public.request_status end,
    reviewed_by = auth.uid(), reviewed_at = now(), review_note = _note where id = _id;
  if _approve then
    insert into public.user_roles (user_id, role) values (a.user_id, 'admin') on conflict do nothing;
  end if;
  perform public.notify_user(a.user_id, 'team_leader_application', case when _approve then 'You are now a Team Leader' else 'Team Leader application declined' end,
    coalesce(_note, case when _approve then 'Your Team Leader dashboard is now active.' else 'You remain a Member.' end), '/become-leader', 'tla_review:' || _id);
end $$;

create or replace function public.review_membership_request(_id uuid, _approve boolean, _note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.team_membership_requests;
begin
  if not public.is_super_admin(auth.uid()) then raise exception 'Only the Super Admin can approve team placements'; end if;
  select * into r from public.team_membership_requests where id = _id for update;
  if r.id is null or r.status <> 'pending' then raise exception 'Request is not pending'; end if;
  if r.leader_id = auth.uid() then raise exception 'You cannot approve your own request'; end if;
  if _approve then
    if exists (select 1 from public.team_memberships where member_id = r.member_id and active) then
      raise exception 'This member already has an active team. End that membership first.';
    end if;
    insert into public.team_memberships (leader_id, member_id, approved_by, request_id) values (r.leader_id, r.member_id, auth.uid(), r.id);
  end if;
  update public.team_membership_requests set status = case when _approve then 'approved'::public.request_status else 'rejected'::public.request_status end,
    reviewed_by = auth.uid(), reviewed_at = now(), review_note = _note where id = _id;
  perform public.notify_user(r.leader_id, 'membership_request', case when _approve then 'Team member approved' else 'Team member request declined' end,
    r.member_name || case when _approve then ' has joined your team.' else ' was not added to your team.' end, '/team', 'tmr_review:' || _id);
  if _approve then
    perform public.notify_user(r.member_id, 'membership_request', 'You joined a team', 'You are now in ' || r.leader_name || '''s team.', '/dashboard', 'tmr_member:' || _id);
  end if;
end $$;

create or replace function public.end_team_membership(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin(auth.uid()) then raise exception 'Only the Super Admin can end team memberships'; end if;
  update public.team_memberships set active = false, ended_at = now(), ended_by = auth.uid() where id = _id and active;
end $$;

create or replace function public.grant_reporting_access(_grantee uuid, _member uuid, _scopes text[], _relationship uuid default null, _note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare nid uuid; mn text;
begin
  if not public.is_super_admin(auth.uid()) then raise exception 'Only the Super Admin can approve reporting access'; end if;
  insert into public.reporting_access_permissions (grantee_id, member_id, scopes, relationship_id, note, approved_by)
  values (_grantee, _member, _scopes, _relationship, _note, auth.uid()) returning id into nid;
  select legal_name into mn from public.profiles where id = _member;
  perform public.notify_user(_grantee, 'access_approved', 'Reporting access approved', 'You can now view ' || mn || '''s records (' || array_to_string(_scopes, ', ') || ').', '/users/' || _member, 'access:' || nid);
  return nid;
end $$;

create or replace function public.revoke_reporting_access(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin(auth.uid()) then raise exception 'Only the Super Admin can revoke access'; end if;
  update public.reporting_access_permissions set active = false, revoked_by = auth.uid(), revoked_at = now() where id = _id and active;
end $$;

create or replace function public.search_people(_q text)
returns table (id uuid, legal_name text, nickname text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.legal_name, p.nickname, p.avatar_url from public.profiles p
  where length(trim(_q)) >= 3 and p.account_status = 'active' and p.legal_name ilike '%' || trim(_q) || '%'
  order by p.legal_name limit 8
$$;
grant execute on function public.search_people(text) to anon, authenticated;

create or replace function public.find_member_by_email(_email text)
returns table (id uuid, legal_name text, nickname text, email text, avatar_url text, has_team boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.has_role(auth.uid(), 'admin') or public.is_super_admin(auth.uid())) then raise exception 'Only Team Leaders can search members'; end if;
  return query select p.id, p.legal_name, p.nickname, p.email, p.avatar_url,
    exists (select 1 from public.team_memberships t where t.member_id = p.id and t.active)
  from public.profiles p where lower(p.email) = lower(trim(_email)) and p.id <> auth.uid();
end $$;

create or replace function public.get_relationship_cards(_member uuid)
returns table (relation public.relation_type, entered_name text, status public.verification_status, matched_user_id uuid, legal_name text, nickname text, avatar_url text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_view(auth.uid(), _member, 'profile') then raise exception 'Not allowed'; end if;
  return query select r.relation, r.entered_name, r.status, r.matched_user_id, p.legal_name, p.nickname, p.avatar_url
  from public.member_relationships r left join public.profiles p on p.id = r.matched_user_id where r.member_id = _member;
end $$;

create or replace function public.mark_all_notifications_read()
returns void language sql security definer set search_path = public as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null
$$;

-- grants + RLS
grant select on public.organisation_settings to authenticated; grant update on public.organisation_settings to authenticated; grant all on public.organisation_settings to service_role;
alter table public.organisation_settings enable row level security;
create policy "Signed-in users read settings" on public.organisation_settings for select to authenticated using (true);
create policy "Super Admin updates settings" on public.organisation_settings for update to authenticated using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));

grant select, update on public.profiles to authenticated; grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "View permitted profiles" on public.profiles for select to authenticated using (public.can_view(auth.uid(), id, 'profile'));
create policy "Update own profile or Super Admin" on public.profiles for update to authenticated using (id = auth.uid() or public.is_super_admin(auth.uid())) with check (id = auth.uid() or public.is_super_admin(auth.uid()));

grant select, insert, delete on public.user_roles to authenticated; grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "View permitted roles" on public.user_roles for select to authenticated using (public.can_view(auth.uid(), user_id, 'profile'));
create policy "Super Admin adds roles" on public.user_roles for insert to authenticated with check (public.is_super_admin(auth.uid()) and user_id <> auth.uid());
create policy "Super Admin removes roles" on public.user_roles for delete to authenticated using (public.is_super_admin(auth.uid()) and user_id <> auth.uid());

grant select on public.role_permissions to authenticated; grant all on public.role_permissions to service_role;
alter table public.role_permissions enable row level security;
create policy "Read role permissions" on public.role_permissions for select to authenticated using (true);

grant select on public.team_memberships to authenticated; grant all on public.team_memberships to service_role;
alter table public.team_memberships enable row level security;
create policy "View own or team memberships" on public.team_memberships for select to authenticated using (leader_id = auth.uid() or member_id = auth.uid() or public.is_super_admin(auth.uid()));

grant select on public.reporting_access_permissions to authenticated; grant all on public.reporting_access_permissions to service_role;
alter table public.reporting_access_permissions enable row level security;
create policy "View related access grants" on public.reporting_access_permissions for select to authenticated using (grantee_id = auth.uid() or member_id = auth.uid() or public.is_super_admin(auth.uid()));

grant select, update on public.member_relationships to authenticated; grant all on public.member_relationships to service_role;
alter table public.member_relationships enable row level security;
create policy "View permitted relationships" on public.member_relationships for select to authenticated using (public.can_view(auth.uid(), member_id, 'profile'));
create policy "Member corrects or Super Admin reviews" on public.member_relationships for update to authenticated using (member_id = auth.uid() or public.is_super_admin(auth.uid())) with check (member_id = auth.uid() or public.is_super_admin(auth.uid()));

grant select on public.relationship_verifications to authenticated; grant all on public.relationship_verifications to service_role;
alter table public.relationship_verifications enable row level security;
create policy "View verification history" on public.relationship_verifications for select to authenticated using (public.can_view(auth.uid(), member_id, 'profile'));

grant select, insert on public.team_leader_applications to authenticated; grant all on public.team_leader_applications to service_role;
alter table public.team_leader_applications enable row level security;
create policy "View own or all applications" on public.team_leader_applications for select to authenticated using (user_id = auth.uid() or public.is_super_admin(auth.uid()));
create policy "Apply for self" on public.team_leader_applications for insert to authenticated with check (user_id = auth.uid());

grant select, insert on public.team_membership_requests to authenticated; grant all on public.team_membership_requests to service_role;
alter table public.team_membership_requests enable row level security;
create policy "View related membership requests" on public.team_membership_requests for select to authenticated using (leader_id = auth.uid() or member_id = auth.uid() or public.is_super_admin(auth.uid()));
create policy "Team Leaders request members" on public.team_membership_requests for insert to authenticated with check (leader_id = auth.uid() and member_id <> auth.uid());

grant select, update on public.notifications to authenticated; grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "Mark own notifications" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select on public.activity_logs to authenticated; grant all on public.activity_logs to service_role;
alter table public.activity_logs enable row level security;
create policy "View permitted activity" on public.activity_logs for select to authenticated using (
  public.is_super_admin(auth.uid()) or actor_id = auth.uid() or affected_user_id = auth.uid()
  or (affected_user_id is not null and public.leads(auth.uid(), affected_user_id)));

do $$
begin
  if exists (select 1 from pg_policies where roles && array['public', 'anon']::name[] and concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') then
    raise exception 'a policy that calls has_role still applies to anon';
  end if;
end $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
