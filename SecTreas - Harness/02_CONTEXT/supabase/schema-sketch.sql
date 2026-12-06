-- SecTreas Hub: Supabase schema SKETCH (December 7, 2026)
--
-- Status: a design sketch for Sean, the seniors and the CCS admins. Not a migration to run in production yet.
-- Tested only on a local PostgreSQL 16 with a stand-in for Supabase's auth.uid() (see schema-tests.sql).
-- It has NOT been run on a real Supabase project. Check Supabase's current defaults for grants before using it.
--
-- Rules this sketch follows (see ../backend-proposal.md):
--   1. Money is whole centavos (bigint). Never a floating-point number.
--   2. Every row belongs to an organization (org_id), so many CCS organizations fit.
--   3. Row level security decides who sees and edits what. Status changes go only through advance_status().
--   4. Nothing is hard-deleted: records are archived. History (status_events) is append-only.
--   5. Totals (allotted, actual, excess) are calculated by the database, not typed in.

-- ---------------------------------------------------------------- people and organizations

create table organizations (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  created_at timestamptz not null default now()
);

-- Supabase Auth keeps the sign-in accounts in auth.users. A membership says who may do what in which organization.
create table memberships (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references organizations (id),
  user_id    uuid not null references auth.users (id),
  role       text not null check (role in ('treasurer','secretary','core_officer','president','adviser','admin')),
  active     boolean not null default true,       -- access on or off (the Access settings screen, task S8)
  term_start date,
  term_end   date,
  unique (org_id, user_id, role)
);

-- True when the signed-in user has an active membership (optionally in one of the given roles) in the organization.
create function is_member(p_org uuid, p_roles text[] default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from memberships m
    where m.org_id = p_org and m.user_id = auth.uid() and m.active
      and (p_roles is null or m.role = any (p_roles))
  );
$$;

-- ---------------------------------------------------------------- events and budget requests

create table events (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references organizations (id),
  name          text not null,
  event_date    date,
  venue         text,
  budget_due    date,
  academic_year text not null,                    -- like '2026-2027'
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  unique (id, org_id)                             -- lets child tables prove they belong to the same organization
);

