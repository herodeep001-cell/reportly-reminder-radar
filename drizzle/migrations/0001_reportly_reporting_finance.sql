
create type public.report_state as enum ('submitted','late','flagged','archived');
create type public.payment_method as enum ('bank_transfer','card','cash','other');
create type public.payment_status as enum ('unpaid','partially_paid','paid','refunded');
create type public.order_status as enum ('new','in_progress','completed');
create type public.txn_type as enum ('allocation','received','collection','expense','remittance','adjustment');
create type public.txn_status as enum ('pending','approved','rejected','reversed');
create type public.feedback_period as enum ('daily','weekly','monthly');

create table public.reminder_schedules (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  kind text not null default 'reminder' check (kind in ('reminder','deadline')),
  remind_at time not null,
  days int[] not null default '{1,2,3,4,5}',
  enabled boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now()
);
insert into public.reminder_schedules (label, kind, remind_at) values
 ('First reminder','reminder','16:00'),('Second reminder','reminder','17:00'),('Final reminder','reminder','17:45'),('Reporting deadline','deadline','18:00');

create table public.reporting_schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  exception_date date not null,
  user_id uuid references public.profiles(id) on delete cascade,
  reason text not null,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index rse_date_idx on public.reporting_schedule_exceptions (exception_date);
create index rse_user_idx on public.reporting_schedule_exceptions (user_id);

create or replace function public.report_deadline(_d date)
returns timestamptz language sql stable security definer set search_path = public as $$
  select (_d + coalesce((select remind_at from public.reminder_schedules where enabled and kind = 'deadline'
      and extract(isodow from _d)::int = any(days) order by remind_at limit 1), s.deadline_time)) at time zone s.timezone
  from public.organisation_settings s where s.id = 1
$$;
create or replace function public.org_today()
returns date language sql stable security definer set search_path = public as $$
  select (now() at time zone timezone)::date from public.organisation_settings where id = 1
$$;

create table public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  report_date date not null,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status public.report_state not null default 'submitted',
  version int not null default 1,
  is_late boolean not null default false,
  prospects_scouted int not null default 0 check (prospects_scouted >= 0),
  prospects_contacted int not null default 0 check (prospects_contacted >= 0),
  replies_received int not null default 0 check (replies_received >= 0),
  scouting_notes text,
  attended_office boolean not null,
  absence_reason text,
  downline_manual jsonb,
  general_notes text,
  authenticity_confirmed boolean not null default false,
  authenticity_confirmed_at timestamptz,
  flag_reason text,
  last_edit_reason text,
  unique (user_id, report_date),
  check (attended_office or length(trim(coalesce(absence_reason,''))) > 0)
);
create index daily_reports_date_idx on public.daily_reports (report_date);

create table public.report_versions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.daily_reports(id),
  user_id uuid not null,
  version int not null,
  snapshot jsonb not null,
  edited_by uuid,
  reason text,
  created_at timestamptz not null default now(),
  unique (report_id, version)
);
create index report_versions_user_idx on public.report_versions (user_id);

create table public.report_change_logs (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.daily_reports(id),
  user_id uuid not null,
  version int not null,
  field text not null,
  old_value text,
  new_value text,
  edited_by uuid,
  editor_name text,
  reason text,
  created_at timestamptz not null default now()
);
create index rcl_report_idx on public.report_change_logs (report_id);
create index rcl_user_idx on public.report_change_logs (user_id, created_at desc);

create table public.report_correction_requests (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.daily_reports(id),
  user_id uuid not null,
  requested_by uuid not null default auth.uid(),
  requester_name text,
  message text not null,
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index rcr_report_idx on public.report_correction_requests (report_id);
create index rcr_user_idx on public.report_correction_requests (user_id);

create table public.report_misses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  miss_date date not null,
  created_at timestamptz not null default now(),
  unique (user_id, miss_date)
);

create table public.scouting_records (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.daily_reports(id),
  user_id uuid not null,
  record_date date not null,
  scouted int not null, contacted int not null, replies int not null,
  notes text,
  updated_at timestamptz not null default now()
);
create index scouting_records_user_idx on public.scouting_records (user_id, record_date);

create table public.scouting_evidence (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.daily_reports(id),
  user_id uuid not null,
  file_path text not null,
  file_name text,
  authenticity_confirmed boolean not null check (authenticity_confirmed),
  confirmed_at timestamptz not null default now(),
  uploaded_by uuid not null default auth.uid(),
  review_status text not null default 'unreviewed' check (review_status in ('unreviewed','accepted','suspicious')),
  review_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index scouting_evidence_report_idx on public.scouting_evidence (report_id);
create index scouting_evidence_user_idx on public.scouting_evidence (user_id);

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  attendance_date date not null,
  attended boolean not null,
  reason text,
  report_id uuid references public.daily_reports(id),
  submitted_at timestamptz not null default now(),
  unique (user_id, attendance_date)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  report_id uuid references public.daily_reports(id),
  client_name text not null,
  service text not null,
  amount numeric(14,2) not null check (amount >= 0),
  currency text not null default 'GBP',
  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'unpaid',
  status public.order_status not null default 'new',
  order_date date not null default current_date,
  notes text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_date_idx on public.orders (user_id, order_date);
create index orders_report_idx on public.orders (report_id);
create index orders_date_idx on public.orders (order_date);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id),
  user_id uuid not null,
  previous_status public.order_status,
  new_status public.order_status not null,
  changed_by uuid,
  changed_by_name text,
  created_at timestamptz not null default now()
);
create index osh_order_idx on public.order_status_history (order_id);

