-- Tests for schema-sketch.sql, for a LOCAL scratch PostgreSQL (16 or newer). Never run this on a real project.
--
--   createdb hub_test
--   psql -v ON_ERROR_STOP=1 -q -d hub_test -f schema-tests.sql
--
-- Run it from this folder. It starts with a stand-in for Supabase's sign-in (auth.users, auth.uid(), the "anon"
-- and "authenticated" roles), loads the sketch, then checks the rules with made-up people.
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

-- test helpers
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

-- made-up people
\set orgA '''a0000000-0000-0000-0000-000000000001'''
\set orgB '''a0000000-0000-0000-0000-000000000002'''
\set tre  '''b0000000-0000-0000-0000-000000000001'''
\set pre  '''b0000000-0000-0000-0000-000000000002'''
\set adv  '''b0000000-0000-0000-0000-000000000003'''
\set sec  '''b0000000-0000-0000-0000-000000000004'''
\set out  '''b0000000-0000-0000-0000-000000000005'''
insert into organizations (id, name) values (:orgA, 'AUF-ACM'), (:orgB, 'Another CCS org');
insert into auth.users (id, email) values
  (:tre, 'treasurer@auf.edu.ph'), (:pre, 'president@auf.edu.ph'), (:adv, 'adviser@auf.edu.ph'),
  (:sec, 'secretary@auf.edu.ph'), (:out, 'outsider@auf.edu.ph');
insert into memberships (org_id, user_id, role) values
  (:orgA, :tre, 'treasurer'), (:orgA, :pre, 'president'), (:orgA, :adv, 'adviser'),
  (:orgA, :sec, 'secretary'), (:orgB, :out, 'treasurer');

-- ============================================================ the Treasurer builds Code in the Dark (sample figures)
set role authenticated;
select t_login(:tre);
insert into events (org_id, name, event_date, academic_year) values (:orgA, 'Code in the Dark', '2026-09-28', '2026-2027') returning id as ev \gset
insert into budget_requests (org_id, event_id, prepared_by) values (:orgA, :'ev', :tre) returning id as br \gset
insert into budget_lines (org_id, request_id, category, amount_centavos, position) values
  (:orgA, :'br', 'Food/Refreshments/Materials', 100000, 0), (:orgA, :'br', 'Cash Prizes', 100000, 1);
select id as line_food from budget_lines where request_id = :'br' and position = 0 \gset
select id as line_prize from budget_lines where request_id = :'br' and position = 1 \gset
insert into liquidation_reports (org_id, request_id, prepared_by) values (:orgA, :'br', :tre) returning id as lr \gset
insert into receipts (org_id, report_id, store, invoice_no) values (:orgA, :'lr', 'Sample Mart', 'SAMPLE-0001') returning id as rc1 \gset
insert into receipts (org_id, report_id, store, invoice_no) values (:orgA, :'lr', 'Sample Office Supply', 'SAMPLE-0002') returning id as rc2 \gset
insert into receipt_items (org_id, receipt_id, budget_line_id, particulars, units, unit_price_centavos) values
  (:orgA, :'rc1', :'line_food', 'Assorted chips', 20, 1500),
  (:orgA, :'rc1', :'line_food', 'Bottled water',  24, 1250),
  (:orgA, :'rc1', :'line_food', 'Cookies (pack)',  4, 3900),
  (:orgA, :'rc2', :'line_food', 'Certificate paper', 4, 5000),
  (:orgA, :'rc2', :'line_food', 'Envelopes', 3, 500),
  (:orgA, :'rc2', :'line_prize', '1st Place', 1, 50000),
  (:orgA, :'rc2', :'line_prize', '2nd Place', 1, 30000),
  (:orgA, :'rc2', :'line_prize', '3rd Place', 1, 20000);