create table budget_requests (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references organizations (id),
  event_id    uuid not null,
  status      text not null default 'draft'
              check (status in ('draft','with_president','with_adviser','with_csc','approved','returned')),
  revision    int  not null default 1,            -- goes up each time an approved request is reopened (task T6)
  drive_url   text check (drive_url is null or drive_url ~ '^https://(drive|docs)\.google\.com/'),  -- task T5
  prepared_by uuid references auth.users (id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  archived_at timestamptz,
  unique (id, org_id),
  foreign key (event_id, org_id) references events (id, org_id)
);
create unique index one_open_request_per_event on budget_requests (event_id) where archived_at is null;

create table budget_lines (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null,
  request_id      uuid not null,
  category        text not null,
  notes           text,
  amount_centavos bigint not null check (amount_centavos >= 0),
  position        int not null default 0,
  unique (id, org_id),
  foreign key (request_id, org_id) references budget_requests (id, org_id)
);

-- ---------------------------------------------------------------- liquidation: reports, receipts, items

create table liquidation_reports (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null,
  request_id  uuid not null,
  status      text not null default 'draft'
              check (status in ('draft','with_president','with_adviser','with_csc','approved','returned')),
  prepared_by uuid references auth.users (id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  archived_at timestamptz,
  unique (id, org_id),
  unique (request_id),
  foreign key (request_id, org_id) references budget_requests (id, org_id)
);

create table receipts (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null,
  report_id    uuid not null,
  store        text,
  invoice_no   text,
  receipt_date date,
  unique (id, org_id),
  foreign key (report_id, org_id) references liquidation_reports (id, org_id)
);

create table receipt_items (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null,
  receipt_id          uuid not null,
  budget_line_id      uuid,                       -- which budget category this purchase counts against
  particulars         text not null,
  units               numeric(10,2) not null check (units > 0),
  unit_price_centavos bigint not null check (unit_price_centavos >= 0),
  total_centavos      bigint generated always as (round(units * unit_price_centavos)::bigint) stored,
  foreign key (receipt_id, org_id)     references receipts (id, org_id),
  foreign key (budget_line_id, org_id) references budget_lines (id, org_id)
);

-- Other documents (minutes, certificate batches) and file records follow the same pattern: org_id on every row.
create table files (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references organizations (id),
  owner_table  text not null,
  owner_id     uuid not null,
  storage_path text not null,                     -- the object in a PRIVATE Supabase Storage bucket
  uploaded_by  uuid references auth.users (id),
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------- history: append-only

create table status_events (
  id          bigint generated always as identity primary key,
  org_id      uuid not null references organizations (id),
  doc_type    text not null check (doc_type in ('budget_request','liquidation_report','minutes','certificate_batch')),
  doc_id      uuid not null,
  from_status text,
  to_status   text not null,
  actor       uuid references auth.users (id),
  note        text,
  created_at  timestamptz not null default now()
);

create function status_events_are_append_only() returns trigger language plpgsql as $$
begin
  raise exception 'status_events is append-only: rows cannot be changed or deleted';
end $$;
create trigger status_events_no_change before update or delete on status_events
  for each row execute function status_events_are_append_only();

-- ---------------------------------------------------------------- locks: approved documents cannot be edited

create function lock_budget_lines() returns trigger language plpgsql as $$
declare st text;
begin
  select status into st from budget_requests where id = coalesce(new.request_id, old.request_id);
  if st not in ('draft','returned') then
    raise exception 'This budget request is "%" and cannot be edited. Reopen it first.', st using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;
create trigger budget_lines_locked before insert or update or delete on budget_lines
  for each row execute function lock_budget_lines();

create function lock_receipt_items() returns trigger language plpgsql as $$
declare st text;
begin
  select lr.status into st from receipts r join liquidation_reports lr on lr.id = r.report_id
   where r.id = coalesce(new.receipt_id, old.receipt_id);
  if st not in ('draft','returned') then
    raise exception 'This liquidation report is "%" and cannot be edited. Reopen it first.', st using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;
create trigger receipt_items_locked before insert or update or delete on receipt_items
  for each row execute function lock_receipt_items();

-- ---------------------------------------------------------------- status changes: only through this function

create function advance_status(p_doc_type text, p_doc_id uuid, p_to text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_from text; v_ok boolean;
begin
  if p_doc_type = 'budget_request' then
    select org_id, status into v_org, v_from from budget_requests where id = p_doc_id for update;
  elsif p_doc_type = 'liquidation_report' then
    select org_id, status into v_org, v_from from liquidation_reports where id = p_doc_id for update;
  else
    raise exception 'Unsupported document type "%"', p_doc_type;
  end if;
  if v_org is null then raise exception 'Document not found'; end if;

  -- who may make which move (the approval chain: Draft, President signs, Adviser notes, CSC Treasurer receives, CSC approves)
  v_ok := case
    when v_from in ('draft','returned') and p_to = 'with_president'   then is_member(v_org, array['treasurer'])
    when v_from = 'with_president'      and p_to = 'draft'            then is_member(v_org, array['treasurer'])   -- undo send
    when v_from = 'with_president'      and p_to = 'with_adviser'     then is_member(v_org, array['president'])
    when v_from = 'with_adviser'        and p_to = 'with_csc'         then is_member(v_org, array['adviser'])
    when v_from = 'with_csc'            and p_to = 'approved'         then is_member(v_org, array['treasurer'])   -- records the CSC's approval
    when v_from = 'with_president'      and p_to = 'returned'         then is_member(v_org, array['president'])
    when v_from = 'with_adviser'        and p_to = 'returned'         then is_member(v_org, array['adviser'])
    when v_from = 'with_csc'            and p_to = 'returned'         then is_member(v_org, array['treasurer'])
    when v_from = 'approved'            and p_to = 'draft'            then is_member(v_org, array['treasurer','admin'])  -- reopen (task T6)
    else false end;
  if not coalesce(v_ok, false) then
    raise exception 'You may not move this document from "%" to "%"', v_from, p_to using errcode = 'insufficient_privilege';
  end if;
  if v_from = 'approved' and coalesce(btrim(p_note), '') = '' then
    raise exception 'Reopening an approved document needs a reason';
  end if;

  if p_doc_type = 'budget_request' then
    update budget_requests
       set status = p_to, updated_at = now(),
           revision = revision + case when v_from = 'approved' and p_to = 'draft' then 1 else 0 end
     where id = p_doc_id;
  else
    update liquidation_reports set status = p_to, updated_at = now() where id = p_doc_id;
  end if;
  insert into status_events (org_id, doc_type, doc_id, from_status, to_status, actor, note)
  values (v_org, p_doc_type, p_doc_id, v_from, p_to, auth.uid(), p_note);
end $$;

-- ---------------------------------------------------------------- calculated totals: the Budget Tracker's numbers

create view v_budget_vs_actual with (security_invoker = true) as
select *, allotted_centavos - actual_centavos as excess_centavos     -- negative means a deficit
from (
  select br.id as request_id, br.org_id, br.event_id,
         coalesce((select sum(bl.amount_centavos) from budget_lines bl where bl.request_id = br.id), 0) as allotted_centavos,
         coalesce((select sum(ri.total_centavos)
                     from liquidation_reports lr
                     join receipts r       on r.report_id  = lr.id
                     join receipt_items ri on ri.receipt_id = r.id
                    where lr.request_id = br.id), 0) as actual_centavos
  from budget_requests br
) t;

-- ---------------------------------------------------------------- "clone previous event": copy a past budget into a new draft

create function clone_budget_request(p_source uuid, p_new_event uuid) returns uuid
language plpgsql security invoker as $$
declare v_new uuid;
begin
  insert into budget_requests (org_id, event_id, prepared_by)
  select src.org_id, p_new_event, auth.uid() from budget_requests src where src.id = p_source
  returning id into v_new;
  if v_new is null then raise exception 'Source budget request not found'; end if;
  insert into budget_lines (org_id, request_id, category, notes, amount_centavos, position)
  select org_id, v_new, category, notes, amount_centavos, position from budget_lines where request_id = p_source;
  return v_new;
end $$;

-- ---------------------------------------------------------------- row level security

alter table organizations        enable row level security;
alter table memberships          enable row level security;
alter table events               enable row level security;
alter table budget_requests      enable row level security;
alter table budget_lines         enable row level security;
alter table liquidation_reports  enable row level security;
alter table receipts             enable row level security;
alter table receipt_items        enable row level security;
alter table files                enable row level security;
alter table status_events        enable row level security;

create policy org_read        on organizations for select using (is_member(id));
create policy member_read     on memberships   for select using (user_id = auth.uid() or is_member(org_id, array['admin','president','adviser']));
create policy member_write    on memberships   for all    using (is_member(org_id, array['admin','president','adviser']))
                                                         with check (is_member(org_id, array['admin','president','adviser']));

create policy event_read      on events for select using (is_member(org_id));
create policy event_write     on events for all    using (is_member(org_id, array['treasurer','secretary','core_officer','admin']))
                                                  with check (is_member(org_id, array['treasurer','secretary','core_officer','admin']));

create policy br_read         on budget_requests for select using (is_member(org_id));
create policy br_insert       on budget_requests for insert with check (is_member(org_id, array['treasurer']));
create policy br_update       on budget_requests for update using (is_member(org_id, array['treasurer']) and status in ('draft','returned'))
                                                           with check (is_member(org_id, array['treasurer']));

create policy bl_read         on budget_lines for select using (is_member(org_id));
create policy bl_write        on budget_lines for all    using (is_member(org_id, array['treasurer']))
                                                        with check (is_member(org_id, array['treasurer']));

create policy lr_read         on liquidation_reports for select using (is_member(org_id));
create policy lr_insert       on liquidation_reports for insert with check (is_member(org_id, array['treasurer']));
create policy lr_update       on liquidation_reports for update using (is_member(org_id, array['treasurer']) and status in ('draft','returned'))
                                                                with check (is_member(org_id, array['treasurer']));

create policy rc_read         on receipts for select using (is_member(org_id));
create policy rc_write        on receipts for all    using (is_member(org_id, array['treasurer']))
                                                    with check (is_member(org_id, array['treasurer']));
create policy ri_read         on receipt_items for select using (is_member(org_id));
create policy ri_write        on receipt_items for all    using (is_member(org_id, array['treasurer']))
                                                         with check (is_member(org_id, array['treasurer']));

create policy file_read       on files for select using (is_member(org_id));
create policy file_insert     on files for insert with check (is_member(org_id));

create policy hist_read       on status_events for select using (is_member(org_id));   -- no insert policy: only advance_status() writes

-- ---------------------------------------------------------------- privileges: status cannot be written directly

-- On Supabase the signed-in role is "authenticated". Be explicit: grant only what is needed.
revoke all on all tables in schema public from anon, authenticated;
grant select on organizations, memberships, events, budget_requests, budget_lines, liquidation_reports,
                receipts, receipt_items, files, status_events, v_budget_vs_actual to authenticated;
grant insert, update, delete on memberships, events, budget_lines, receipts, receipt_items to authenticated;
grant insert (org_id, event_id, drive_url, prepared_by) on budget_requests to authenticated;     -- status starts as 'draft'
grant update (drive_url)                                 on budget_requests to authenticated;    -- status only via advance_status()
grant insert (org_id, request_id, prepared_by)           on liquidation_reports to authenticated;
grant insert on files to authenticated;
grant execute on function advance_status(text, uuid, text, text) to authenticated;
grant execute on function clone_budget_request(uuid, uuid)       to authenticated;
grant execute on function is_member(uuid, text[])                to authenticated;
