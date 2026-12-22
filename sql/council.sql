-- 성찰 협의회 기록판 (council.html): 모둠 명단, 모둠 기록, 8절지 사진, 보고 자료
-- schema.sql을 먼저 설치한 뒤 실행합니다. 다시 실행해도 기록은 지워지지 않습니다.
begin;
create table if not exists maean_review.c_groups (no int primary key, members text not null default '', at timestamptz not null default now());
create table if not exists maean_review.c_posts  (id uuid primary key default gen_random_uuid(), grp int not null, topic text not null, body jsonb not null, at timestamptz not null default now());
create table if not exists maean_review.c_photos (id uuid primary key default gen_random_uuid(), post uuid not null references maean_review.c_posts(id) on delete cascade, thumb text not null, data text not null, at timestamptz not null default now());
create table if not exists maean_review.c_files  (k text primary key, name text not null, mime text not null, data text not null, at timestamptz not null default now());
create index if not exists c_photos_post on maean_review.c_photos (post);
alter table maean_review.c_groups enable row level security; alter table maean_review.c_posts enable row level security;
alter table maean_review.c_photos enable row level security; alter table maean_review.c_files enable row level security;
insert into maean_review.settings values ('council_open', 'false'), ('council_groups', '10'), ('council_plan', '{}') on conflict (k) do nothing;

-- 선생님 코드 또는 관리자 로그인 중 하나면 통과. 관리자이면 true.
create or replace function maean_review.c_who(c text) returns boolean language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from maean_review.sessions where token = maean_review.h(c) and until > now()) then return true; end if;
  if exists (select 1 from maean_review.settings where k = 'teacher' and v #>> '{}' = maean_review.h(c)) then
    if not coalesce((select (v #>> '{}')::boolean from maean_review.settings where k = 'council_open'), false) then raise exception 'NOT_OPEN'; end if;
    return false;
  end if;
  perform pg_sleep(1);
  raise exception 'BAD_CODE';
end $$;

create or replace function public.mc_board(code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare adm boolean;
begin
  adm := maean_review.c_who(code);
  return jsonb_build_object(
    'admin', adm,
    'open', (select v from maean_review.settings where k = 'council_open'),
    'groups', (select v from maean_review.settings where k = 'council_groups'),
    'plan', coalesce((select v from maean_review.settings where k = 'council_plan'), '{}'),
    'topics', coalesce((select jsonb_agg(data order by (data->>'ord')::numeric) from maean_review.topics where coalesce((data->>'active')::boolean, true)), '[]'),
    'members', coalesce((select jsonb_object_agg(no, members) from maean_review.c_groups), '{}'),
    'posts', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'grp', p.grp, 'topic', p.topic, 'body', p.body, 'at', p.at,
                 'photos', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'thumb', f.thumb) order by f.at) from maean_review.c_photos f where f.post = p.id), '[]')) order by p.at)
               from maean_review.c_posts p), '[]'),
    'files', coalesce((select jsonb_object_agg(k, jsonb_build_object('name', name, 'at', at)) from maean_review.c_files), '{}'),
    'names', coalesce((select jsonb_agg(distinct data->>'name') from maean_review.people where coalesce((data->>'optional')::boolean, false) = false), '[]'));
end $$;