create table public.delivery_evidence (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id),
  user_id uuid not null,
  file_path text not null,
  file_name text,
  mime_type text,
  description text,
  client_remark text,
  delivery_date date,
  notes text,
  uploaded_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index delivery_evidence_order_idx on public.delivery_evidence (order_id);
create index delivery_evidence_user_idx on public.delivery_evidence (user_id);

create table public.financial_accounts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  opening_balance numeric(14,2) not null default 0,
  confirmed_by uuid,
  updated_at timestamptz not null default now()
);
insert into public.financial_accounts (user_id) select id from public.profiles on conflict do nothing;

create table public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid,
  type public.txn_type not null,
  amount numeric(14,2) not null check (amount <> 0 and (type = 'adjustment' or amount > 0)),
  currency text not null default 'GBP',
  description text not null check (length(trim(description)) > 0),
  txn_date date not null default current_date,
  payment_method public.payment_method,
  reference text,
  evidence_path text,
  remarks text,
  chargeable_to_collections boolean not null default false,
  status public.txn_status not null default 'pending',
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_reason text,
  created_at timestamptz not null default now(),
  check (type <> 'collection' or payment_method is not null)
);
create index fin_txn_user_idx on public.financial_transactions (user_id, txn_date desc);
create index fin_txn_status_idx on public.financial_transactions (status);

create table public.financial_allocations (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null unique references public.financial_transactions(id),
  user_id uuid not null,
  allocated_by uuid,
  amount numeric(14,2) not null,
  note text,
  created_at timestamptz not null default now()
);
create index fin_alloc_user_idx on public.financial_allocations (user_id);

create table public.financial_transaction_adjustments (
  id uuid primary key default gen_random_uuid(),
  original_transaction_id uuid not null references public.financial_transactions(id),
  user_id uuid not null,
  action text not null,
  reason text,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index fin_adj_user_idx on public.financial_transaction_adjustments (user_id);

create table public.financial_ledger_entries (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.financial_transactions(id),
  user_id uuid not null,
  type public.txn_type not null,
  entry_kind text not null,
  amount numeric(14,2) not null,
  previous_balance numeric(14,2) not null,
  resulting_balance numeric(14,2) not null,
  previous_outstanding numeric(14,2) not null,
  resulting_outstanding numeric(14,2) not null,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index fin_ledger_user_idx on public.financial_ledger_entries (user_id, created_at desc);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  author_id uuid not null default auth.uid(),
  author_name text,
  period public.feedback_period not null,
  period_start date not null,
  period_end date not null,
  rating int not null check (rating between 1 and 5),
  positives text,
  improvements text,
  remarks text,
  created_at timestamptz not null default now()
);
create index feedback_member_idx on public.feedback (member_id, created_at desc);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid(),
  title text not null,
  body text not null,
  target_type text not null check (target_type in ('all','admins','teams','members')),
  target_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

-- ===== functions =====
create or replace function public.financial_balances(_uid uuid)
returns table (opening numeric, allocated numeric, received numeric, collected numeric, expenses numeric, chargeable_expenses numeric,
  remitted numeric, adjustments numeric, available numeric, outstanding numeric, pending_count bigint)
language sql stable set search_path = public as $$
  with t as (
    select
      coalesce(sum(amount) filter (where type='allocation' and status='approved'),0) a,
      coalesce(sum(amount) filter (where type='received' and status='approved'),0) r,
      coalesce(sum(amount) filter (where type='collection' and status='approved'),0) c,
      coalesce(sum(amount) filter (where type='expense' and status='approved'),0) e,
      coalesce(sum(amount) filter (where type='expense' and status='approved' and chargeable_to_collections),0) ce,
      coalesce(sum(amount) filter (where type='remittance' and status='approved'),0) m,
      coalesce(sum(amount) filter (where type='adjustment' and status='approved'),0) adj,
      count(*) filter (where status='pending') p
    from public.financial_transactions where user_id = _uid
  )
  select coalesce(fa.opening_balance,0), t.a, t.r, t.c, t.e, t.ce, t.m, t.adj,
    coalesce(fa.opening_balance,0) + t.r + t.adj - t.e - t.m,
    t.c - t.ce - t.m, t.p
  from t left join public.financial_accounts fa on fa.user_id = _uid
$$;

create or replace function public.member_balances()
returns table (user_id uuid, legal_name text, nickname text, avatar_url text, opening numeric, allocated numeric, received numeric,
  collected numeric, expenses numeric, remitted numeric, available numeric, outstanding numeric, pending_count bigint, leader_id uuid)
language sql stable set search_path = public as $$
  select p.id, p.legal_name, p.nickname, p.avatar_url, b.opening, b.allocated, b.received, b.collected, b.expenses, b.remitted,
    b.available, b.outstanding, b.pending_count,
    (select leader_id from public.team_memberships tm where tm.member_id = p.id and tm.active limit 1)
  from public.profiles p cross join lateral public.financial_balances(p.id) b
$$;

-- ensure financial account on signup
create or replace function public.create_financial_account()
returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.financial_accounts (user_id) values (new.id) on conflict do nothing; return null; end $$;
create trigger profiles_fin_account after insert on public.profiles for each row execute function public.create_financial_account();

-- reports
create or replace function public.before_report_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not new.authenticity_confirmed then raise exception 'You must confirm that your submitted proof is genuine and authentic'; end if;
  if new.report_date > public.org_today() then raise exception 'You cannot submit a report for a future date'; end if;
  new.version := 1; new.submitted_at := now(); new.updated_at := now(); new.status := 'submitted'; new.flag_reason := null;
  new.authenticity_confirmed_at := now();
  new.is_late := now() > public.report_deadline(new.report_date);
  if new.is_late then new.status := 'late'; end if;
  return new;
end $$;
create trigger daily_reports_before_insert before insert on public.daily_reports for each row execute function public.before_report_insert();

create or replace function public.before_report_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); k text; o jsonb := to_jsonb(old); n jsonb; en text;
  skip text[] := array['id','user_id','report_date','submitted_at','updated_at','version','status','is_late','last_edit_reason','flag_reason','authenticity_confirmed_at'];
