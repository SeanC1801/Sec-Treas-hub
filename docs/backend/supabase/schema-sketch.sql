-- SecTreas Hub: Supabase schema SKETCH, version 2 (December 15, 2026). Replaces the December 7 sketch (see git history).
--
-- Status: a design to propose to the CCS and the seniors. Not a production migration yet.
-- Tested on a local PostgreSQL 16 with a stand-in for Supabase Auth (schema-tests.sql). Not yet run on a real Supabase project.
-- The design and its reasons: ../proposal.md
--
-- What changed from version 1, and why:
--   * One "documents" table for every kind (budget request, liquidation report, minutes, certificate batch), so the inbox,
--     the review, the timeline, handovers and the verification code work the same for all of them.
--   * Approval chains are DATA (workflow_steps), not code: each CCS organization can have its own chain without a new release.
--   * Every send freezes an unchangeable copy of the document (document_versions, with a SHA-256 fingerprint). An approval
--     points at the exact copy that was approved, and the printed document carries a code anyone can verify.
--   * The red-and-green review (reviews): "approve with changes" stores the reviewer's corrected copy; the owner can only
--     confirm that exact copy, never a different one.
--
-- Rules:
--   1. Money is whole centavos (bigint). Never a floating-point number.
--   2. Every row belongs to an organization (org_id). Row level security keeps organizations apart.
--   3. A document's step changes ONLY through act(). Nobody, not even its owner, can write the step directly.
--   4. Nothing is hard-deleted; history (document_events) and frozen copies (document_versions) cannot be changed.
--   5. Totals are calculated by the database (v_budget_vs_actual), never typed in.

-- ================================================================ organizations, people, roles

create table organizations (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),   -- like 'auf-acm'
  name        text not null,
  mandated    boolean not null default false,                          -- the CCS's mandated or non-mandated organizations
  settings    jsonb not null default '{}',                             -- letterhead, logos, CSC addressee, signatory names
  created_at  timestamptz not null default now(),
  archived_at timestamptz
);

create table profiles (                                                -- one row per signed-in person (from Supabase Auth)
  user_id    uuid primary key references auth.users (id),
  full_name  text not null,
  email      text not null check (email ~* '@auf\.edu\.ph$'),           -- the university domain only
  created_at timestamptz not null default now()
);

-- who holds which office in which organization, and for which term. Access settings (task S8) switch "active".
create table memberships (
  id        uuid primary key default gen_random_uuid(),
  org_id    uuid not null references organizations (id),
  user_id   uuid not null references auth.users (id),
  role      text not null check (role in ('treasurer','secretary','president','adviser','officer','org_admin')),
  active    boolean not null default true,
  starts_on date not null default current_date,
  ends_on   date,                                                      -- the end of the term: access stops by itself
  calendar_token uuid not null unique default gen_random_uuid(),       -- the officer's private calendar feed link
  unique (org_id, user_id, role, starts_on)
);
create index memberships_lookup on memberships (user_id, org_id) where active;

-- the college's office (CCS dean's office, student affairs): reads every organization, changes nothing
create table college_admins (user_id uuid primary key references auth.users (id), added_at timestamptz not null default now());

create function has_role(p_org uuid, p_roles text[] default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from memberships m
     where m.org_id = p_org and m.user_id = auth.uid() and m.active
       and m.starts_on <= current_date and (m.ends_on is null or m.ends_on >= current_date)
       and (p_roles is null or m.role = any (p_roles)));
$$;
create function is_college_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from college_admins where user_id = auth.uid());
$$;

-- ================================================================ approval chains, as data

-- each kind of document has an ordered chain. Step 1 is the owner sending it; the last step makes it approved.
-- org_id null is the college default; an organization's own rows replace the default for that kind.
create table workflow_steps (
  id          bigint generated always as identity primary key,
  org_id      uuid references organizations (id),
  doc_kind    text not null check (doc_kind in ('budget_request','liquidation_report','minutes','certificate_batch')),
  seq         int  not null check (seq >= 1),
  actor_role  text not null,                 -- who takes this step
  verb        text not null,                 -- shown in the timeline: Submitted, Signed, Noted, Approved, Recorded
  stage_label text not null,                 -- where the document is while it waits for this step
  external    text,                          -- set when someone outside the hub acts and an officer records it (the CSC)
  unique nulls not distinct (org_id, doc_kind, seq)
);
insert into workflow_steps (org_id, doc_kind, seq, actor_role, verb, stage_label, external) values
  (null, 'budget_request',     1, 'treasurer', 'Submitted', 'Draft',                  null),
  (null, 'budget_request',     2, 'president', 'Signed',    'With the AUF-ACM Chair', null),
  (null, 'budget_request',     3, 'adviser',   'Noted',     'With the Adviser',       null),
  (null, 'budget_request',     4, 'treasurer', 'Approved',  'With the CSC',           'CSC'),
  (null, 'liquidation_report', 1, 'treasurer', 'Submitted', 'Draft',                  null),
  (null, 'liquidation_report', 2, 'president', 'Signed',    'With the AUF-ACM Chair', null),
  (null, 'liquidation_report', 3, 'adviser',   'Noted',     'With the Adviser',       null),
  (null, 'liquidation_report', 4, 'treasurer', 'Approved',  'With the CSC',           'CSC'),
  (null, 'minutes',            1, 'secretary', 'Submitted', 'Draft',                  null),
  (null, 'minutes',            2, 'president', 'Approved',  'With the AUF-ACM Chair', null),
  (null, 'certificate_batch',  1, 'secretary', 'Submitted', 'Draft',                  null),
  (null, 'certificate_batch',  2, 'president', 'Approved',  'With the AUF-ACM Chair', null);

