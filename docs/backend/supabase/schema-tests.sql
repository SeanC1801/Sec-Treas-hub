-- Tests for schema-sketch.sql (version 2), for a LOCAL scratch PostgreSQL (16 or newer). Never run this on a real project.
--
--   createdb hub_test
--   psql -v ON_ERROR_STOP=1 -q -d hub_test -f schema-tests.sql
--
-- Run it from this folder. It starts with a stand-in for Supabase's sign-in (auth.users, auth.uid(), the "anon" and
-- "authenticated" roles), loads the sketch, then walks every document through its chain with made-up people.
-- A real Supabase project must be tested again: its defaults and grants differ from this stand-in.

\set ON_ERROR_STOP on
drop schema if exists public cascade;
create schema public;
drop schema if exists auth cascade;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon')          then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;

-- stand-in for Supabase Auth
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

\i schema-sketch.sql

-- test helpers (owned by the test runner, open to the test roles)
create table test_results (n serial primary key, label text, ok boolean, detail text);
grant all on test_results to anon, authenticated;
grant usage on sequence test_results_n_seq to anon, authenticated;
create function t_login(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(u::text, ''), false); end $$;
create function t_ok(p_label text, p_cond boolean) returns void language plpgsql as $$
begin insert into test_results (label, ok) values (p_label, coalesce(p_cond, false)); end $$;
-- the statement must FAIL, and the error message must contain the given text
create function t_fails(p_label text, p_stmt text, p_text text) returns void language plpgsql as $$
declare msg text;
begin
  begin
    execute p_stmt;
    insert into test_results (label, ok, detail) values (p_label, false, 'it did not fail');
  exception when others then
    msg := sqlerrm;
    insert into test_results (label, ok, detail)
    values (p_label, position(lower(p_text) in lower(msg)) > 0, case when position(lower(p_text) in lower(msg)) > 0 then null else msg end);
  end;
end $$;
grant execute on function t_login(uuid), t_ok(text, boolean), t_fails(text, text, text) to anon, authenticated;

-- made-up people
\set orgA '''a0000000-0000-0000-0000-000000000001'''
\set orgB '''a0000000-0000-0000-0000-000000000002'''
\set tre  '''b0000000-0000-0000-0000-000000000001'''
\set pre  '''b0000000-0000-0000-0000-000000000002'''
\set adv  '''b0000000-0000-0000-0000-000000000003'''
\set sec  '''b0000000-0000-0000-0000-000000000004'''
\set out  '''b0000000-0000-0000-0000-000000000005'''
\set ccs  '''b0000000-0000-0000-0000-000000000006'''
\set old  '''b0000000-0000-0000-0000-000000000007'''
\set tr2  '''b0000000-0000-0000-0000-000000000008'''
\set mem  '''b0000000-0000-0000-0000-000000000009'''
\set advB '''b0000000-0000-0000-0000-000000000010'''
\set secB '''b0000000-0000-0000-0000-000000000011'''
insert into organizations (id, slug, name) values (:orgA, 'auf-acm', 'AUF-ACM Student Chapter'), (:orgB, 'other-org', 'Another CCS organization');
insert into auth.users (id, email) select x::uuid, 'person@auf.edu.ph' from unnest(array[:tre, :pre, :adv, :sec, :out, :ccs, :old, :tr2, :mem, :advB, :secB]) x;
insert into memberships (org_id, user_id, role) values
  (:orgA, :tre, 'treasurer'), (:orgA, :pre, 'president'), (:orgA, :adv, 'adviser'), (:orgA, :sec, 'secretary'),
  (:orgA, :tr2, 'treasurer'), (:orgA, :mem, 'officer'),
  (:orgB, :out, 'treasurer'), (:orgB, :advB, 'adviser'), (:orgB, :secB, 'secretary');
insert into memberships (org_id, user_id, role, starts_on, ends_on) values (:orgA, :old, 'treasurer', '2025-06-01', '2026-05-31');  -- last year's term
insert into college_admins (user_id) values (:ccs);