begin
  if new.user_id <> old.user_id or new.report_date <> old.report_date then raise exception 'Report owner and date cannot change'; end if;
  select legal_name into en from public.profiles where id = uid;
  if uid is not null and uid <> old.user_id then
    if not public.can_manage(uid, old.user_id) then raise exception 'You are not authorised to change this report'; end if;
    if (to_jsonb(new) - array['status','flag_reason','updated_at']) is distinct from (to_jsonb(old) - array['status','flag_reason','updated_at']) then
      raise exception 'Only the member can edit report content';
    end if;
    if new.status is distinct from old.status then
      insert into public.report_change_logs (report_id, user_id, version, field, old_value, new_value, edited_by, editor_name, reason)
      values (new.id, new.user_id, old.version, 'status', old.status::text, new.status::text, uid, en, new.flag_reason);
    end if;
    new.updated_at := now();
    return new;
  end if;
  new.status := old.status; new.flag_reason := old.flag_reason; new.is_late := old.is_late; new.submitted_at := old.submitted_at;
  new.authenticity_confirmed_at := case when new.authenticity_confirmed then now() else old.authenticity_confirmed_at end;
  if not new.authenticity_confirmed then raise exception 'You must confirm that your submitted proof is genuine and authentic'; end if;
  new.version := old.version + 1; new.updated_at := now();
  n := to_jsonb(new);
  for k in select jsonb_object_keys(n) loop
    if k = any(skip) then continue; end if;
    if (o->k) is distinct from (n->k) then
      insert into public.report_change_logs (report_id, user_id, version, field, old_value, new_value, edited_by, editor_name, reason)
      values (new.id, new.user_id, new.version, k, o->>k, n->>k, uid, en, new.last_edit_reason);
    end if;
  end loop;
  insert into public.report_versions (report_id, user_id, version, snapshot, edited_by, reason) values (new.id, new.user_id, new.version, n, uid, new.last_edit_reason);
  return new;
end $$;
create trigger daily_reports_before_update before update on public.daily_reports for each row execute function public.before_report_update();

create or replace function public.after_report_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare p public.profiles; body text;
begin
  insert into public.attendance_records (user_id, attendance_date, attended, reason, report_id, submitted_at)
  values (new.user_id, new.report_date, new.attended_office, new.absence_reason, new.id, now())
  on conflict (user_id, attendance_date) do update set attended = excluded.attended, reason = excluded.reason, report_id = excluded.report_id;
  insert into public.scouting_records (report_id, user_id, record_date, scouted, contacted, replies, notes)
  values (new.id, new.user_id, new.report_date, new.prospects_scouted, new.prospects_contacted, new.replies_received, new.scouting_notes)
  on conflict (report_id) do update set scouted = excluded.scouted, contacted = excluded.contacted, replies = excluded.replies, notes = excluded.notes, updated_at = now();
  select * into p from public.profiles where id = new.user_id;
  body := p.legal_name || ' (' || p.nickname || ') · report for ' || to_char(new.report_date,'DD Mon YYYY') || ' · '
    || to_char(now() at time zone (select timezone from public.organisation_settings where id=1), 'HH24:MI') || ' · ' || new.status::text;
  if tg_op = 'INSERT' then
    insert into public.report_versions (report_id, user_id, version, snapshot, edited_by, reason) values (new.id, new.user_id, 1, to_jsonb(new), auth.uid(), 'Original submission');
    perform public.notify_supervisors(new.user_id, 'report_submitted', 'Report submitted', body, '/reports/' || new.id, 'report_submitted:' || new.id);
  elsif new.version <> old.version then
    perform public.notify_supervisors(new.user_id, 'report_edited', 'Report edited (v' || new.version || ')', body, '/reports/' || new.id, 'report_edited:' || new.id || ':' || new.version);
  end if;
  return null;
