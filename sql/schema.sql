-- 매안의 한 해: Supabase 설치 스크립트
-- 1) 바로 아래 두 코드를 바꾼 뒤  2) Supabase > SQL Editor에 전체를 붙여 넣고 Run 하세요.
-- 다시 실행해도 저장된 응답은 지워지지 않습니다. 코드는 실행할 때마다 아래 값으로 바뀝니다.
-- 바꾼 코드가 적힌 파일은 GitHub에 올리지 마세요.
begin;
select set_config('mr.teacher', '선생님코드를-바꾸세요', true),   -- 선생님 입장 코드 (6자 이상)
       set_config('mr.admin',   '관리자코드를-바꾸세요', true);   -- 관리자 비밀번호 (4자 이상)

do $$ begin
  if current_setting('mr.teacher') like '%바꾸세요' or current_setting('mr.admin') like '%바꾸세요' then raise exception '맨 위의 두 코드를 먼저 바꿔 주세요.'; end if;
  if length(current_setting('mr.teacher')) < 6 or length(current_setting('mr.admin')) < 4 then raise exception '선생님 코드는 6자, 관리자 비밀번호는 4자 이상이어야 합니다.'; end if;
  if current_setting('mr.teacher') = current_setting('mr.admin') then raise exception '두 코드는 서로 달라야 합니다.'; end if;
end $$;

create schema if not exists maean_review;
revoke all on schema maean_review from public;
create table if not exists maean_review.settings (k text primary key, v jsonb not null);
create table if not exists maean_review.people   (id text primary key, data jsonb not null);
create table if not exists maean_review.events   (id text primary key, data jsonb not null);
create table if not exists maean_review.topics   (id text primary key, data jsonb not null);
create table if not exists maean_review.docs     (k text primary key, d text not null, m text not null, p text not null default '', i text not null default '', t text not null default '', w jsonb not null default '[]');
create index if not exists docs_p on maean_review.docs (p);
create index if not exists docs_i on maean_review.docs (i);
-- 이름을 숨긴 응답은 person이 비어 있고, 제출 여부(done)와 연결되지 않습니다.
create table if not exists maean_review.responses (id uuid primary key default gen_random_uuid(), token text unique not null, person text, guest text, anon boolean not null default false, body jsonb not null, day date not null default current_date);
create table if not exists maean_review.done (person text primary key);
create table if not exists maean_review.sessions (token text primary key, until timestamptz not null);   -- 관리자 로그인 유지
create table if not exists maean_review.fails (at timestamptz not null default now());                    -- 비밀번호 틀린 기록
create table if not exists maean_review.ai_use (day date, who text, n int not null default 0, primary key (day, who));
alter table maean_review.sessions enable row level security; alter table maean_review.fails enable row level security; alter table maean_review.ai_use enable row level security;
alter table maean_review.settings enable row level security; alter table maean_review.people enable row level security;
alter table maean_review.events enable row level security;   alter table maean_review.topics enable row level security;
alter table maean_review.docs enable row level security;     alter table maean_review.responses enable row level security;
alter table maean_review.done enable row level security;

create or replace function maean_review.h(x text) returns text language sql immutable set search_path = '' as
$$ select encode(sha256(convert_to('maean:' || coalesce(x,''), 'UTF8')), 'hex') $$;

insert into maean_review.settings values
  ('teacher', to_jsonb(maean_review.h(current_setting('mr.teacher')))), ('admin', to_jsonb(maean_review.h(current_setting('mr.admin'))))
  on conflict (k) do update set v = excluded.v;
insert into maean_review.settings values ('open','true'),('deadline','"2026-12-18"'),('school','{}') on conflict (k) do nothing;