-- ============================================================ a Budget Request through the whole Treasurer chain
set role authenticated;
select t_login(:tre);
insert into events (org_id, name, event_date, academic_year) values (:orgA, 'Code in the Dark', '2026-09-28', '2026-2027') returning id as ev \gset
insert into documents (org_id, kind, event_id, title, owner_id) values (:orgA, 'budget_request', :'ev', 'Code in the Dark', :tre) returning id as br \gset
insert into budget_lines (org_id, document_id, category, amount_centavos, position) values
  (:orgA, :'br', 'Food/Refreshments/Materials', 100000, 0), (:orgA, :'br', 'Cash Prizes', 100000, 1);
select t_ok('the tracker adds up the lines: P2,000.00', (select allotted_centavos from v_budget_vs_actual where request_id = :'br') = 200000);
select t_fails('a zero or negative amount is refused', format('insert into budget_lines (org_id, document_id, category, amount_centavos) values (%L, %L, %L, 0)', :orgA, :'br', 'x'), 'check constraint');
select t_fails('nobody writes the step by hand', format('update documents set step = 4 where id = %L', :'br'), 'permission denied');
select t_fails('a document cannot start approved', format('insert into documents (org_id, kind, title, owner_id, step) values (%L, %L, %L, %L, 4)', :orgA, 'budget_request', 'x', :tre), 'permission denied');
select t_fails('a second budget request for the same event is refused', format('insert into documents (org_id, kind, event_id, owner_id) values (%L, %L, %L, %L)', :orgA, 'budget_request', :'ev', :tre), 'duplicate key');

select t_login(:sec);
select t_fails('the Secretary cannot start a budget request', format('insert into documents (org_id, kind, title, owner_id) values (%L, %L, %L, %L)', :orgA, 'budget_request', 'x', :sec), 'row-level security');
select t_fails('the Secretary cannot send the Treasurer''s document', format('select act(%L, %L)', :'br', 'submit'), 'only the treasurer');

select t_login(:tre);
select act(:'br', 'submit');
select t_ok('sending freezes copy 1 with a fingerprint', (select version_no = 1 and length(sha256) = 64 from document_versions where document_id = :'br'));
select t_ok('the frozen copy holds the amounts', (select (content -> 'lines' -> 0 ->> 'amount_centavos')::bigint = 100000 from document_versions where document_id = :'br'));
select t_fails('a sent document''s lines are locked', format('update budget_lines set amount_centavos = 1 where document_id = %L', :'br'), 'cannot be edited');
update documents set title = 'Changed after sending' where id = :'br';   -- row level security matches no row once it is sent
select t_ok('a sent document''s title is locked', (select title = 'Code in the Dark' from documents where id = :'br'));

select t_login(:adv);
select t_fails('the Adviser cannot act before the Chair', format('select act(%L, %L)', :'br', 'approve'), 'not your turn');
select t_login(:pre);
select t_ok('the Chair''s inbox shows it', (select reason = 'your_turn' and stage_label = 'With the AUF-ACM Chair' from v_inbox where id = :'br'));
select t_ok('the Chair was notified', (select count(*) = 1 from notifications where document_id = :'br' and reason = 'your_turn'));
select act(:'br', 'approve');
select t_ok('the Chair signs: step 2', (select step = 2 from documents where id = :'br'));

-- the Adviser corrects an amount and approves with changes
select t_login(:adv);
select act(:'br', 'approve_with_changes', null,
  '[{"path":"line:1.amount","action":"replace","old":100000,"new":90000}]',
  jsonb_set(snapshot(:'br'), '{lines,1,amount_centavos}', '90000'));
select t_ok('approving with changes waits for the owner', (select flag = 'to_confirm' and step = 2 from documents where id = :'br'));
select t_ok('the corrected copy is frozen as copy 2', (select purpose = 'proposed' from document_versions where document_id = :'br' and version_no = 2));
select t_login(:pre);
select t_fails('nobody else can act while changes wait', format('select act(%L, %L)', :'br', 'approve'), 'not your turn');
select t_login(:tre);
select t_ok('the owner''s inbox asks to confirm', (select reason = 'confirm_changes' from v_inbox where id = :'br'));
select act(:'br', 'confirm');
select t_ok('confirming puts the corrected amount in the tables', (select sum(amount_centavos) = 190000 from budget_lines where document_id = :'br'));
select t_ok('a later signer''s changes send it back to the Chair (step 1)', (select step = 1 and flag = 'none' from documents where id = :'br'));
select t_ok('the confirmation is credited to the Adviser', (select credited_to = :adv from document_events where document_id = :'br' and action = 'confirm'));