end $$;
create trigger daily_reports_after_write after insert or update on public.daily_reports for each row execute function public.after_report_write();
create trigger daily_reports_no_delete before delete on public.daily_reports for each row execute function public.prevent_delete();
create trigger report_versions_no_delete before delete on public.report_versions for each row execute function public.prevent_delete();
create trigger report_changes_no_delete before delete on public.report_change_logs for each row execute function public.prevent_delete();
create trigger daily_reports_log after insert or update on public.daily_reports for each row execute function public.log_activity();

create or replace function public.after_correction_request()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.notify_user(new.user_id, 'report_correction', 'Correction requested', new.message, '/reports/' || new.report_id, 'rcr:' || new.id);
    perform public.notify_supervisors(new.user_id, 'report_correction', 'Report correction requested', coalesce(new.requester_name,'An administrator') || ': ' || new.message, '/reports/' || new.report_id, 'rcr:' || new.id);
  end if;
  return null;
end $$;
create or replace function public.before_correction_request()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select user_id into new.user_id from public.daily_reports where id = new.report_id;
  if not public.can_manage(auth.uid(), new.user_id) then raise exception 'Not authorised'; end if;
  new.requested_by := auth.uid(); new.status := 'open';
  select legal_name into new.requester_name from public.profiles where id = auth.uid();
  return new;
end $$;
create trigger rcr_before_insert before insert on public.report_correction_requests for each row execute function public.before_correction_request();
create trigger rcr_after_insert after insert on public.report_correction_requests for each row execute function public.after_correction_request();

-- orders
create or replace function public.before_order_write()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then raise exception 'Order owner cannot change'; end if;
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status <> 'completed') then new.completed_at := now(); end if;
  if new.status <> 'completed' then new.completed_at := null; end if;
  new.updated_at := now();
  return new;
end $$;
create trigger orders_before_write before insert or update on public.orders for each row execute function public.before_order_write();

create or replace function public.after_order_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare en text; v int; k text; o jsonb; n jsonb; hid uuid;
begin
  select legal_name into en from public.profiles where id = auth.uid();
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, user_id, previous_status, new_status, changed_by, changed_by_name) values (new.id, new.user_id, null, new.status, auth.uid(), en);
    if new.report_id is not null then
      select version into v from public.daily_reports where id = new.report_id;
      if v > 1 then
        insert into public.report_change_logs (report_id, user_id, version, field, old_value, new_value, edited_by, editor_name)
        values (new.report_id, new.user_id, v, 'order added', null, new.client_name || ' · ' || new.service || ' · ' || new.amount || ' ' || new.currency, auth.uid(), en);
      end if;
    end if;
    return null;
  end if;
  if new.status is distinct from old.status then
    insert into public.order_status_history (order_id, user_id, previous_status, new_status, changed_by, changed_by_name) values (new.id, new.user_id, old.status, new.status, auth.uid(), en) returning id into hid;
    perform public.notify_supervisors(new.user_id, 'order_status_changed', 'Order status changed',
      new.client_name || ': ' || replace(old.status::text,'_',' ') || ' → ' || replace(new.status::text,'_',' '), '/orders?order=' || new.id, 'order_status:' || hid);
  end if;
  if new.report_id is not null then
    select version into v from public.daily_reports where id = new.report_id;
    o := to_jsonb(old); n := to_jsonb(new);
    foreach k in array array['client_name','service','amount','currency','payment_method','payment_status','status','order_date','notes'] loop
      if (o->k) is distinct from (n->k) then
        insert into public.report_change_logs (report_id, user_id, version, field, old_value, new_value, edited_by, editor_name)
        values (new.report_id, new.user_id, v, 'order ' || new.client_name || ': ' || k, o->>k, n->>k, auth.uid(), en);
      end if;
    end loop;
  end if;
  return null;
end $$;
create trigger orders_after_write after insert or update on public.orders for each row execute function public.after_order_write();
create trigger orders_no_delete before delete on public.orders for each row execute function public.prevent_delete();
create trigger osh_no_delete before delete on public.order_status_history for each row execute function public.prevent_delete();
create trigger orders_log after insert or update on public.orders for each row execute function public.log_activity();

create or replace function public.after_evidence_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  select legal_name into nm from public.profiles where id = new.user_id;
  if tg_table_name = 'scouting_evidence' then
    perform public.notify_supervisors(new.user_id, 'scouting_evidence', 'Scouting evidence uploaded', nm || ' uploaded scouting screenshots.', '/reports/' || new.report_id, 'scouting:' || new.report_id || ':' || to_char(now(),'YYYYMMDDHH24MI'));
  else
    perform public.notify_supervisors(new.user_id, 'delivery_evidence', 'Delivery evidence uploaded', nm || ' uploaded delivery proof.', '/orders?order=' || new.order_id, 'delivery:' || new.order_id || ':' || to_char(now(),'YYYYMMDDHH24MI'));
  end if;
  return null;
end $$;
create trigger scouting_evidence_after_insert after insert on public.scouting_evidence for each row execute function public.after_evidence_insert();
create trigger delivery_evidence_after_insert after insert on public.delivery_evidence for each row execute function public.after_evidence_insert();
create trigger scouting_evidence_log after insert or update on public.scouting_evidence for each row execute function public.log_activity();
create trigger delivery_evidence_log after insert on public.delivery_evidence for each row execute function public.log_activity();
create trigger scouting_evidence_no_delete before delete on public.scouting_evidence for each row execute function public.prevent_delete();
create trigger delivery_evidence_no_delete before delete on public.delivery_evidence for each row execute function public.prevent_delete();