-- the chain that applies to one organization and kind
create function chain(p_org uuid, p_kind text) returns setof workflow_steps
language sql stable security definer set search_path = public as $$
  select * from workflow_steps w
   where w.doc_kind = p_kind
     and w.org_id is not distinct from (select case when exists (select 1 from workflow_steps x where x.org_id = p_org and x.doc_kind = p_kind)
                                                    then p_org end)
   order by w.seq;
$$;

-- ================================================================ events and documents

create table events (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references organizations (id),
  name          text not null,
  event_date    date,
  venue         text,
  budget_due    date,
  academic_year text not null check (academic_year ~ '^\d{4}-\d{4}$'),
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  unique (id, org_id)
);

create table documents (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references organizations (id),
  kind                text not null check (kind in ('budget_request','liquidation_report','minutes','certificate_batch')),
  event_id            uuid,
  source_id           uuid,                    -- a liquidation report points at its budget request
  title               text not null default '',
  step                int  not null default 0, -- how many chain steps are done: 0 is a draft; the chain's length is approved
  flag                text not null default 'none' check (flag in ('none','returned','to_confirm')),
  revision            int  not null default 1, -- goes up when an approved document is reopened
  owner_id            uuid not null references auth.users (id),   -- who prepares and fixes it (handover: task S9)
  draft               jsonb not null default '{}',                -- minutes and certificate wording (money lives in tables)
  lock_version        int  not null default 0,                    -- goes up on every save: a save made on an old copy is refused
  search              tsvector generated always as (to_tsvector('simple', title || ' ' || draft::text)) stored,
  current_version_id  uuid,
  approved_version_id uuid,
  verify_code         text unique,             -- printed on the approved document
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  archived_at         timestamptz,
  unique (id, org_id),
  foreign key (event_id, org_id)  references events (id, org_id),
  foreign key (source_id, org_id) references documents (id, org_id)
);
create unique index one_budget_request_per_event on documents (event_id) where kind = 'budget_request' and archived_at is null;
create index documents_by_org on documents (org_id, kind, step) where archived_at is null;
create index documents_search on documents using gin (search);

-- every send freezes a copy. The copy and its fingerprint can never change.
create table document_versions (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null,
  document_id uuid not null,
  version_no  int  not null,
  purpose     text not null check (purpose in ('sent','proposed')),   -- sent by the owner, or a reviewer's corrected copy
  content     jsonb not null,
  sha256      text not null,
  created_by  uuid references auth.users (id),
  created_at  timestamptz not null default now(),
  unique (document_id, version_no),
  foreign key (document_id, org_id) references documents (id, org_id)
);
alter table documents add foreign key (current_version_id)  references document_versions (id);
alter table documents add foreign key (approved_version_id) references document_versions (id);