select t_login(:pre); select act(:'br', 'approve');
select t_login(:adv); select act(:'br', 'approve');
select t_login(:tre); select act(:'br', 'approve', 'CSC approved on paper');
select t_ok('recording the CSC makes it approved (step 4)', (select step = 4 and approved_version_id is not null and verify_code is not null from documents where id = :'br'));
select t_ok('the CSC step is recorded on its behalf', (select on_behalf = 'CSC' from document_events where document_id = :'br' and to_step = 4));
select verify_code as code from documents where id = :'br' \gset
select v.sha256 as fp from document_versions v join documents d on d.approved_version_id = v.id where d.id = :'br' \gset

-- the public verification page
set role anon; select t_login(null);
select t_ok('signed out, a printed code checks out', (select organization = 'AUF-ACM Student Chapter' and kind = 'budget_request' from verify_document(:'code')));
select t_ok('the fingerprint matches the approved copy', (select fingerprint from verify_document(lower(:'code'))) = :'fp');
select t_ok('a wrong code shows nothing', (select count(*) = 0 from verify_document('NOTACODE00')));
select t_fails('signed out, documents are not readable', 'select count(*) from documents', 'permission denied');

-- history and frozen copies cannot change, not even for the table owner
reset role;
select t_fails('history cannot be deleted', format('delete from document_events where document_id = %L', :'br'), 'cannot be changed');
select t_fails('a frozen copy cannot be edited', format('update document_versions set content = %L where document_id = %L', '{}', :'br'), 'cannot be changed');

-- reopening an approved document
set role authenticated; select t_login(:tre);
select t_fails('reopening needs a reason', format('select act(%L, %L)', :'br', 'reopen'), 'needs a reason');
select act(:'br', 'reopen', 'The CSC cut the prizes');
select t_ok('reopening: draft again, revision 2, no code', (select step = 0 and revision = 2 and verify_code is null from documents where id = :'br'));
select t_ok('the old code no longer checks out', (select count(*) = 0 from verify_document(:'code')));

-- handing it over to the other Treasurer (task S9)
select t_fails('it cannot go to someone who is not a Treasurer', format('select act(%L, %L, null, null, null, %L)', :'br', 'handover', :sec), 'hand it to an active treasurer');
select act(:'br', 'handover', null, null, null, :tr2);
select t_ok('the other Treasurer owns it now', (select owner_id = :tr2 from documents where id = :'br'));
select t_fails('the old owner cannot send it any more', format('select act(%L, %L)', :'br', 'submit'), 'only the treasurer');

-- ============================================================ Minutes: the Secretary and the AUF-ACM Chair only
select t_login(:sec);
insert into documents (org_id, kind, title, owner_id, draft) values (:orgA, 'minutes', 'Meeting, Dec 14, 2026', :sec,
  '{"date":"2026-12-14","location":"EYA-CLI Laboratory","present":["LAUREN","TRIZY"],"objectives":["Plan the judging","Assign the desk"]}') returning id as mn \gset
select act(:'mn', 'submit');
select t_login(:adv);
select t_fails('the Adviser has no step in the minutes', format('select act(%L, %L)', :'mn', 'approve'), 'not your turn');
select t_login(:pre);
select act(:'mn', 'approve_with_changes', null, '[{"path":"m.location","action":"replace","new":"EYA-CLI Laboratory 2"}]',
  jsonb_set(snapshot(:'mn'), '{draft,location}', '"EYA-CLI Laboratory 2"'));
select t_login(:sec); select act(:'mn', 'confirm');
select t_ok('the Chair''s changes are in the minutes', (select draft ->> 'location' = 'EYA-CLI Laboratory 2' from documents where id = :'mn'));
select t_ok('the first signer''s changes count as approval: minutes approved', (select step = 2 and verify_code is not null from documents where id = :'mn'));
select t_ok('the approved copy is the Chair''s corrected copy', (select approved_version_id = current_version_id from documents where id = :'mn'));
select t_ok('the Secretary was told it is approved', (select count(*) = 1 from notifications where document_id = :'mn' and reason = 'approved' and user_id = :sec));