create or replace function maean_review.need(c text, role text) returns void language plpgsql set search_path = '' as $$
begin
  if role = 'admin' then
    if exists (select 1 from maean_review.sessions where token = maean_review.h(c) and until > now()) then return; end if;
    raise exception 'LOGIN';
  end if;
  if exists (select 1 from maean_review.settings where k = role and v #>> '{}' = maean_review.h(c)) then return; end if;
  perform pg_sleep(1);
  raise exception 'BAD_CODE';
end $$;

-- 선생님용 -------------------------------------------------------------
create or replace function public.mr_enter(code text, name text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.need(code, 'teacher');
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', data->>'name', 'role', data->>'role', 'dept', data->>'dept') order by id)
    from maean_review.people where data->>'name' = regexp_replace(mr_enter.name, '\s', '', 'g') or jsonb_exists(coalesce(data->'alias','[]'), regexp_replace(mr_enter.name, '\s', '', 'g'))), '[]');
end $$;

create or replace function public.mr_recap(code text, pid text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.need(code, 'teacher');
  return jsonb_build_object(
    'person', (select data from maean_review.people where id = pid),
    'docs', coalesce((select jsonb_agg(jsonb_build_object('d',d,'m',m,'t',t,'w',w) order by d) from maean_review.docs where p = pid and pid <> ''), '[]'),
    'intake', (select count(*) from maean_review.docs where i = pid and pid <> ''),
    'events', coalesce((select jsonb_agg(data order by data->>'d') from maean_review.events), '[]'),
    'mates', coalesce((select jsonb_agg(jsonb_build_object('name', o.data->>'name', 'dept', o.data->>'dept') order by o.id) from maean_review.people o, maean_review.people m where m.id = pid and o.id <> pid and o.data->>'dept' = m.data->>'dept'), '[]'),
    -- 업무부장에게는 같은 부서 선생님들의 분장 업무와 문서 제목을 보여 줍니다
    'team', (select coalesce(jsonb_agg(jsonb_build_object('name', o.data->>'name', 'role', o.data->>'role', 'duties', o.data->'duties',
               'docs', coalesce((select jsonb_agg(jsonb_build_object('d',x.d,'m',x.m,'t',x.t) order by x.d) from maean_review.docs x where x.p = o.id and x.t <> ''), '[]')) order by o.id), '[]')
             from maean_review.people o, maean_review.people m where m.id = pid and o.id <> pid and o.data->>'dept' = m.data->>'dept'
               and m.data->>'role' ~ '부장' and m.data->>'role' !~ '학년부장'),
    'school', (select v from maean_review.settings where k='school'),
    'months', (select jsonb_object_agg(mm, n) from (select substr(d,6,2)::int mm, count(*) n from maean_review.docs group by 1) q),
    'last', (select max(d) from maean_review.docs),
    'open', (select v from maean_review.settings where k='open'), 'deadline', (select v from maean_review.settings where k='deadline'));
end $$;

create or replace function public.mr_mine(code text, token text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.need(code, 'teacher');
  return (select jsonb_build_object('body', r.body, 'anon', r.anon) from maean_review.responses r where r.token = maean_review.h(mr_mine.token));
end $$;

create or replace function public.mr_submit(code text, pid text, guest text, token text, anon boolean, body jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.need(code, 'teacher');
  if not (select (v #>> '{}')::boolean from maean_review.settings where k='open') then raise exception 'CLOSED'; end if;
  if length(mr_submit.token) < 20 or length(mr_submit.body::text) > 30000 then raise exception 'TOO_LONG'; end if;
  if pid is not null and not exists (select 1 from maean_review.people where id = pid) then raise exception 'NO_PERSON'; end if;
  insert into maean_review.responses as r (token, person, guest, anon, body)
    values (maean_review.h(mr_submit.token), case when mr_submit.anon then null else pid end, case when mr_submit.anon then null else left(mr_submit.guest, 30) end, mr_submit.anon, mr_submit.body)
    on conflict on constraint responses_token_key do update set person = excluded.person, guest = excluded.guest, anon = excluded.anon, body = excluded.body, day = current_date;
  if pid is not null then insert into maean_review.done values (pid) on conflict do nothing; end if;
  return 'true';
end $$;

-- AI 사용량: 한 사람 하루 60번, 학교 전체 하루 2000번
create or replace function public.mr_ai_hit(code text, pid text) returns boolean language plpgsql security definer set search_path = '' as $$
declare c int; t int;
begin
  perform maean_review.need(code, 'teacher');
  if pid is not null and not exists (select 1 from maean_review.people where id = pid) then raise exception 'NO_PERSON'; end if;
  insert into maean_review.ai_use as u values (current_date, coalesce(pid, 'guest'), 1) on conflict (day, who) do update set n = u.n + 1 returning u.n into c;
  select sum(n) into t from maean_review.ai_use where day = current_date;
  return c <= 60 and t <= 2000;
end $$;

-- 관리자용 -------------------------------------------------------------
-- 짧은 비밀번호를 마구 넣어 보지 못하게 10분에 10번, 하루 30번 틀리면 새 로그인을 막습니다. 이미 로그인한 기기는 30일 동안 그대로 쓸 수 있습니다.
create or replace function public.mr_admin_login(pin text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  perform pg_advisory_xact_lock(84020260);
  delete from maean_review.fails where at < now() - interval '1 day';
  if (select count(*) from maean_review.fails) >= 30 or (select count(*) from maean_review.fails where at > now() - interval '10 minutes') >= 10 then return jsonb_build_object('error', 'LOCKED'); end if;
  if not exists (select 1 from maean_review.settings where k = 'admin' and v #>> '{}' = maean_review.h(pin)) then
    insert into maean_review.fails default values; return jsonb_build_object('error', 'BAD_PIN');
  end if;
  t := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  delete from maean_review.sessions where until < now();
  insert into maean_review.sessions values (maean_review.h(t), now() + interval '30 days');
  return jsonb_build_object('token', t);
end $$;

create or replace function public.mr_admin_all(code text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.need(code, 'admin');
  return jsonb_build_object(
    'responses', coalesce((select jsonb_agg(jsonb_build_object('id',id,'person',person,'guest',guest,'anon',anon,'body',body,'day',day) order by day, id) from maean_review.responses), '[]'),
    'done', coalesce((select jsonb_agg(person) from maean_review.done), '[]'),
    'people', coalesce((select jsonb_agg(data order by id) from maean_review.people), '[]'),
    'topics', coalesce((select jsonb_agg(data order by (data->>'ord')::numeric) from maean_review.topics), '[]'),
    'events', coalesce((select jsonb_agg(data order by data->>'d') from maean_review.events), '[]'),
    'unsure', coalesce((select jsonb_agg(jsonb_build_object('k',k,'d',d,'m',m,'p',p,'t',t) order by d) from maean_review.docs where left(p,1) = '?'), '[]'),
    'docs', (select count(*) from maean_review.docs), 'last', (select max(d) from maean_review.docs),
    'open', (select v from maean_review.settings where k='open'), 'deadline', (select v from maean_review.settings where k='deadline'));
end $$;

create or replace function public.mr_admin_put(code text, kind text, rows jsonb) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform maean_review.need(code, 'admin');
  if kind = 'docs' then
    insert into maean_review.docs (k,d,m,p,i,t,w) select x->>'k', x->>'d', x->>'m', coalesce(x->>'p',''), coalesce(x->>'i',''), coalesce(x->>'t',''), coalesce(x->'w','[]') from jsonb_array_elements(rows) x on conflict (k) do nothing;
    get diagnostics n = row_count;   -- 같은 문서를 다시 올리면 비어 있던 제목만 채웁니다
    update maean_review.docs d set t = x.t from (select x->>'k' k, coalesce(x->>'t','') t, coalesce(x->>'p','') p from jsonb_array_elements(rows) x) x
      where d.k = x.k and d.t = '' and x.t <> '' and d.p = x.p;
    return n;
  elsif kind in ('people','events','topics') then
    execute format('insert into maean_review.%I select x->>''id'', x from jsonb_array_elements($1) x on conflict (id) do update set data = excluded.data', kind) using rows;
  elsif kind = 'school' then update maean_review.settings set v = rows where k = 'school';
  else raise exception 'BAD_KIND'; end if;
  get diagnostics n = row_count; return n;
end $$;

create or replace function public.mr_admin_del(code text, kind text, id text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.need(code, 'admin');
  if kind not in ('people','events','topics','responses') then raise exception 'BAD_KIND'; end if;
  if kind = 'responses' then   -- 응답을 지우면, 그분의 다른 응답이 없을 때 제출 표시도 지웁니다
    with gone as (delete from maean_review.responses r where r.id::text = mr_admin_del.id returning r.person)
    delete from maean_review.done d using gone where d.person = gone.person
      and not exists (select 1 from maean_review.responses r2 where r2.person = gone.person and r2.id::text <> mr_admin_del.id);
    return true;
  end if;
  execute format('delete from maean_review.%I where id::text = $1', kind) using mr_admin_del.id;
  return true;
end $$;

create or replace function public.mr_admin_assign(code text, k text, pid text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.need(code, 'admin');
  update maean_review.docs x set p = pid, t = '' where x.k = mr_admin_assign.k;
  return true;
end $$;

create or replace function public.mr_admin_set(code text, key text, val jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.need(code, 'admin');
  if key not in ('open','deadline') then raise exception 'BAD_KIND'; end if;
  update maean_review.settings set v = val where settings.k = key;
  return true;
end $$;

do $$ declare f text; begin
  foreach f in array array['mr_enter(text,text)','mr_recap(text,text)','mr_mine(text,text)','mr_submit(text,text,text,text,boolean,jsonb)','mr_ai_hit(text,text)','mr_admin_login(text)','mr_admin_all(text)','mr_admin_put(text,text,jsonb)','mr_admin_del(text,text,text)','mr_admin_assign(text,text,text)','mr_admin_set(text,text,jsonb)'] loop
    execute 'revoke all on function public.'||f||' from public'; execute 'grant execute on function public.'||f||' to anon, authenticated';
  end loop;
end $$;
notify pgrst, 'reload schema';
commit;
select '설치가 끝났습니다.' as 결과;

-- 학년부장은 같은 학년 담임의 '학년 한마디'를, 업무부장은 같은 부서 선생님의 업무 성찰을 봅니다 (각자 마지막으로 낸 응답)
create or replace function public.mr_peers(code text, pid text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m jsonb; g text;
begin
  perform maean_review.need(code, 'teacher');
  select data into m from maean_review.people where id = pid;
  if m is null then return '{}'; end if;
  g := substring(m->>'role' from '(\d)학년부장');
  if g is not null then
    return jsonb_build_object('grade', g, 'notes', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'cls', x.cls, 'text', x.t, 'day', x.day) order by x.cls)
      from (select distinct on (o.id) o.data->>'name' name, (select t from jsonb_array_elements_text(o.data->'tags') t where t like 'c%-%' limit 1) cls, r.body->>'gnote' t, r.day
            from maean_review.people o join maean_review.responses r on r.person = o.id
            where o.id <> pid and exists (select 1 from jsonb_array_elements_text(o.data->'tags') t where t like 'c' || g || '-%')
            order by o.id, r.day desc) x where coalesce(x.t, '') <> ''), '[]'));
  elsif m->>'role' ~ '부장' then
    return jsonb_build_object('dept', m->>'dept', 'members', coalesce((select jsonb_agg(jsonb_build_object('name', o.data->>'name', 'duty', o.data->'duties'->>0, 'role', o.data->>'role',
        'rows', (select coalesce(jsonb_agg(v), '[]') from jsonb_each(coalesce(r.body->'rows', '{}')) e(k, v) where e.k not like 'g.%' and (coalesce(v->>'r','') <> '' or coalesce(v->>'b','') <> '')),
        'ask', r.body->>'ask', 'idea', r.body->>'idea', 'day', r.day) order by o.id)
      from maean_review.people o left join lateral (select body, day from maean_review.responses x where x.person = o.id order by day desc limit 1) r on true
      where o.id <> pid and o.data->>'dept' = m->>'dept' and coalesce((o.data->>'optional')::boolean, false) = false), '[]'));
  end if;
  return '{}';
end $$;
revoke all on function public.mr_peers(text, text) from public;
grant execute on function public.mr_peers(text, text) to anon, authenticated;