-- the numbers the database calculates match the chapter's figures: 2,000.00 allotted, 1,971.00 actual, 29.00 excess
select t_ok('allotted is 200000 centavos (P2,000.00)', (select allotted_centavos from v_budget_vs_actual where request_id = :'br') = 200000);
select t_ok('actual is 197100 centavos (P1,971.00)',   (select actual_centavos   from v_budget_vs_actual where request_id = :'br') = 197100);
select t_ok('excess is 2900 centavos (P29.00)',        (select excess_centavos   from v_budget_vs_actual where request_id = :'br') = 2900);
select t_ok('an item total is calculated (4 x 39.00 = 156.00)', (select total_centavos from receipt_items where particulars = 'Cookies (pack)') = 15600);
select t_fails('a negative amount is refused', format('insert into budget_lines (org_id, request_id, category, amount_centavos) values (%L, %L, %L, -1)', :orgA, :'br', 'x'), 'check constraint');
select t_fails('zero units are refused', format('insert into receipt_items (org_id, receipt_id, particulars, units, unit_price_centavos) values (%L, %L, %L, 0, 100)', :orgA, :'rc1', 'x'), 'check constraint');
select t_fails('a second open request for the same event is refused', format('insert into budget_requests (org_id, event_id) values (%L, %L)', :orgA, :'ev'), 'duplicate key');
select t_fails('a non-Google-Drive link is refused', format('update budget_requests set drive_url = %L where id = %L', 'https://example.com/file', :'br'), 'check constraint');
update budget_requests set drive_url = 'https://drive.google.com/file/d/abc123' where id = :'br';
select t_ok('a Google Drive link is accepted', (select drive_url from budget_requests where id = :'br') like 'https://drive.google.com/%');

-- ============================================================ nobody can write the status directly
select t_fails('the Treasurer cannot set status by hand', format('update budget_requests set status = %L where id = %L', 'approved', :'br'), 'permission denied');
select t_fails('a new request cannot start as approved', format('insert into budget_requests (org_id, event_id, status) values (%L, %L, %L)', :orgA, :'ev', 'approved'), 'permission denied');

-- ============================================================ people outside the organization see and change nothing
reset role; insert into events (org_id, name, academic_year) values (:orgB, 'Other org event', '2026-2027') returning id as evb \gset
set role authenticated; select t_login(:out);
select t_ok('an outsider sees no budget requests', (select count(*) from budget_requests) = 0);
select t_ok('an outsider sees no totals',          (select count(*) from v_budget_vs_actual where org_id = :orgA) = 0);
select t_ok('an outsider sees no receipts',        (select count(*) from receipt_items) = 0);
select t_ok('an outsider sees no other organization', (select count(*) from organizations where id = :orgA) = 0);
select t_fails('an outsider cannot create a request in another organization', format('insert into budget_requests (org_id, event_id) values (%L, %L)', :orgA, :'ev'), 'row-level security');
select t_fails('an outsider cannot copy another organization''s budget', format('select clone_budget_request(%L, %L)', :'br', :'evb'), 'not found');
insert into budget_requests (org_id, event_id) values (:orgB, :'evb') returning id as brb \gset
select t_ok('the outsider can work in their own organization', (select count(*) from budget_requests) = 1);
select t_login(:tre);
select t_fails('a line cannot mix one organization with another''s request', format('insert into budget_lines (org_id, request_id, category, amount_centavos) values (%L, %L, %L, 100)', :orgA, :'brb', 'x'), 'violates');

-- ============================================================ the Secretary can read but not change money records
select t_login(:sec);
select t_ok('the Secretary can read the organization''s budget requests', (select count(*) from budget_requests) = 1);
select t_fails('the Secretary cannot add budget lines', format('insert into budget_lines (org_id, request_id, category, amount_centavos) values (%L, %L, %L, 100)', :orgA, :'br', 'x'), 'row-level security');
select t_fails('the Secretary cannot start a budget request', format('insert into budget_requests (org_id, event_id) values (%L, %L)', :orgA, :'ev'), 'row-level security');

-- ============================================================ not signed in
reset role; set role anon;
select t_fails('a visitor who is not signed in cannot read budget requests', 'select count(*) from budget_requests', 'permission denied');
reset role; set role authenticated; select t_login(null);
select t_ok('a signed-in user with no membership sees nothing', (select count(*) from budget_requests) = 0);