-- the history: every move, who made it, on which copy. Append-only.
create table document_events (
  id          bigint generated always as identity primary key,
  org_id      uuid not null,
  document_id uuid not null,
  action      text not null check (action in ('create','submit','unsend','approve','approve_with_changes','return','confirm','reopen','handover')),
  from_step   int, to_step int,
  actor       uuid references auth.users (id),   -- who pressed the button
  on_behalf   text,                              -- 'CSC' when an officer records an outside approval
  credited_to uuid references auth.users (id),   -- whose approval it is (a reviewer's changes are confirmed by the owner)
  version_id  uuid references document_versions (id),
  note        text,
  created_at  timestamptz not null default now(),
  foreign key (document_id, org_id) references documents (id, org_id)
);
create index document_events_by_doc on document_events (document_id, id);

-- the red-and-green review: what a signer marked, and the corrected copy when they approved with changes
create table reviews (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null,
  document_id         uuid not null,
  reviewed_version_id uuid not null references document_versions (id),
  reviewer            uuid not null references auth.users (id),
  reviewer_seq        int  not null,                     -- which chain step the reviewer holds
  outcome             text not null check (outcome in ('returned','changes')),
  marks               jsonb not null default '[]',       -- [{path, action: replace|comment|remove, old, new, note}]
  proposed_version_id uuid references document_versions (id),
  created_at          timestamptz not null default now(),
  resolved_at         timestamptz,
  resolution          text check (resolution in ('confirmed','owner_edits','resent')),
  foreign key (document_id, org_id) references documents (id, org_id),
  check ((outcome = 'changes') = (proposed_version_id is not null))
);

-- ================================================================ the Treasurer's money (tables, so the database can add it up)

create table budget_lines (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null,
  document_id     uuid not null,
  category        text not null,
  notes           text,
  amount_centavos bigint not null check (amount_centavos > 0),
  position        int not null default 0,
  unique (id, org_id),
  foreign key (document_id, org_id) references documents (id, org_id)
);
create table receipts (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null,
  document_id  uuid not null,                       -- the liquidation report
  store        text, invoice_no text, receipt_date date,
  unique (id, org_id),
  foreign key (document_id, org_id) references documents (id, org_id)
);
create table receipt_items (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null,
  receipt_id          uuid not null,
  budget_line_id      uuid,
  particulars         text not null,
  units               numeric(10,2) not null check (units > 0),
  unit_price_centavos bigint not null check (unit_price_centavos >= 0),
  total_centavos      bigint generated always as (round(units * unit_price_centavos)::bigint) stored,
  foreign key (receipt_id, org_id)     references receipts (id, org_id),
  foreign key (budget_line_id, org_id) references budget_lines (id, org_id)
);
-- certificate names as rows: the database itself refuses a name listed twice in a batch (the "Remove repeats" rule)
create table certificate_recipients (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null,
  document_id uuid not null,
  line_no     int  not null,
  full_name   text not null check (btrim(full_name) <> ''),
  award       text,
  foreign key (document_id, org_id) references documents (id, org_id)
);
create unique index recipients_once on certificate_recipients (document_id, upper(regexp_replace(btrim(full_name), '\s+', ' ', 'g')));

-- files in PRIVATE Supabase Storage: path "<org_id>/<document_id>/<name>". Winner IDs are personal data with a delete date.
create table files (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null,
  document_id  uuid not null,
  storage_path text not null unique,
  sensitivity  text not null default 'normal' check (sensitivity in ('normal','personal')),
  delete_after date,
  uploaded_by  uuid references auth.users (id),
  created_at   timestamptz not null default now(),
  foreign key (document_id, org_id) references documents (id, org_id),
  check (sensitivity = 'normal' or delete_after is not null)          -- personal data always has a delete date
);

-- notifications for the inbox badge and the email sender (an Edge Function reads the unsent ones)
create table notifications (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id),
  org_id      uuid not null,
  document_id uuid,
  event_id    uuid,
  reason      text not null,          -- 'your_turn', 'returned', 'to_confirm', 'approved', 'budget_due', 'liquidation_due'
  created_at  timestamptz not null default now(),
  check (document_id is not null or event_id is not null),
  read_at     timestamptz,
  emailed_at  timestamptz
);
create index notifications_unread on notifications (user_id) where read_at is null;

-- ================================================================ locks and append-only rules

create function refuse_change() returns trigger language plpgsql as $$
begin raise exception '% cannot be changed or deleted', tg_table_name; end $$;
create trigger history_is_permanent  before update or delete on document_events   for each row execute function refuse_change();
create trigger versions_are_permanent before update or delete on document_versions for each row execute function refuse_change();

-- content can change only while its document is a draft (or returned); act() itself may write while it confirms changes
create function content_locked() returns trigger language plpgsql as $$
declare d uuid := coalesce(to_jsonb(new) ->> 'document_id', to_jsonb(old) ->> 'document_id')::uuid; s int;
begin
  if tg_table_name = 'receipt_items' then
    select document_id into d from receipts where id = coalesce(new.receipt_id, old.receipt_id);
  end if;
  if current_setting('hub.materializing', true) = 'on' then return coalesce(new, old); end if;
  select step into s from documents where id = d;
  if s > 0 then raise exception 'This document has been sent and cannot be edited. Unsend it or wait for it to come back.' using errcode = 'check_violation'; end if;
  return coalesce(new, old);
end $$;
create trigger lines_locked      before insert or update or delete on budget_lines           for each row execute function content_locked();
create trigger receipts_locked   before insert or update or delete on receipts               for each row execute function content_locked();
create trigger items_locked      before insert or update or delete on receipt_items          for each row execute function content_locked();
create trigger names_locked      before insert or update or delete on certificate_recipients for each row execute function content_locked();

create function draft_locked() returns trigger language plpgsql as $$
begin
  if current_setting('hub.materializing', true) = 'on' then return new; end if;
  if (new.draft is distinct from old.draft or new.title is distinct from old.title) and old.step > 0 then
    raise exception 'This document has been sent and cannot be edited.' using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  if new.draft is distinct from old.draft or new.title is distinct from old.title then new.lock_version := old.lock_version + 1; end if;
  return new;