create or replace function public.guard_scouting_review()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.can_manage(auth.uid(), old.user_id) then raise exception 'Only an authorised administrator can review evidence'; end if;
  if (to_jsonb(new) - array['review_status','review_note','reviewed_by','reviewed_at']) is distinct from (to_jsonb(old) - array['review_status','review_note','reviewed_by','reviewed_at']) then
    raise exception 'Evidence content cannot change';
  end if;
  new.reviewed_by := auth.uid(); new.reviewed_at := now();
  return new;
end $$;
create trigger scouting_evidence_review before update on public.scouting_evidence for each row execute function public.guard_scouting_review();

-- finance
create or replace function public.before_txn_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  new.created_by := coalesce(uid, new.created_by); new.created_at := now();
  if new.type = 'adjustment' and uid is not null and not public.is_super_admin(uid) then raise exception 'Only the Super Admin can record balance adjustments'; end if;
  if new.type = 'expense' and new.evidence_path is null and new.amount > 0 and uid = new.user_id and false then raise exception 'Receipt required'; end if;
  if uid is not null and public.can_manage(uid, new.user_id) and new.status = 'approved' then
    new.reviewed_by := uid; new.reviewed_at := now();
  else
    new.status := 'pending'; new.reviewed_by := null; new.reviewed_at := null; new.review_reason := null;
  end if;
  return new;
end $$;
create trigger fin_txn_before_insert before insert on public.financial_transactions for each row execute function public.before_txn_insert();

create or replace function public.before_txn_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rk text[] := array['status','review_reason','reviewed_by','reviewed_at'];
begin
  if uid is null then return new; end if;
  if new.user_id <> old.user_id or new.created_by is distinct from old.created_by or new.created_at <> old.created_at then raise exception 'Transaction ownership cannot change'; end if;
  if new.status is distinct from old.status then
    if not public.can_manage(uid, old.user_id) then raise exception 'You are not authorised to review this transaction'; end if;
    if not ((old.status = 'pending' and new.status in ('approved','rejected')) or (old.status = 'approved' and new.status = 'reversed')) then
      raise exception 'Invalid status change from % to %', old.status, new.status;
    end if;
    if new.status in ('rejected','reversed') and length(trim(coalesce(new.review_reason,''))) = 0 then raise exception 'A reason is required'; end if;
    if (to_jsonb(new) - rk) is distinct from (to_jsonb(old) - rk) then raise exception 'Transaction details cannot change during review'; end if;
    new.reviewed_by := uid; new.reviewed_at := now();
  else
    if old.status <> 'pending' then raise exception 'Only pending transactions can be edited. Use a reversal or adjustment instead.'; end if;
    if uid <> old.user_id and uid is distinct from old.created_by then raise exception 'Not authorised'; end if;
    new.reviewed_by := old.reviewed_by; new.reviewed_at := old.reviewed_at; new.review_reason := old.review_reason;
  end if;
  return new;
end $$;
create trigger fin_txn_before_update before update on public.financial_transactions for each row execute function public.before_txn_update();

create or replace function public.after_txn_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare r_av numeric; r_out numeric; d_av numeric := 0; d_out numeric := 0; nm text; label text;
begin
  label := replace(new.type::text,'_',' ') || ' of ' || new.amount || ' ' || new.currency;
  if (tg_op = 'INSERT' and new.status = 'approved') or (tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('approved','reversed')) then
    select available, outstanding into r_av, r_out from public.financial_balances(new.user_id);
    d_av := case new.type when 'received' then new.amount when 'adjustment' then new.amount when 'expense' then -new.amount when 'remittance' then -new.amount else 0 end;
    d_out := case new.type when 'collection' then new.amount when 'expense' then case when new.chargeable_to_collections then -new.amount else 0 end when 'remittance' then -new.amount else 0 end;
    if new.status = 'reversed' then d_av := -d_av; d_out := -d_out; end if;
    insert into public.financial_ledger_entries (transaction_id, user_id, type, entry_kind, amount, previous_balance, resulting_balance, previous_outstanding, resulting_outstanding, actor_id)
    values (new.id, new.user_id, new.type, new.status::text, new.amount, r_av - d_av, r_av, r_out - d_out, r_out, auth.uid());
    if new.type = 'allocation' and new.status = 'approved' then
      insert into public.financial_allocations (transaction_id, user_id, allocated_by, amount, note) values (new.id, new.user_id, coalesce(new.reviewed_by, new.created_by), new.amount, new.description) on conflict do nothing;
    end if;
    if new.status = 'reversed' then
      insert into public.financial_transaction_adjustments (original_transaction_id, user_id, action, reason, actor_id) values (new.id, new.user_id, 'reversal', new.review_reason, auth.uid());
    end if;
  end if;
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      select legal_name into nm from public.profiles where id = new.user_id;
      perform public.notify_supervisors(new.user_id, 'transaction_submitted', 'Financial transaction submitted', nm || ' submitted ' || label || '.', '/finance?tab=pending', 'txn_submitted:' || new.id);
    else
      perform public.notify_user(new.user_id, case when new.type = 'allocation' then 'funds_allocated' else 'transaction_approved' end,
        case when new.type = 'allocation' then 'Funds allocated' else 'Transaction recorded' end, label || ' was recorded for you.', '/finance', 'txn_recorded:' || new.id);
    end if;
  elsif new.status is distinct from old.status then
    perform public.notify_user(new.user_id, 'transaction_' || new.status::text, 'Transaction ' || new.status::text,
      label || coalesce(' — ' || new.review_reason, ''), '/finance', 'txn_' || new.status::text || ':' || new.id);
  end if;
  return null;