create or replace function public.mc_members(code text, no int, members text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.c_who(code);
  if mc_members.no < 1 or mc_members.no > 30 or length(mc_members.members) > 600 then raise exception 'TOO_LONG'; end if;
  insert into maean_review.c_groups as g values (mc_members.no, mc_members.members, now()) on conflict on constraint c_groups_pkey do update set members = excluded.members, at = now();
  return true;
end $$;

create or replace function public.mc_post_save(code text, id uuid, grp int, topic text, body jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare r uuid;
begin
  perform maean_review.c_who(code);
  if length(body::text) > 40000 or grp < 1 or grp > 30 then raise exception 'TOO_LONG'; end if;
  if mc_post_save.topic <> 'free' and not exists (select 1 from maean_review.topics t where t.id = mc_post_save.topic) then raise exception 'NO_TOPIC'; end if;   -- free: 자유 주제(제목은 body.ftitle)
  if mc_post_save.id is null then
    insert into maean_review.c_posts (grp, topic, body) values (mc_post_save.grp, mc_post_save.topic, mc_post_save.body) returning c_posts.id into r;
  else
    update maean_review.c_posts p set grp = mc_post_save.grp, topic = mc_post_save.topic, body = mc_post_save.body, at = now() where p.id = mc_post_save.id returning p.id into r;
    if r is null then raise exception 'GONE'; end if;
  end if;
  return r;
end $$;

create or replace function public.mc_post_del(code text, id uuid) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.c_who(code);
  delete from maean_review.c_posts p where p.id = mc_post_del.id;
  return true;
end $$;

-- 사진은 기록마다 6장, 한 장에 4MB(글자 수)까지
create or replace function public.mc_photo_add(code text, post uuid, thumb text, data text) returns uuid language plpgsql security definer set search_path = '' as $$
declare r uuid;
begin
  perform maean_review.c_who(code);
  if length(data) > 4000000 or length(thumb) > 80000 or left(data, 11) <> 'data:image/' or left(thumb, 11) <> 'data:image/' then raise exception 'TOO_LONG'; end if;
  if not exists (select 1 from maean_review.c_posts p where p.id = mc_photo_add.post) then raise exception 'GONE'; end if;
  if (select count(*) from maean_review.c_photos f where f.post = mc_photo_add.post) >= 6 then raise exception 'TOO_MANY'; end if;
  insert into maean_review.c_photos (post, thumb, data) values (mc_photo_add.post, mc_photo_add.thumb, mc_photo_add.data) returning c_photos.id into r;
  return r;
end $$;

create or replace function public.mc_photo(code text, id uuid) returns text language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.c_who(code);
  return (select data from maean_review.c_photos f where f.id = mc_photo.id);
end $$;

create or replace function public.mc_photo_del(code text, id uuid) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.c_who(code);
  delete from maean_review.c_photos f where f.id = mc_photo_del.id;
  return true;
end $$;

create or replace function public.mc_file(code text, k text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.c_who(code);
  return (select jsonb_build_object('name', name, 'mime', mime, 'data', data) from maean_review.c_files f where f.k = mc_file.k);
end $$;

-- AI 사진 읽기 전에 입장 확인만 (가벼운 호출)
create or replace function public.mc_check(code text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.c_who(code);
  return true;
end $$;

-- 관리자: 협의회 열기, 모둠 수, 보고 자료 올리기
create or replace function public.mc_admin_set(code text, key text, val jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.need(code, 'admin');
  if key not in ('council_open', 'council_groups', 'council_plan') then raise exception 'BAD_KIND'; end if;
  if length(val::text) > 20000 then raise exception 'TOO_LONG'; end if;
  insert into maean_review.settings (k, v) values (key, val) on conflict (k) do update set v = excluded.v;   -- council_plan: 모둠별 필수·추천 주제 {"1":{"req":[주제id],"rec":[주제id]}}
  return true;
end $$;

create or replace function public.mc_admin_file(code text, k text, name text, mime text, data text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.need(code, 'admin');
  if k not in ('slides') or length(data) > 30000000 then raise exception 'TOO_LONG'; end if;
  if data = '' then delete from maean_review.c_files f where f.k = mc_admin_file.k; return true; end if;
  insert into maean_review.c_files values (mc_admin_file.k, left(mc_admin_file.name, 120), left(mc_admin_file.mime, 60), mc_admin_file.data, now())
    on conflict on constraint c_files_pkey do update set name = excluded.name, mime = excluded.mime, data = excluded.data, at = now();
  return true;
end $$;

do $$ declare f text; begin
  foreach f in array array['mc_board(text)','mc_check(text)','mc_members(text,int,text)','mc_post_save(text,uuid,int,text,jsonb)','mc_post_del(text,uuid)','mc_photo_add(text,uuid,text,text)','mc_photo(text,uuid)','mc_photo_del(text,uuid)','mc_file(text,text)','mc_admin_set(text,text,jsonb)','mc_admin_file(text,text,text,text,text)'] loop
    execute 'revoke all on function public.'||f||' from public'; execute 'grant execute on function public.'||f||' to anon, authenticated';
  end loop;
end $$;
notify pgrst, 'reload schema';
commit;

-- 바뀐 것이 있는지만 가볍게 확인 (자동 새로 고침용)
create or replace function public.mc_stamp(code text) returns text language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.c_who(code);
  return concat_ws('|',
    (select count(*) || ':' || coalesce(max(at)::text, '') from maean_review.c_posts),
    (select count(*) || ':' || coalesce(max(at)::text, '') from maean_review.c_photos),
    (select coalesce(max(at)::text, '') || ':' || coalesce(sum(length(members)), 0) from maean_review.c_groups));
end $$;
revoke all on function public.mc_stamp(text) from public;
grant execute on function public.mc_stamp(text) to anon, authenticated;

-- 기록을 다른 모둠으로 옮기기
create or replace function public.mc_post_move(code text, id uuid, grp int) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform maean_review.c_who(code);
  if grp < 1 or grp > 30 then raise exception 'TOO_LONG'; end if;
  update maean_review.c_posts p set grp = mc_post_move.grp, at = now() where p.id = mc_post_move.id;
  if not found then raise exception 'GONE'; end if;
  return true;
end $$;
revoke all on function public.mc_post_move(text, uuid, int) from public;
grant execute on function public.mc_post_move(text, uuid, int) to anon, authenticated;