end $$;
create trigger documents_draft_locked before update on documents for each row execute function draft_locked();

-- ================================================================ freezing a copy, and putting a corrected copy back

-- the document as one JSON value: wording from "draft", money and names from their tables
create function snapshot(p_doc uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('kind', d.kind, 'title', d.title, 'revision', d.revision, 'draft', d.draft,
    'lines',      coalesce((select jsonb_agg(jsonb_build_object('category', l.category, 'notes', l.notes, 'amount_centavos', l.amount_centavos) order by l.position, l.id)
                              from budget_lines l where l.document_id = d.id), '[]'),
    'recipients', coalesce((select jsonb_agg(jsonb_build_object('full_name', r.full_name, 'award', r.award) order by r.line_no)
                              from certificate_recipients r where r.document_id = d.id), '[]'))
  from documents d where d.id = p_doc;
$$;
create function sha(p jsonb) returns text language sql immutable as $$ select encode(sha256(convert_to(p::text, 'UTF8')), 'hex') $$;

create function freeze(p_doc uuid, p_content jsonb, p_purpose text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid; n int; o uuid;
begin
  select org_id into o from documents where id = p_doc;
  select coalesce(max(version_no), 0) + 1 into n from document_versions where document_id = p_doc;
  insert into document_versions (org_id, document_id, version_no, purpose, content, sha256, created_by)
  values (o, p_doc, n, p_purpose, p_content, sha(p_content), auth.uid()) returning id into v;
  return v;
end $$;

-- writes a frozen copy back into the document (when the owner confirms a reviewer's changes)
create function materialize(p_doc uuid, p_content jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  perform set_config('hub.materializing', 'on', true);
  select org_id into o from documents where id = p_doc;
  update documents set draft = p_content -> 'draft', title = p_content ->> 'title' where id = p_doc;
  delete from budget_lines where document_id = p_doc;
  insert into budget_lines (org_id, document_id, category, notes, amount_centavos, position)
  select o, p_doc, x ->> 'category', x ->> 'notes', (x ->> 'amount_centavos')::bigint, (ord - 1)::int
    from jsonb_array_elements(p_content -> 'lines') with ordinality as t(x, ord);
  delete from certificate_recipients where document_id = p_doc;
  insert into certificate_recipients (org_id, document_id, line_no, full_name, award)
  select o, p_doc, ord::int, x ->> 'full_name', x ->> 'award'
    from jsonb_array_elements(p_content -> 'recipients') with ordinality as t(x, ord);
  perform set_config('hub.materializing', 'off', true);
end $$;

-- ================================================================ the only way to move a document: act()

create function act(p_doc uuid, p_action text, p_note text default null, p_marks jsonb default null, p_proposed jsonb default null, p_to uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  d documents; n int; nxt workflow_steps; first_owner workflow_steps; v uuid; r reviews; to_step int;
begin
  select * into d from documents where id = p_doc for update;
  if d.id is null then raise exception 'Document not found'; end if;
  select count(*) into n from chain(d.org_id, d.kind);
  select * into first_owner from chain(d.org_id, d.kind) where seq = 1;
  select * into nxt from chain(d.org_id, d.kind) where seq = d.step + 1;        -- the step it waits for (null when approved)
  if d.archived_at is not null then raise exception 'This document is archived'; end if;

  -- the owner: send, unsend, confirm a reviewer's changes, reopen, hand over
  if p_action in ('submit','unsend','confirm','reopen','handover') then
    if not (d.owner_id = auth.uid() and has_role(d.org_id, array[first_owner.actor_role]))
       and not (p_action in ('reopen','handover') and has_role(d.org_id, array['org_admin'])) then
      raise exception 'Only the % who owns this document may %', first_owner.actor_role, p_action using errcode = 'insufficient_privilege';
    end if;
  -- a signer: approve, approve with changes, return. Only the role of the step it waits for, and never the owner's own step
  elsif p_action in ('approve','approve_with_changes','return') then
    if d.step = 0 or nxt.seq is null or d.flag <> 'none' or not has_role(d.org_id, array[nxt.actor_role]) then
      raise exception 'It is not your turn to % this document', replace(p_action, '_', ' ') using errcode = 'insufficient_privilege';
    end if;
  else
    raise exception 'Unknown action "%"', p_action;
  end if;

  if p_action = 'submit' then
    if d.step <> 0 then raise exception 'It has already been sent'; end if;
    v := freeze(d.id, snapshot(d.id), 'sent');
    update reviews set resolved_at = now(), resolution = 'resent' where document_id = d.id and resolved_at is null;
    update documents set step = 1, flag = 'none', current_version_id = v where id = d.id;
    to_step := 1;
  elsif p_action = 'unsend' then
    if d.step <> 1 or d.flag <> 'none' then raise exception 'Only a document still waiting for its first signer can be unsent'; end if;
    update documents set step = 0 where id = d.id; to_step := 0;
  elsif p_action = 'approve' then
    to_step := d.step + 1;
    update documents set step = to_step,
      approved_version_id = case when to_step = n then current_version_id end,
      verify_code = case when to_step = n then upper(substr(sha(snapshot(d.id) || jsonb_build_object('at', now())), 1, 10)) end
     where id = d.id;
  elsif p_action = 'approve_with_changes' then
    if p_proposed is null then raise exception 'Approving with changes needs the corrected document'; end if;
    v := freeze(d.id, p_proposed, 'proposed');
    insert into reviews (org_id, document_id, reviewed_version_id, reviewer, reviewer_seq, outcome, marks, proposed_version_id)
    values (d.org_id, d.id, d.current_version_id, auth.uid(), nxt.seq, 'changes', coalesce(p_marks, '[]'), v);
    update documents set flag = 'to_confirm' where id = d.id; to_step := d.step;
  elsif p_action = 'return' then
    if coalesce(btrim(p_note), '') = '' and coalesce(jsonb_array_length(p_marks), 0) = 0 then raise exception 'Say why it is going back'; end if;
    insert into reviews (org_id, document_id, reviewed_version_id, reviewer, reviewer_seq, outcome, marks)
    values (d.org_id, d.id, d.current_version_id, auth.uid(), nxt.seq, 'returned', coalesce(p_marks, '[]'));
    update documents set step = 0, flag = 'returned' where id = d.id; to_step := 0;
  elsif p_action = 'confirm' then
    select * into r from reviews where document_id = d.id and resolved_at is null and outcome = 'changes' order by created_at desc limit 1;
    if d.flag <> 'to_confirm' or r.id is null then raise exception 'There are no changes waiting for you'; end if;
    perform materialize(d.id, (select content from document_versions where id = r.proposed_version_id));
    update reviews set resolved_at = now(), resolution = 'confirmed' where id = r.id;
    -- the first signer's changes count as their approval. A later signer's changes mean the earlier signers must sign again.
    to_step := case when r.reviewer_seq = 2 then 2 else 1 end;
    if to_step = n then
      update documents set flag = 'none', step = to_step, current_version_id = r.proposed_version_id, approved_version_id = r.proposed_version_id,
             verify_code = upper(substr(sha(snapshot(d.id) || jsonb_build_object('at', now())), 1, 10)) where id = d.id;
    else
      update documents set flag = 'none', step = to_step, current_version_id = r.proposed_version_id where id = d.id;
    end if;
    insert into document_events (org_id, document_id, action, from_step, to_step, actor, credited_to, version_id, note)
    values (d.org_id, d.id, 'confirm', d.step, to_step, auth.uid(), r.reviewer, r.proposed_version_id, 'Changes confirmed by the owner');
    return;
  elsif p_action = 'reopen' then
    if d.step <> n then raise exception 'Only an approved document can be reopened'; end if;
    if coalesce(btrim(p_note), '') = '' then raise exception 'Reopening an approved document needs a reason'; end if;
    update documents set step = 0, flag = 'none', revision = revision + 1, approved_version_id = null, verify_code = null where id = d.id;
    to_step := 0;
  elsif p_action = 'handover' then
    if p_to is null or not exists (select 1 from memberships m where m.org_id = d.org_id and m.user_id = p_to and m.active and m.starts_on <= current_date and (m.ends_on is null or m.ends_on >= current_date) and m.role = first_owner.actor_role) then
      raise exception 'Hand it to an active % of this organization', first_owner.actor_role;
    end if;
    update documents set owner_id = p_to where id = d.id; to_step := d.step;
  end if;

  insert into document_events (org_id, document_id, action, from_step, to_step, actor, on_behalf, credited_to, version_id, note)
  values (d.org_id, d.id, p_action, d.step, to_step, auth.uid(),
          case when p_action = 'approve' then nxt.external end, auth.uid(),
          (select current_version_id from documents where id = d.id), p_note);
end $$;

-- who gets told: the role whose turn it is, or the owner when it comes back or waits for a confirmation
create function notify_after_event() returns trigger language plpgsql security definer set search_path = public as $$
declare d documents; nxt workflow_steps;
begin
  select * into d from documents where id = new.document_id;
  select * into nxt from chain(d.org_id, d.kind) where seq = d.step + 1;
  if d.flag in ('returned','to_confirm') then
    insert into notifications (user_id, org_id, document_id, reason) values (d.owner_id, d.org_id, d.id, d.flag);
  elsif d.step > 0 and nxt.seq is not null and nxt.external is null then
    insert into notifications (user_id, org_id, document_id, reason)
    select m.user_id, d.org_id, d.id, 'your_turn' from memberships m
     where m.org_id = d.org_id and m.role = nxt.actor_role and m.active and m.starts_on <= current_date and (m.ends_on is null or m.ends_on >= current_date);
  elsif nxt.seq is null then
    insert into notifications (user_id, org_id, document_id, reason) values (d.owner_id, d.org_id, d.id, 'approved');
  end if;
  return null;
end $$;
create trigger notify after insert on document_events for each row
  when (new.action in ('submit','approve','approve_with_changes','return','confirm')) execute function notify_after_event();

-- ================================================================ what the screens read

-- the Inbox: documents waiting on me (my role's turn), and mine that came back or wait for my confirmation
create view v_inbox with (security_invoker = true) as
select d.id, d.org_id, d.kind, d.title, d.step, d.flag, d.updated_at,
       case when d.owner_id = auth.uid() and d.flag = 'returned'   then 'returned_to_you'
            when d.owner_id = auth.uid() and d.flag = 'to_confirm' then 'confirm_changes'
            else 'your_turn' end as reason,
       w.stage_label
  from documents d
  left join lateral (select * from chain(d.org_id, d.kind) c where c.seq = d.step + 1) w on true
 where d.archived_at is null
   and ((d.owner_id = auth.uid() and d.flag in ('returned','to_confirm'))
     or (d.step > 0 and d.flag = 'none' and w.seq is not null and has_role(d.org_id, array[w.actor_role])));

-- the Budget Tracker: allotted, actual and excess, calculated (never typed)
create view v_budget_vs_actual with (security_invoker = true) as
select br.id as request_id, br.org_id, br.event_id,
       coalesce((select sum(amount_centavos) from budget_lines l where l.document_id = br.id), 0) as allotted_centavos,
       coalesce((select sum(ri.total_centavos) from documents lr join receipts rc on rc.document_id = lr.id join receipt_items ri on ri.receipt_id = rc.id
                  where lr.source_id = br.id and lr.archived_at is null), 0) as actual_centavos
  from documents br where br.kind = 'budget_request' and br.archived_at is null;

-- anyone (even signed out) can check a printed code: which organization, which document, approved when, fingerprint
create function verify_document(p_code text) returns table (organization text, kind text, title text, approved_at timestamptz, fingerprint text)
language sql stable security definer set search_path = public as $$
  select o.name, d.kind, d.title,
         (select max(e.created_at) from document_events e where e.document_id = d.id and e.to_step > 0), v.sha256
    from documents d join organizations o on o.id = d.org_id join document_versions v on v.id = d.approved_version_id
   where d.verify_code = upper(btrim(p_code)) and d.archived_at is null;
$$;

-- ================================================================ the rest of the platform: jobs, reminders, search, analytics, calendar
-- Everything below runs inside the same database. No extra server, queue service or cache to pay for or look after.

-- A transactional outbox. A job is written in the SAME transaction as the change that causes it, so an approval can never
-- happen without its email being queued, and a failed send is retried (with growing waits) instead of lost.
-- On Supabase, pg_cron calls an Edge Function every minute; the function claims jobs, does them, and reports back.
-- (Supabase Queues, built on pgmq, can replace this table later; the pattern stays the same.)
create table outbox (
  id           bigint generated always as identity primary key,
  topic        text not null check (topic in ('email','archive_pdf','digest')),
  payload      jsonb not null,
  attempts     int  not null default 0,
  run_after    timestamptz not null default now(),
  locked_until timestamptz,
  done_at      timestamptz,
  last_error   text,
  created_at   timestamptz not null default now()
);
create index outbox_ready on outbox (topic, run_after) where done_at is null;

create function queue_email() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into outbox (topic, payload) values ('email', jsonb_build_object('notification_id', new.id));
  return null;
end $$;
create trigger email_each_notification after insert on notifications for each row execute function queue_email();

-- the worker takes up to p_limit ready jobs. SKIP LOCKED lets two workers run at once without taking the same job.
create function claim_jobs(p_topic text, p_limit int default 10) returns setof outbox
language sql security definer set search_path = public as $$
  update outbox set attempts = attempts + 1, locked_until = now() + interval '2 minutes'
   where id in (select id from outbox
                 where topic = p_topic and done_at is null and attempts < 5 and run_after <= now()
                   and (locked_until is null or locked_until < now())
                 order by id for update skip locked limit p_limit)
  returning *;
$$;
-- the worker reports back: done, or failed (retry after 2, 4, 8, 16 minutes; after 5 tries it waits for a person)
create function finish_job(p_id bigint, p_error text default null) returns void
language plpgsql security definer set search_path = public as $$
declare j outbox;
begin
  select * into j from outbox where id = p_id for update;
  if p_error is null then
    update outbox set done_at = now(), locked_until = null where id = p_id;
    if j.topic = 'email' then update notifications set emailed_at = now() where id = (j.payload ->> 'notification_id')::bigint; end if;
  else
    update outbox set last_error = p_error, locked_until = null, run_after = now() + make_interval(mins => power(2, j.attempts)::int) where id = p_id;
  end if;
end $$;

-- Reminders, run every morning by pg_cron: a budget request due within 2 days and not yet sent, and a liquidation report
-- due the day after the event and not yet sent. Each reminder goes out once per event and day.
create function send_due_reminders(p_today date default (now() at time zone 'Asia/Manila')::date) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with due as (
    select e.org_id, e.id as event_id, 'budget_due' as reason from events e
     where e.archived_at is null and e.budget_due between p_today and p_today + 2
       and not exists (select 1 from documents d where d.event_id = e.id and d.kind = 'budget_request' and d.step > 0)
    union all
    select e.org_id, e.id, 'liquidation_due' from events e
     where e.archived_at is null and e.event_date + 1 = p_today
       and not exists (select 1 from documents d where d.event_id = e.id and d.kind = 'liquidation_report' and d.step > 0)
  ), ins as (
    insert into notifications (user_id, org_id, event_id, reason)
    select m.user_id, due.org_id, due.event_id, due.reason from due
      join memberships m on m.org_id = due.org_id and m.role = 'treasurer' and m.active and m.starts_on <= current_date and (m.ends_on is null or m.ends_on >= current_date)
     where not exists (select 1 from notifications x where x.user_id = m.user_id and x.event_id = due.event_id and x.reason = due.reason
                          and (x.created_at at time zone 'Asia/Manila')::date = p_today)
    returning 1)
  select count(*) into n from ins;
  return n;
end $$;

-- Personal files past their delete date: the nightly job removes the records and hands back the storage paths to delete.
create function purge_expired_files(p_today date default current_date) returns setof text
language sql security definer set search_path = public as $$
  delete from files where sensitivity = 'personal' and delete_after < p_today returning storage_path;
$$;

-- Search across every year: titles and wording, for the organizations the person belongs to (row level security applies).
create function search_documents(p_query text) returns table (id uuid, org_id uuid, kind text, title text, step int, rank real)
language sql stable security invoker set search_path = public as $$
  select d.id, d.org_id, d.kind, d.title, d.step, ts_rank(d.search, q)
    from documents d, websearch_to_tsquery('simple', p_query) q
   where d.search @@ q and d.archived_at is null
   order by 6 desc, d.updated_at desc limit 50;
$$;

-- Where approvals wait: the median hours each step takes, per organization and kind. The college office sees every
-- organization's, so a slow step (an Adviser away, a CSC backlog) shows up as a number, not a complaint.
create view v_turnaround with (security_invoker = true) as
select org_id, kind, waiting_for_step, count(*) as moves,
       round((percentile_cont(0.5) within group (order by hours))::numeric, 1) as median_hours
  from (select e.org_id, d.kind, e.to_step + 1 as waiting_for_step,
               extract(epoch from (lead(e.created_at) over w - e.created_at)) / 3600 as hours,
               lead(e.action) over w as next_action
          from document_events e join documents d on d.id = e.document_id
        window w as (partition by e.document_id order by e.id)) t
 where hours is not null and next_action in ('approve','approve_with_changes','return')
 group by org_id, kind, waiting_for_step;

-- A private calendar feed per officer: events, budget due dates and liquidation due dates. An Edge Function turns these
-- rows into an .ics file; the officer subscribes once in Google Calendar. The link stops working when the term ends.
create function calendar_feed(p_token uuid) returns table (uid text, title text, starts date)
language sql stable security definer set search_path = public as $$
  with me as (select m.org_id from memberships m
               where m.calendar_token = p_token and m.active and m.starts_on <= current_date and (m.ends_on is null or m.ends_on >= current_date))
  select e.id || '-event', e.name, e.event_date from events e join me on me.org_id = e.org_id where e.event_date is not null and e.archived_at is null
  union all
  select e.id || '-budget', 'Budget request due: ' || e.name, e.budget_due from events e join me on me.org_id = e.org_id where e.budget_due is not null and e.archived_at is null
  union all
  select e.id || '-liquidation', 'Liquidation report due: ' || e.name, e.event_date + 1 from events e join me on me.org_id = e.org_id where e.event_date is not null and e.archived_at is null;
$$;

-- each officer sees only their own calendar links
create function my_calendar_links() returns table (org_id uuid, role text, calendar_token uuid)
language sql stable security definer set search_path = public as $$
  select org_id, role, calendar_token from memberships where user_id = auth.uid() and active;
$$;

alter table outbox enable row level security;   -- no policies: only the server's workers (service role) touch it

-- ================================================================ row level security

alter table organizations          enable row level security;
alter table profiles               enable row level security;
alter table memberships            enable row level security;
alter table college_admins         enable row level security;
alter table workflow_steps         enable row level security;
alter table events                 enable row level security;
alter table documents              enable row level security;
alter table document_versions      enable row level security;
alter table document_events        enable row level security;
alter table reviews                enable row level security;
alter table budget_lines           enable row level security;
alter table receipts               enable row level security;
alter table receipt_items          enable row level security;
alter table certificate_recipients enable row level security;
alter table files                  enable row level security;
alter table notifications          enable row level security;

-- reading: members of the organization, and the college office (read-only)
create policy read_org      on organizations          for select using (has_role(id) or is_college_admin());
create policy read_self     on profiles               for select using (user_id = auth.uid() or exists (select 1 from memberships a join memberships b on a.org_id = b.org_id where a.user_id = auth.uid() and b.user_id = profiles.user_id) or is_college_admin());
create policy read_members  on memberships            for select using (user_id = auth.uid() or has_role(org_id) or is_college_admin());
create policy read_chain    on workflow_steps         for select using (org_id is null or has_role(org_id) or is_college_admin());
create policy read_events   on events                 for select using (has_role(org_id) or is_college_admin());
create policy read_docs     on documents              for select using (has_role(org_id) or is_college_admin());
create policy read_versions on document_versions      for select using (has_role(org_id) or is_college_admin());
create policy read_history  on document_events        for select using (has_role(org_id) or is_college_admin());
create policy read_reviews  on reviews                for select using (has_role(org_id) or is_college_admin());
create policy read_lines    on budget_lines           for select using (has_role(org_id) or is_college_admin());
create policy read_receipts on receipts               for select using (has_role(org_id) or is_college_admin());
create policy read_items    on receipt_items          for select using (has_role(org_id) or is_college_admin());
create policy read_names    on certificate_recipients for select using (has_role(org_id) or is_college_admin());
-- personal files (winner IDs): only the Treasurer and the signers, not every member, and not the college office
create policy read_files    on files                  for select using (case when sensitivity = 'personal' then has_role(org_id, array['treasurer','president','adviser']) else has_role(org_id) or is_college_admin() end);
create policy read_mine     on notifications          for select using (user_id = auth.uid());
create policy mark_read     on notifications          for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- writing: only officers of that organization; the right owner role for each kind; the org admin manages offices
create policy write_members on memberships for all using (has_role(org_id, array['org_admin','adviser'])) with check (has_role(org_id, array['org_admin','adviser']));
create policy write_events  on events      for all using (has_role(org_id, array['treasurer','secretary','officer','org_admin'])) with check (has_role(org_id, array['treasurer','secretary','officer','org_admin']));
create policy create_doc    on documents   for insert with check (owner_id = auth.uid() and step = 0 and flag = 'none'
                                             and has_role(org_id, array[case when kind in ('budget_request','liquidation_report') then 'treasurer' else 'secretary' end]));
create policy edit_doc      on documents   for update using (owner_id = auth.uid() and step = 0) with check (owner_id = auth.uid());
create policy write_lines   on budget_lines           for all using (exists (select 1 from documents d where d.id = document_id and d.owner_id = auth.uid())) with check (has_role(org_id, array['treasurer']));
create policy write_rcpts   on receipts               for all using (exists (select 1 from documents d where d.id = document_id and d.owner_id = auth.uid())) with check (has_role(org_id, array['treasurer']));
create policy write_items   on receipt_items          for all using (has_role(org_id, array['treasurer'])) with check (has_role(org_id, array['treasurer']));
create policy write_names   on certificate_recipients for all using (exists (select 1 from documents d where d.id = document_id and d.owner_id = auth.uid())) with check (has_role(org_id, array['secretary']));
create policy write_files   on files                  for insert with check (has_role(org_id) and uploaded_by = auth.uid());

-- ================================================================ privileges: be explicit, grant only what is needed

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant select (id, org_id, user_id, role, active, starts_on, ends_on) on memberships to authenticated;   -- not calendar_token
grant select on organizations, profiles, workflow_steps, events, documents, document_versions, document_events,
                reviews, budget_lines, receipts, receipt_items, certificate_recipients, files, notifications,
                v_inbox, v_budget_vs_actual to authenticated;
grant insert, update, delete on memberships, events, budget_lines, receipts, receipt_items, certificate_recipients to authenticated;
grant insert (org_id, kind, event_id, source_id, title, owner_id, draft) on documents to authenticated;   -- step, flag, versions: never
grant update (title, draft, event_id) on documents to authenticated;
grant insert on files to authenticated;
grant update (read_at) on notifications to authenticated;
grant execute on function act(uuid, text, text, jsonb, jsonb, uuid), has_role(uuid, text[]), is_college_admin(), chain(uuid, text), snapshot(uuid) to authenticated;
grant execute on function verify_document(text) to anon, authenticated;     -- the public verification page
grant select on v_turnaround to authenticated;
grant execute on function my_calendar_links() to authenticated;
grant execute on function search_documents(text) to authenticated;
-- the outbox, reminders, purge and calendar run only on the server (the service role), never from the website:
-- claim_jobs, finish_job, send_due_reminders, purge_expired_files and calendar_feed are not granted to anon or authenticated
-- the view's helpers run for the signed-in user only through act() and the views; freeze() and materialize() are not callable