end $$;
create trigger fin_txn_after_write after insert or update on public.financial_transactions for each row execute function public.after_txn_write();
create trigger fin_txn_no_delete before delete on public.financial_transactions for each row execute function public.prevent_delete();
create trigger fin_ledger_no_delete before delete on public.financial_ledger_entries for each row execute function public.prevent_delete();
create trigger fin_alloc_no_delete before delete on public.financial_allocations for each row execute function public.prevent_delete();
create trigger fin_adj_no_delete before delete on public.financial_transaction_adjustments for each row execute function public.prevent_delete();
create trigger fin_txn_log after insert or update on public.financial_transactions for each row execute function public.log_activity();
create trigger fin_accounts_log after update on public.financial_accounts for each row execute function public.log_activity();

-- feedback
create or replace function public.before_feedback_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.can_manage(auth.uid(), new.member_id) or new.member_id = auth.uid() then raise exception 'You can only evaluate members you manage'; end if;
  new.author_id := auth.uid();
  select legal_name into new.author_name from public.profiles where id = auth.uid();
  return new;
end $$;
create trigger feedback_before_insert before insert on public.feedback for each row execute function public.before_feedback_insert();
create or replace function public.after_feedback_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_user(new.member_id, 'new_feedback', 'New ' || new.period::text || ' feedback', new.author_name || ' rated you ' || new.rating || '/5.', '/feedback', 'feedback:' || new.id);
  return null;
end $$;
create trigger feedback_after_insert after insert on public.feedback for each row execute function public.after_feedback_insert();
create trigger feedback_no_delete before delete on public.feedback for each row execute function public.prevent_delete();
create trigger feedback_log after insert on public.feedback for each row execute function public.log_activity();

-- announcements
create or replace function public.is_announcement_target(_uid uuid, _type text, _ids uuid[])
returns boolean language sql stable security definer set search_path = public as $$
  select case _type
    when 'all' then true
    when 'admins' then (coalesce(array_length(_ids,1),0) = 0 and public.has_role(_uid,'admin')) or _uid = any(_ids)
    when 'teams' then _uid = any(_ids) or exists (select 1 from public.team_memberships t where t.member_id = _uid and t.active and t.leader_id = any(_ids))
    when 'members' then _uid = any(_ids)
    else false end
$$;
create or replace function public.after_announcement_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, type, title, body, link, event_key)
  select p.id, 'announcement', new.title, left(new.body, 300), '/notifications', 'announcement:' || new.id
  from public.profiles p where p.id <> new.author_id and public.is_announcement_target(p.id, new.target_type, new.target_ids)
  on conflict (user_id, event_key) do nothing;
  return null;
end $$;
create trigger announcements_after_insert after insert on public.announcements for each row execute function public.after_announcement_insert();
create trigger announcements_no_delete before delete on public.announcements for each row execute function public.prevent_delete();
create trigger reminder_schedules_log after insert or update or delete on public.reminder_schedules for each row execute function public.log_activity();
create trigger rse_log after insert or update or delete on public.reporting_schedule_exceptions for each row execute function public.log_activity();

-- leaderboard
create or replace function public.get_top_earners(_since date default null)
returns table (user_id uuid, nickname text, avatar_url text, total_value numeric, order_count bigint, completed_count bigint)
language sql stable security definer set search_path = public as $$
  with s as (select reporting_currency rc, exchange_rates x from public.organisation_settings where id = 1)
  select p.id, p.nickname, p.avatar_url,
    round(sum(o.amount * case when o.currency = s.rc then 1 else coalesce((s.x->>o.currency)::numeric, 1) end), 2),
    count(*), count(*) filter (where o.status = 'completed')
  from public.orders o join public.profiles p on p.id = o.user_id cross join s
  where o.payment_status <> 'refunded' and (_since is null or o.order_date >= _since) and auth.uid() is not null
  group by p.id, p.nickname, p.avatar_url
  order by 4 desc, 5 desc limit 100
$$;
revoke execute on function public.get_top_earners(date) from anon;

