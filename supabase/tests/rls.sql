-- =====================================================================
--  SECURITY TESTS (row-level security)
--  Run any time in Supabase → SQL Editor → New query → paste → Run.
--  Changes nothing: it creates three throw-away test accounts and one test
--  market project inside a single statement, checks what each kind of visitor
--  can see and change, then removes them. If any check fails, the whole
--  statement is undone and the error names the check that failed.
--
--  Proves:
--    * visitors (anon) can't read partner data, leads or favourites;
--    * an inactive account can't either;
--    * a partner reads the market map, but only their own favourites, and
--      can't star for someone else, import data or make themselves admin;
--    * partners change only their own name and phone (set_my_contact).
-- =====================================================================

do $$
declare
  a uuid := gen_random_uuid();   -- active partner A
  b uuid := gen_random_uuid();   -- active partner B
  c uuid := gen_random_uuid();   -- inactive account C
  mp uuid;
  n bigint;
  blocked boolean;
  passed int := 0;
  tbl text;
begin
  -- ---------- fixtures (as the database owner) ----------
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
  values (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-test-a-' || a || '@example.invalid', '', now(), now()),
         (b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-test-b-' || b || '@example.invalid', '', now(), now()),
         (c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-test-c-' || c || '@example.invalid', '', now(), now());
  update public.profiles set is_active = true,  role = 'member' where id in (a, b);
  update public.profiles set is_active = false, role = 'member' where id = c;
  insert into public.market_projects (key, list_name, name) values ('rls-test|' || a, 'RLS test list', 'RLS test project')
    returning id into mp;
  insert into public.market_units (market_project_id, unit_type, price_from) values (mp, 'Apartment', 1000000);
  insert into public.favorites (user_id, market_project_id) values (b, mp);   -- B's star, made as the owner

  -- =====================================================================
  -- 1. Visitor (not signed in)
  -- =====================================================================
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  foreach tbl in array array['project_private','leads','favorites','market_projects','market_units','market_imports','audit_log'] loop
    begin
      execute format('select count(*) from public.%I', tbl) into n;
      if n > 0 then raise exception 'FAILED: a visitor can read % (% rows)', tbl, n; end if;
    exception when insufficient_privilege then null;  -- "permission denied" is a pass too
    end;
    passed := passed + 1;
  end loop;
  blocked := false;
  begin
    perform * from public.market_search();
  exception when insufficient_privilege then blocked := true;
  end;
  if not blocked then raise exception 'FAILED: a visitor can run market_search'; end if;
  passed := passed + 1;
  blocked := false;
  begin
    insert into public.favorites (user_id, market_project_id) values (a, mp);
  exception when insufficient_privilege then blocked := true;
  end;
  if not blocked then raise exception 'FAILED: a visitor can add a favourite'; end if;
  blocked := false;
  begin
    perform public.set_my_contact('Visitor', '123');
  exception when others then blocked := true;
  end;
  if not blocked then raise exception 'FAILED: a visitor can run set_my_contact'; end if;
  passed := passed + 2;
  execute 'reset role';

  -- =====================================================================
  -- 2. Inactive account C
  -- =====================================================================
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.market_projects;
  if n > 0 then raise exception 'FAILED: an inactive account can read the market map'; end if;
  select count(*) into n from public.project_private;
  if n > 0 then raise exception 'FAILED: an inactive account can read project_private'; end if;
  select count(*) into n from public.leads;
  if n > 0 then raise exception 'FAILED: an inactive account can read leads'; end if;
  blocked := false;
  begin
    insert into public.favorites (user_id, market_project_id) values (c, mp);
  exception when insufficient_privilege or check_violation or others then blocked := true;
  end;
  if not blocked then raise exception 'FAILED: an inactive account can add a favourite'; end if;
  blocked := false;
  begin
    perform public.set_my_contact('Inactive', '123');
  exception when others then blocked := true;
  end;
  if not blocked then raise exception 'FAILED: an inactive account can change its contact details'; end if;
  passed := passed + 5;
  execute 'reset role';

  -- =====================================================================
  -- 3. Active partner A
  -- =====================================================================
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.market_projects where id = mp;
  if n <> 1 then raise exception 'FAILED: a partner can''t read the market map'; end if;
  select count(*) into n from public.leads;
  if n > 0 then raise exception 'FAILED: a partner can read leads'; end if;
  select count(*) into n from public.favorites;
  if n > 0 then raise exception 'FAILED: a partner can see another partner''s favourites'; end if;
  insert into public.favorites (user_id, market_project_id) values (a, mp);    -- own star: allowed
  select count(*) into n from public.favorites;
  if n <> 1 then raise exception 'FAILED: a partner can''t see their own favourite'; end if;
  blocked := false;
  begin
    insert into public.favorites (user_id, market_project_id) values (b, mp);  -- someone else's: refused
  exception when others then blocked := true;
  end;
  if not blocked then raise exception 'FAILED: a partner can add a favourite for someone else'; end if;
  delete from public.favorites where user_id = b;                               -- silently affects nothing
  blocked := false;
  begin
    perform public.market_import('{"projects":[]}'::jsonb, false);
  exception when others then blocked := true;
  end;
  if not blocked then raise exception 'FAILED: a partner can import market data'; end if;
  blocked := false;
  begin
    insert into public.market_projects (key, list_name, name) values ('rls-test-x', 'x', 'x');
  exception when others then blocked := true;
  end;
  if not blocked then raise exception 'FAILED: a partner can add market projects'; end if;
  update public.profiles set role = 'admin' where id = a;                       -- silently affects nothing
  update public.profiles set phone = '999' where id = b;                        -- silently affects nothing
  perform public.set_my_contact('Partner A', '+20 (100) 123-4567<b>');          -- own row only, cleaned
  select count(*) into n from public.market_search(p_favorites => true);
  if n <> 1 then raise exception 'FAILED: "My shortlist" shows % projects instead of 1', n; end if;
  passed := passed + 10;
  execute 'reset role';

  -- checks that need the owner's view
  select count(*) into n from public.favorites where user_id = b;
  if n <> 1 then raise exception 'FAILED: partner A deleted partner B''s favourite'; end if;
  select count(*) into n from public.profiles where id = a and role = 'admin';
  if n > 0 then raise exception 'FAILED: a partner made themselves an admin'; end if;
  select count(*) into n from public.profiles where id = a and full_name = 'Partner A' and phone = '+20 (100) 123-4567' and role = 'member';
  if n <> 1 then raise exception 'FAILED: set_my_contact didn''t save partner A''s cleaned name and phone'; end if;
  select count(*) into n from public.profiles where id = b and phone <> '';
  if n > 0 then raise exception 'FAILED: partner A changed partner B''s phone'; end if;
  passed := passed + 4;

  -- ---------- clean up ----------
  delete from public.market_projects where id = mp;
  delete from auth.users where id in (a, b, c);   -- also removes their profiles and favourites

  raise notice 'All % security checks passed.', passed;
end $$;

select 'All security checks passed (see the notice for the count).' as result;