-- ============================================================ Certificates: names, repeats, a return
insert into documents (org_id, kind, title, owner_id, draft) values (:orgA, 'certificate_batch', 'Participation, Hackathon', :sec, '{"type":"participation"}') returning id as ct \gset
insert into certificate_recipients (org_id, document_id, line_no, full_name) values (:orgA, :'ct', 1, 'Juan Dela Cruz'), (:orgA, :'ct', 2, 'Jose Rizall');
select t_fails('a name listed twice is refused (any case, any spacing)', format('insert into certificate_recipients (org_id, document_id, line_no, full_name) values (%L, %L, 3, %L)', :orgA, :'ct', 'JUAN  dela cruz'), 'duplicate key');
select act(:'ct', 'submit');
select t_login(:pre);
select t_fails('returning needs a reason or marks', format('select act(%L, %L)', :'ct', 'return'), 'say why');
select act(:'ct', 'return', 'Check the spelling of line 2', '[{"path":"nm:2.name","action":"comment","note":"Rizal"}]');
select t_login(:sec);
select t_ok('returned: in the Secretary''s inbox', (select reason = 'returned_to_you' from v_inbox where id = :'ct'));
update certificate_recipients set full_name = 'Jose Rizal' where document_id = :'ct' and line_no = 2;
select t_ok('a returned batch can be edited again', (select full_name = 'Jose Rizal' from certificate_recipients where document_id = :'ct' and line_no = 2));
select act(:'ct', 'submit');
select t_ok('sending again closes the review', (select resolution = 'resent' from reviews where document_id = :'ct'));
select t_login(:pre); select act(:'ct', 'approve');
select t_ok('the batch is approved', (select step = 2 from documents where id = :'ct'));

-- ============================================================ who sees what
select t_login(:out);
select t_ok('another organization sees none of these documents', (select count(*) = 0 from documents where org_id = :orgA));
select t_ok('another organization sees no names', (select count(*) = 0 from certificate_recipients));
select t_fails('another organization cannot act on them', format('select act(%L, %L)', :'mn', 'reopen', 'x'), 'only the secretary');
select t_login(:old);
select t_ok('last year''s Treasurer (term over) sees nothing', (select count(*) = 0 from documents));
select t_login(:ccs);
select t_ok('the college office reads every organization', (select count(*) >= 3 from documents));
select t_fails('the college office changes nothing', format('insert into events (org_id, name, academic_year) values (%L, %L, %L)', :orgA, 'x', '2026-2027'), 'row-level security');
select t_login(:pre);
select t_ok('notifications are private to each person', (select bool_and(user_id = :pre) from notifications));

-- personal files (winner IDs) are for the Treasurer and the signers only, and always have a delete date
select t_login(:tre);
insert into documents (org_id, kind, source_id, title, owner_id) values (:orgA, 'liquidation_report', :'br', 'Code in the Dark', :tre) returning id as lr \gset
select t_fails('a personal file must have a delete date', format('insert into files (org_id, document_id, storage_path, sensitivity, uploaded_by) values (%L, %L, %L, %L, %L)', :orgA, :'lr', 'x/y/id1.jpg', 'personal', :tre), 'check constraint');
insert into files (org_id, document_id, storage_path, sensitivity, delete_after, uploaded_by) values (:orgA, :'lr', 'a/lr/winner-id.jpg', 'personal', '2027-06-30', :tre);
select t_login(:mem);
select t_ok('an ordinary officer cannot see a winner''s ID', (select count(*) = 0 from files where sensitivity = 'personal'));
select t_login(:pre);
select t_ok('the Chair can', (select count(*) = 1 from files where sensitivity = 'personal'));

-- ============================================================ an organization with its own chain
reset role;
insert into workflow_steps (org_id, doc_kind, seq, actor_role, verb, stage_label) values
  (:orgB, 'minutes', 1, 'secretary', 'Submitted', 'Draft'), (:orgB, 'minutes', 2, 'adviser', 'Approved', 'With the Adviser');
set role authenticated; select t_login(:secB);
insert into documents (org_id, kind, title, owner_id) values (:orgB, 'minutes', 'Org B meeting', :secB) returning id as mnb \gset
select act(:'mnb', 'submit');
select t_login(:advB);
select t_ok('their chain applies: the Adviser approves their minutes', (select reason = 'your_turn' and stage_label = 'With the Adviser' from v_inbox where id = :'mnb'));
select act(:'mnb', 'approve');
select t_ok('approved in two steps', (select step = 2 from documents where id = :'mnb'));
select t_ok('the college default still applies to AUF-ACM', (select count(*) = 2 from chain(:orgA, 'minutes')));