-- reminders job
create or replace function public.process_reminders()
returns void language plpgsql security definer set search_path = public as $$
declare s public.organisation_settings; now_local timestamp; today date; dow int; sch record; dl timestamptz; u record;
begin
  select * into s from public.organisation_settings where id = 1;
  now_local := now() at time zone s.timezone; today := now_local::date; dow := extract(isodow from now_local)::int;
  if not (dow = any(s.working_days)) then return; end if;
  if exists (select 1 from public.reporting_schedule_exceptions where exception_date = today and user_id is null) then return; end if;
  for sch in select * from public.reminder_schedules where enabled and kind = 'reminder' and dow = any(days)
      and remind_at <= now_local::time and remind_at > (now_local - interval '30 minutes')::time loop
    insert into public.notifications (user_id, type, title, body, link, event_key)
    select p.id, 'report_reminder', sch.label, 'You have not submitted today''s report yet.', '/report', 'reminder:' || sch.id || ':' || today
    from public.profiles p
    where p.account_status = 'active' and not public.is_super_admin(p.id)
      and not exists (select 1 from public.daily_reports r where r.user_id = p.id and r.report_date = today)
      and not exists (select 1 from public.reporting_schedule_exceptions e where e.user_id = p.id and e.exception_date = today)
    on conflict (user_id, event_key) do nothing;
  end loop;
  dl := public.report_deadline(today);
  if now() >= dl then
    for u in select p.id, p.legal_name, p.nickname from public.profiles p
      where p.account_status = 'active' and not public.is_super_admin(p.id)
        and not exists (select 1 from public.daily_reports r where r.user_id = p.id and r.report_date = today)
        and not exists (select 1 from public.reporting_schedule_exceptions e where e.user_id = p.id and e.exception_date = today)
        and not exists (select 1 from public.report_misses m where m.user_id = p.id and m.miss_date = today) loop
      insert into public.report_misses (user_id, miss_date) values (u.id, today) on conflict do nothing;
      perform public.notify_user(u.id, 'report_missed', 'Report deadline missed', 'Today''s report was not submitted before the deadline. Submit it now — it will be marked late.', '/report', 'missed:' || today);
      perform public.notify_supervisors(u.id, 'report_overdue', 'Report missed', u.legal_name || ' (' || u.nickname || ') has not submitted today''s report.', '/users/' || u.id, 'missed:' || u.id || ':' || today);
    end loop;
  end if;
end $$;
revoke execute on function public.process_reminders() from public, anon, authenticated;

-- ===== grants & RLS =====
grant select, insert, update, delete on public.reminder_schedules to authenticated; grant all on public.reminder_schedules to service_role;
alter table public.reminder_schedules enable row level security;
create policy "Read schedules" on public.reminder_schedules for select to authenticated using (true);
create policy "Super Admin inserts schedules" on public.reminder_schedules for insert to authenticated with check (public.is_super_admin(auth.uid()));
create policy "Super Admin updates schedules" on public.reminder_schedules for update to authenticated using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));
create policy "Super Admin deletes schedules" on public.reminder_schedules for delete to authenticated using (public.is_super_admin(auth.uid()));

grant select, insert, delete on public.reporting_schedule_exceptions to authenticated; grant all on public.reporting_schedule_exceptions to service_role;
alter table public.reporting_schedule_exceptions enable row level security;
create policy "Read relevant exceptions" on public.reporting_schedule_exceptions for select to authenticated using (user_id is null or public.can_view(auth.uid(), user_id, 'reports'));
create policy "Super Admin adds exceptions" on public.reporting_schedule_exceptions for insert to authenticated with check (public.is_super_admin(auth.uid()));
create policy "Super Admin removes exceptions" on public.reporting_schedule_exceptions for delete to authenticated using (public.is_super_admin(auth.uid()));

grant select, insert, update on public.daily_reports to authenticated; grant all on public.daily_reports to service_role;
alter table public.daily_reports enable row level security;
create policy "View permitted reports" on public.daily_reports for select to authenticated using (public.can_view(auth.uid(), user_id, 'reports'));
create policy "Submit own report" on public.daily_reports for insert to authenticated with check (user_id = auth.uid());
create policy "Edit own or manage report" on public.daily_reports for update to authenticated using (user_id = auth.uid() or public.can_manage(auth.uid(), user_id)) with check (user_id = auth.uid() or public.can_manage(auth.uid(), user_id));

grant select on public.report_versions, public.report_change_logs, public.report_misses, public.scouting_records, public.attendance_records to authenticated;
grant all on public.report_versions, public.report_change_logs, public.report_misses, public.scouting_records, public.attendance_records to service_role;
alter table public.report_versions enable row level security;
alter table public.report_change_logs enable row level security;
alter table public.report_misses enable row level security;
alter table public.scouting_records enable row level security;
alter table public.attendance_records enable row level security;
create policy "View permitted versions" on public.report_versions for select to authenticated using (public.can_view(auth.uid(), user_id, 'report_history'));
create policy "View permitted changes" on public.report_change_logs for select to authenticated using (public.can_view(auth.uid(), user_id, 'report_history'));
create policy "View permitted misses" on public.report_misses for select to authenticated using (public.can_view(auth.uid(), user_id, 'reports'));
create policy "View permitted scouting" on public.scouting_records for select to authenticated using (public.can_view(auth.uid(), user_id, 'scouting'));
create policy "View permitted attendance" on public.attendance_records for select to authenticated using (public.can_view(auth.uid(), user_id, 'attendance'));

grant select, insert, update on public.report_correction_requests to authenticated; grant all on public.report_correction_requests to service_role;
alter table public.report_correction_requests enable row level security;
create policy "View permitted corrections" on public.report_correction_requests for select to authenticated using (public.can_view(auth.uid(), user_id, 'reports'));
create policy "Managers request corrections" on public.report_correction_requests for insert to authenticated with check (requested_by = auth.uid());
create policy "Owner or requester resolves" on public.report_correction_requests for update to authenticated using (user_id = auth.uid() or requested_by = auth.uid() or public.is_super_admin(auth.uid())) with check (user_id = auth.uid() or requested_by = auth.uid() or public.is_super_admin(auth.uid()));