-- ============================================================ the approval chain
select t_login(:sec);
select t_fails('the Secretary cannot send a request to the President', format('select advance_status(%L, %L, %L)', 'budget_request', :'br', 'with_president'), 'may not move');
select t_login(:tre);
select t_fails('the Treasurer cannot skip to the Adviser', format('select advance_status(%L, %L, %L)', 'budget_request', :'br', 'with_adviser'), 'may not move');
select advance_status('budget_request', :'br', 'with_president', 'Sent for signing');
select t_ok('the Treasurer sends it to the President', (select status from budget_requests where id = :'br') = 'with_president');
select t_fails('the Treasurer cannot sign as the President', format('select advance_status(%L, %L, %L)', 'budget_request', :'br', 'with_adviser'), 'may not move');
-- locked once sent
select t_fails('lines are locked after sending (edit)',   format('update budget_lines set amount_centavos = 1 where id = %L', :'line_food'), 'cannot be edited');
select t_fails('lines are locked after sending (add)',    format('insert into budget_lines (org_id, request_id, category, amount_centavos) values (%L, %L, %L, 100)', :orgA, :'br', 'x'), 'cannot be edited');
select t_fails('lines are locked after sending (delete)', format('delete from budget_lines where id = %L', :'line_food'), 'cannot be edited');
select t_login(:adv);
select t_fails('the Adviser cannot act before the President signs', format('select advance_status(%L, %L, %L)', 'budget_request', :'br', 'with_csc'), 'may not move');
select t_login(:pre);
select advance_status('budget_request', :'br', 'with_adviser', 'Signed');
select t_login(:adv);
select advance_status('budget_request', :'br', 'with_csc', 'Noted');
select t_login(:tre);
select advance_status('budget_request', :'br', 'approved', 'The CSC approved it');
select t_ok('the full chain works: approved', (select status from budget_requests where id = :'br') = 'approved');
select t_fails('approved amounts cannot be edited', format('update budget_lines set amount_centavos = 1 where id = %L', :'line_food'), 'cannot be edited');
-- row level security does not raise an error on a blocked UPDATE: it changes nothing, so check the value
update budget_requests set drive_url = 'https://drive.google.com/changed-after-approval' where id = :'br';
select t_ok('approved requests cannot be edited by hand (the update changes nothing)', (select drive_url from budget_requests where id = :'br') = 'https://drive.google.com/file/d/abc123');

-- undo send, on the liquidation report
select advance_status('liquidation_report', :'lr', 'with_president', null);
select t_fails('receipts are locked after sending', format('update receipt_items set units = 99 where particulars = %L', 'Envelopes'), 'cannot be edited');
select advance_status('liquidation_report', :'lr', 'draft', 'Unsent');
select t_ok('Undo send returns a report to draft', (select status from liquidation_reports where id = :'lr') = 'draft');

-- reopen an approved request (task T6): needs a reason, increases the revision, unlocks the lines
select t_fails('reopening needs a reason', format('select advance_status(%L, %L, %L)', 'budget_request', :'br', 'draft'), 'needs a reason');
select t_login(:pre);
select t_fails('the President cannot reopen', format('select advance_status(%L, %L, %L, %L)', 'budget_request', :'br', 'draft', 'because'), 'may not move');
select t_login(:tre);
select advance_status('budget_request', :'br', 'draft', 'Venue changed, amounts need an update');
select t_ok('reopening sets the request back to draft', (select status from budget_requests where id = :'br') = 'draft');
select t_ok('reopening raises the revision to 2',      (select revision from budget_requests where id = :'br') = 2);
update budget_lines set amount_centavos = 110000 where id = :'line_food';
select t_ok('lines can be edited again after reopening', (select amount_centavos from budget_lines where id = :'line_food') = 110000);
select t_ok('the calculated allotted amount follows the edit', (select allotted_centavos from v_budget_vs_actual where request_id = :'br') = 210000);

-- ============================================================ history
select t_ok('every move was recorded (5 rows)', (select count(*) from status_events where doc_id = :'br') = 5);
select t_ok('history shows who did it',          (select actor from status_events where doc_id = :'br' order by id limit 1) = :tre);
select t_fails('history cannot be changed by the Treasurer', 'update status_events set note = ''x''', 'permission denied');
select t_fails('history cannot be deleted by the Treasurer', 'delete from status_events', 'permission denied');
reset role;
select t_fails('history cannot be changed even by the owner', 'update status_events set note = ''x''', 'append-only');
select t_fails('history cannot be deleted even by the owner', 'delete from status_events', 'append-only');
set role authenticated; select t_login(:out);
select t_ok('an outsider sees none of the history', (select count(*) from status_events) = 0);

-- ============================================================ clone a past budget into a new draft
select t_login(:tre);
insert into events (org_id, name, academic_year) values (:orgA, 'Code in the Dark 2027', '2027-2028') returning id as ev2 \gset
select clone_budget_request(:'br', :'ev2') as br2 \gset
select t_ok('cloning makes a draft',               (select status from budget_requests where id = :'br2') = 'draft');
select t_ok('cloning copies every line',           (select count(*) from budget_lines where request_id = :'br2') = 2);
select t_ok('cloning copies the amounts',          (select sum(amount_centavos) from budget_lines where request_id = :'br2') = 210000);
select t_login(:sec);
select t_fails('the Secretary cannot clone a budget', format('select clone_budget_request(%L, %L)', :'br', :'ev2'), 'row-level security');

-- ============================================================ results
reset role;
\echo
\echo '=== RESULTS ==='
select case when ok then 'PASS' else 'FAIL' end as result, label, detail from test_results order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from test_results;