-- ============================================================ the rest of the platform
-- emails: every notification queues one job, in the same transaction
reset role;
select t_ok('every notification queued exactly one email job', (select count(*) from outbox where topic = 'email') = (select count(*) from notifications));
select id as job from claim_jobs('email', 1) \gset
select t_ok('a claimed job is locked against a second worker', (select count(*) = 0 from claim_jobs('email', 100) where id = :job));
select finish_job(:job);
select t_ok('a sent email marks its notification', (select emailed_at is not null from notifications where id = (select (payload ->> 'notification_id')::bigint from outbox where id = :job)));
select id as job2 from outbox where topic = 'email' and done_at is null and id <> :job order by id limit 1 \gset
select finish_job(:job2, 'mail server down');
select t_ok('a failed email waits and retries later', (select done_at is null and run_after > now() and last_error = 'mail server down' from outbox where id = :job2));
set role authenticated; select t_login(:tre);
select t_fails('the website cannot read the outbox', 'select count(*) from outbox', 'permission denied');
select t_fails('the website cannot claim jobs', 'select * from claim_jobs(''email'')', 'permission denied');

-- two people saving the same draft: the second save, made on an old copy, changes nothing
select t_login(:sec);
insert into documents (org_id, kind, title, owner_id, draft) values (:orgA, 'minutes', 'Officers meeting', :sec, '{"location":"Room 101"}') returning id as m2, lock_version as v0 \gset
update documents set draft = '{"location":"Room 102"}' where id = :'m2' and lock_version = :v0;
update documents set draft = '{"location":"Room 999"}' where id = :'m2' and lock_version = :v0;   -- the other device, still on the old copy
select t_ok('a save on an old copy is refused (the first save stays)', (select draft ->> 'location' = 'Room 102' and lock_version = :v0 + 1 from documents where id = :'m2'));

-- search across years, within one's own organizations
select t_login(:pre);
select t_ok('search finds the minutes by a word in them', (select count(*) >= 1 from search_documents('Laboratory') where kind = 'minutes'));
select t_login(:out);
select t_ok('search never shows another organization''s documents', (select count(*) = 0 from search_documents('Laboratory')));

-- reminders: a budget due tomorrow and not sent, and a liquidation due today
reset role;
insert into events (org_id, name, event_date, budget_due, academic_year) values (:orgA, 'General Assembly', current_date + 10, current_date + 1, '2026-2027'), (:orgA, 'Hackathon', current_date - 1, null, '2026-2027');
select t_ok('reminders go to each active Treasurer (2 events x 2 Treasurers)', send_due_reminders(current_date) = 4);
select t_ok('the same reminder is not sent twice in a day', send_due_reminders(current_date) = 0);
select t_ok('last year''s Treasurer gets no reminders', (select count(*) = 0 from notifications where user_id = :old));

-- expired personal files are purged and their storage paths handed to the cleaner
select t_ok('nothing is purged before the delete date', (select count(*) = 0 from purge_expired_files('2027-06-30')));
select t_ok('after the delete date the winner''s ID is purged', (select array_agg(p) = array['a/lr/winner-id.jpg'] from purge_expired_files('2027-07-01') p));

-- where approvals wait
set role authenticated; select t_login(:ccs);
select t_ok('the college office sees how long each step waits', (select count(*) >= 1 from v_turnaround where kind = 'budget_request' and waiting_for_step = 2));

-- the private calendar feed
select t_login(:tre);
select calendar_token as tok from my_calendar_links() where org_id = :orgA \gset
select t_fails('officers cannot read each other''s calendar links', 'select calendar_token from memberships', 'permission denied');
reset role;
select t_ok('the feed lists events and due dates', (select count(*) >= 3 from calendar_feed(:'tok')));
select t_ok('a wrong link shows nothing', (select count(*) = 0 from calendar_feed(gen_random_uuid())));
select calendar_token as oldtok from memberships where user_id = :old \gset
select t_ok('a finished term''s link stops working', (select count(*) = 0 from calendar_feed(:'oldtok')));

-- ============================================================ results
reset role;
\echo
\echo '=== RESULTS ==='
select case when ok then 'PASS' else 'FAIL' end as result, label, detail from test_results order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from test_results;