grant select, insert, update on public.scouting_evidence to authenticated; grant all on public.scouting_evidence to service_role;
alter table public.scouting_evidence enable row level security;
create policy "View permitted scouting evidence" on public.scouting_evidence for select to authenticated using (public.can_view(auth.uid(), user_id, 'scouting'));
create policy "Upload own scouting evidence" on public.scouting_evidence for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.daily_reports r where r.id = report_id and r.user_id = auth.uid()));
create policy "Managers review evidence" on public.scouting_evidence for update to authenticated using (public.can_manage(auth.uid(), user_id)) with check (public.can_manage(auth.uid(), user_id));

grant select, insert, update on public.orders to authenticated; grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "View permitted orders" on public.orders for select to authenticated using (public.can_view(auth.uid(), user_id, 'orders'));
create policy "Create own orders" on public.orders for insert to authenticated with check (user_id = auth.uid() and (report_id is null or exists (select 1 from public.daily_reports r where r.id = report_id and r.user_id = auth.uid())));
create policy "Update own or managed orders" on public.orders for update to authenticated using (user_id = auth.uid() or public.can_manage(auth.uid(), user_id)) with check (user_id = auth.uid() or public.can_manage(auth.uid(), user_id));

grant select on public.order_status_history to authenticated; grant all on public.order_status_history to service_role;
alter table public.order_status_history enable row level security;
create policy "View permitted order history" on public.order_status_history for select to authenticated using (public.can_view(auth.uid(), user_id, 'orders'));

grant select, insert on public.delivery_evidence to authenticated; grant all on public.delivery_evidence to service_role;
alter table public.delivery_evidence enable row level security;
create policy "View permitted delivery evidence" on public.delivery_evidence for select to authenticated using (public.can_view(auth.uid(), user_id, 'orders'));
create policy "Upload own delivery evidence" on public.delivery_evidence for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

grant select, update on public.financial_accounts to authenticated; grant all on public.financial_accounts to service_role;
alter table public.financial_accounts enable row level security;
create policy "View permitted accounts" on public.financial_accounts for select to authenticated using (public.can_view(auth.uid(), user_id, 'finance'));
create policy "Super Admin sets opening balance" on public.financial_accounts for update to authenticated using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));

grant select, insert, update on public.financial_transactions to authenticated; grant all on public.financial_transactions to service_role;
alter table public.financial_transactions enable row level security;
create policy "View permitted transactions" on public.financial_transactions for select to authenticated using (public.can_view(auth.uid(), user_id, 'finance'));
create policy "Submit own or managed transactions" on public.financial_transactions for insert to authenticated with check (user_id = auth.uid() or public.can_manage(auth.uid(), user_id));
create policy "Edit pending or review" on public.financial_transactions for update to authenticated using (user_id = auth.uid() or public.can_manage(auth.uid(), user_id)) with check (user_id = auth.uid() or public.can_manage(auth.uid(), user_id));

grant select on public.financial_allocations, public.financial_transaction_adjustments, public.financial_ledger_entries to authenticated;
grant all on public.financial_allocations, public.financial_transaction_adjustments, public.financial_ledger_entries to service_role;
alter table public.financial_allocations enable row level security;
alter table public.financial_transaction_adjustments enable row level security;
alter table public.financial_ledger_entries enable row level security;
create policy "View permitted allocations" on public.financial_allocations for select to authenticated using (public.can_view(auth.uid(), user_id, 'finance'));
create policy "View permitted adjustments" on public.financial_transaction_adjustments for select to authenticated using (public.can_view(auth.uid(), user_id, 'finance'));
create policy "View permitted ledger" on public.financial_ledger_entries for select to authenticated using (public.can_view(auth.uid(), user_id, 'finance'));

grant select, insert on public.feedback to authenticated; grant all on public.feedback to service_role;
alter table public.feedback enable row level security;
create policy "View permitted feedback" on public.feedback for select to authenticated using (author_id = auth.uid() or public.can_view(auth.uid(), member_id, 'feedback'));
create policy "Managers give feedback" on public.feedback for insert to authenticated with check (author_id = auth.uid());

grant select, insert on public.announcements to authenticated; grant all on public.announcements to service_role;
alter table public.announcements enable row level security;
create policy "View targeted announcements" on public.announcements for select to authenticated using (author_id = auth.uid() or public.is_super_admin(auth.uid()) or public.is_announcement_target(auth.uid(), target_type, target_ids));
create policy "Super Admin announces" on public.announcements for insert to authenticated with check (public.is_super_admin(auth.uid()) and author_id = auth.uid());

-- storage policies
create policy "Upload own evidence" on storage.objects for insert to authenticated with check (bucket_id = 'evidence' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "View permitted evidence" on storage.objects for select to authenticated using (
  bucket_id = 'evidence' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$' and public.can_view(auth.uid(), ((storage.foldername(name))[1])::uuid, 'evidence'));
create policy "Upload own avatar" on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Update own avatar" on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Avatars are readable" on storage.objects for select using (bucket_id = 'avatars');
