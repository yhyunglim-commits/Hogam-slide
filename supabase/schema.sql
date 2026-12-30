-- 호감슬라이드 공유판 — 데이터베이스 설정
-- Supabase 대시보드 › SQL Editor › New query 에 이 파일 전체를 붙여 넣고 Run 을 누르세요.
-- 여러 번 실행해도 안전하게 만들어 두었어요.

create extension if not exists pgcrypto with schema extensions;

-- ───────────── 팀원 ─────────────
create table if not exists public.members (
  user_id   uuid primary key references auth.users on delete cascade,
  name      text not null unique,
  joined_at timestamptz not null default now()
);

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid());
$$;

create or replace function public.my_name() returns text
language sql stable security definer set search_path = public as $$
  select name from public.members where user_id = auth.uid();
$$;

-- ───────────── 곡 보관함 ─────────────
create table if not exists public.songs (
  title           text primary key,
  result          jsonb not null,
  thumb           text,
  created_by_name text,
  updated_by_name text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ───────────── 예배 기록 ─────────────
create table if not exists public.services (
  id              text primary key,
  name            text not null default '',
  text            text not null default '',
  results         jsonb not null default '[]'::jsonb,
  verse_in        text not null default '',
  b_title         text not null default '',
  dirty           boolean not null default false,
  created_by_name text,
  updated_by_name text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ───────────── 편집 기록 ─────────────
create table if not exists public.edit_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  user_id     uuid,
  name        text,
  action      text not null,      -- create · edit · delete · join
  target_type text not null,      -- song · service · member
  target_id   text,
  summary     text
);
create index if not exists edit_log_at on public.edit_log (at desc);

-- ───────────── 2단계 추가 (2026-11) ─────────────
-- 판 번호: 저장할 때마다 1씩 올라가요. 내가 본 판보다 서버가 새로우면 덮어쓰지 않게 막는 데 써요.
alter table public.songs    add column if not exists version int not null default 1;
alter table public.services add column if not exists version int not null default 1;
-- 바뀌기 전 내용: 고치거나 지울 때 예전 모습을 남겨서 되돌릴 수 있게 해요.
alter table public.edit_log add column if not exists before jsonb;

-- 옛 팀 암호 가입에서 쓰던 표를 지워요 (이제 초대 코드로만 들어와요)
drop table if exists public.signup_attempts;

-- AI를 쓴 기록 (ai 기능만 써요. 한 사람이 하루 한도를 다 쓰지 않게)
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  at timestamptz not null default now()
);
create index if not exists ai_usage_user_at on public.ai_usage (user_id, at desc);

-- ───────────── 3단계 추가 (2026-11) ─────────────
-- 팀이 함께 쓰는 설정: 슬라이드 모양(look), 곡 색(songColors), 자막 양식(fmt), 말씀 설정(bset),
-- 저장한 양식(mine), 배경 사진·로고(media.song / media.word / media.logo)
create table if not exists public.team_settings (
  key             text primary key,
  value           jsonb,
  updated_by_name text,
  updated_at      timestamptz not null default now()
);
-- 탈퇴 처리 중인지(14단계): 로그인한 사람(화면)은 이 표시를 켤 수 없어요
create or replace function public.forgetting() returns boolean
language sql stable as $$ select auth.uid() is null and coalesce(current_setting('hogam.forget', true), '') = '1' $$;
create or replace function public.stamp_setting() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.forgetting() then return new; end if; -- 탈퇴 처리 중엔 이름만 바꿔요 (14단계)
  if tg_op = 'UPDATE' and new.church_id is distinct from old.church_id then raise exception '다른 교회로 옮길 수 없어요'; end if;
  new.updated_by_name := public.my_name(new.church_id);
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists team_settings_stamp on public.team_settings;
create trigger team_settings_stamp before insert or update on public.team_settings for each row execute function public.stamp_setting();

-- ───────────── 4단계 추가 (2026-11): 곡 보관함 강화 ─────────────
-- 찬송가 번호, 가사를 확인한 사람·때. 가사가 바뀌면 '확인됨'은 저절로 풀려요.
alter table public.songs add column if not exists hymn        int;
alter table public.songs add column if not exists verified_by text;
alter table public.songs add column if not exists verified_at timestamptz;
create or replace function public.song_verify_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.forgetting() then return new; end if; -- 탈퇴 처리 중엔 이름만 바꿔요 (14단계)
  if tg_op = 'UPDATE' and new.result is distinct from old.result and new.verified_at is not distinct from old.verified_at then
    new.verified_by := null; new.verified_at := null;           -- 가사가 바뀌었으니 다시 확인해야 해요
  elsif new.verified_at is not null and (tg_op = 'INSERT' or old.verified_at is null or new.verified_at is distinct from old.verified_at) then
    new.verified_by := public.my_name(new.church_id); new.verified_at := now(); -- 확인한 사람은 서버가 직접 적어요
  elsif new.verified_at is null then
    new.verified_by := null;
  else
    new.verified_by := old.verified_by;                          -- 확인한 사람 이름을 화면에서 바꿀 수 없게
  end if;
  return new;
end $$;

-- 누가 고쳤는지는 서버가 직접 적어요 (화면에서 이름을 꾸며 넣을 수 없게)
create or replace function public.stamp_editor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.forgetting() then return new; end if; -- 탈퇴 처리 중엔 이름만 바꿔요 (14단계)
  -- 두 교회에 속한 사람이 한 교회 것을 다른 교회로 옮기지 못하게
  if tg_op = 'UPDATE' and new.church_id is distinct from old.church_id then raise exception '다른 교회로 옮길 수 없어요'; end if;
  new.updated_by_name := public.my_name(new.church_id);
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_by_name := new.updated_by_name;
    new.created_at := now();
    new.version := 1;
  else
    new.created_by_name := old.created_by_name;
    new.created_at := old.created_at;
    new.version := coalesce(old.version, 0) + 1;
  end if;
  return new;
end $$;

-- 바뀔 때마다 편집 기록을 남겨요. 같은 사람이 같은 것을 10분 안에 계속 고치면 한 줄로 묶어요.
create or replace function public.log_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_type text := case tg_table_name when 'songs' then 'song' else 'service' end;
  v_id   text;
  v_sum  text;
  v_act  text := case tg_op when 'INSERT' then 'create' when 'UPDATE' then 'edit' else 'delete' end;
  v_last bigint;
  -- 고치거나 지울 때는 바뀌기 전 모습을 남겨요 (10분 안에 이어 고친 것은 처음 모습이 남아요)
  v_before jsonb := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) else null end;
  v_church uuid := case tg_op when 'DELETE' then old.church_id else new.church_id end;
  v_name text := public.my_name(v_church);
begin
  if public.forgetting() then return null; end if; -- 탈퇴 처리 중엔 기록을 남기지 않아요 (14단계)
  if tg_op = 'DELETE' then
    if tg_table_name = 'songs' then v_id := old.title; v_sum := old.title;
    else v_id := old.id; v_sum := old.name; end if;
  else
    if tg_table_name = 'songs' then v_id := new.title; v_sum := new.title;
    else v_id := new.id; v_sum := new.name; end if;
  end if;
  -- 휴지통에 넣기·되돌리기는 내용 고치기와 따로 적어요
  if tg_table_name = 'services' and tg_op = 'UPDATE' then
    if old.deleted_at is null and new.deleted_at is not null then v_act := 'delete';
    elsif old.deleted_at is not null and new.deleted_at is null then v_act := 'restore'; end if;
  end if;
  if v_act = 'edit' then
    select id into v_last from public.edit_log
      where user_id = auth.uid() and church_id = v_church and target_type = v_type and target_id = v_id
        and action in ('edit','create') and at > now() - interval '10 minutes'
      order by at desc limit 1;
    if v_last is not null then
      update public.edit_log set at = now(), summary = v_sum where id = v_last;
      return null;
    end if;
  end if;
  insert into public.edit_log (church_id, user_id, name, action, target_type, target_id, summary, before)
    values (v_church, auth.uid(), v_name, v_act, v_type, v_id, v_sum, v_before);
  return null;
end $$;

-- 예배 기록 저장: 내가 본 판(p_base)이 서버의 판과 같을 때만 저장해요.
-- 그사이 다른 사람이 고쳤으면 저장하지 않고 {ok:false, by:고친 사람}을 돌려줘요.
create or replace function public.save_service(
  p_id text, p_base int, p_name text, p_text text, p_results jsonb,
  p_verse_in text, p_b_title text, p_dirty boolean
) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare cur public.services;
begin
  -- 여러 교회에 속했는데 어느 교회인지 안 알리면 저장하지 않아요 (엉뚱한 교회에 들어가지 않게)
  if public.my_church() is null then raise exception '팀원만 저장할 수 있어요'; end if;
  select * into cur from public.services where id = p_id for update;
  if not found then
    insert into public.services (id, name, text, results, verse_in, b_title, dirty)
      values (p_id, p_name, p_text, p_results, p_verse_in, p_b_title, p_dirty)
      returning * into cur;
    return jsonb_build_object('ok', true, 'version', cur.version);
  end if;
  if p_base is distinct from cur.version then
    return jsonb_build_object('ok', false, 'version', cur.version, 'by', coalesce(cur.deleted_by_name, cur.updated_by_name), 'at', cur.updated_at, 'trashed', cur.deleted_at is not null);
  end if;
  update public.services
     set name = p_name, text = p_text, results = p_results, verse_in = p_verse_in, b_title = p_b_title, dirty = p_dirty,
         deleted_at = null -- 휴지통에 있던 것을 '내 글로 저장'하면 되살아나요
   where id = p_id
   returning * into cur;
  return jsonb_build_object('ok', true, 'version', cur.version);
end $$;

-- 편집 기록의 '되돌리기': 그 기록에 남은 바뀌기 전 모습으로 되돌려요. 지운 것도 되살려요.
-- 되돌린 일도 편집 기록에 남아서, 되돌리기를 다시 되돌릴 수 있어요.
create or replace function public.restore_from_log(p_log_id bigint) returns text
language plpgsql security invoker set search_path = public as $$
declare r public.edit_log; b jsonb;
begin
  if public.my_church() is null then raise exception '팀원만 되돌릴 수 있어요'; end if;
  select * into r from public.edit_log where id = p_log_id;
  if not found or r.before is null then return '되돌릴 내용이 없는 기록이에요'; end if;
  b := r.before;
  if r.target_type = 'song' then
    insert into public.songs (church_id, title, result, thumb)
      values (coalesce((b->>'church_id')::uuid, public.my_church()), b->>'title', b->'result', b->>'thumb')
      on conflict (church_id, title) do update set result = excluded.result, thumb = excluded.thumb;
    return '‘' || (b->>'title') || '’ 곡을 되돌렸어요';
  elsif r.target_type = 'service' then
    insert into public.services (church_id, id, name, text, results, verse_in, b_title, dirty)
      values (coalesce((b->>'church_id')::uuid, public.my_church()), b->>'id', coalesce(b->>'name',''), coalesce(b->>'text',''), coalesce(b->'results','[]'::jsonb),
              coalesce(b->>'verse_in',''), coalesce(b->>'b_title',''), coalesce((b->>'dirty')::boolean, false))
      on conflict (id) do update set name = excluded.name, text = excluded.text, results = excluded.results,
        verse_in = excluded.verse_in, b_title = excluded.b_title, dirty = excluded.dirty, deleted_at = null;
    return '‘' || coalesce(b->>'name','예배') || '’ 기록을 되돌렸어요';
  end if;
  return '되돌릴 수 없는 기록이에요';
end $$;

drop trigger if exists songs_stamp on public.songs;
create trigger songs_stamp before insert or update on public.songs for each row execute function public.stamp_editor();
drop trigger if exists songs_verify on public.songs;
create trigger songs_verify before insert or update on public.songs for each row execute function public.song_verify_guard();
drop trigger if exists songs_log on public.songs;
create trigger songs_log after insert or update or delete on public.songs for each row execute function public.log_change();

drop trigger if exists services_stamp on public.services;
create trigger services_stamp before insert or update on public.services for each row execute function public.stamp_editor();
drop trigger if exists services_log on public.services;
create trigger services_log after insert or update or delete on public.services for each row execute function public.log_change();

-- ───────────── 접근 규칙: 팀원만 ─────────────
alter table public.members  enable row level security;
alter table public.songs    enable row level security;
alter table public.services enable row level security;
alter table public.edit_log enable row level security;
-- 아래 ai_usage 는 서버 기능(service_role)만 써요. 규칙을 하나도 두지 않아서 화면에서는 읽지도 쓰지도 못해요.
alter table public.ai_usage        enable row level security;
alter table public.team_settings   enable row level security;

-- 누가 무엇을 보고 쓰는지 정하는 규칙은 맨 아래 '6단계'에 모아 뒀어요 (교회 칸이 생긴 뒤라야 만들 수 있어서요).

-- ───────────── 다른 사람이 고친 것을 바로 보기 ─────────────
do $$ begin
  begin alter publication supabase_realtime add table public.songs;    exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.services; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.edit_log; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.team_settings; exception when duplicate_object then null; end;
end $$;

-- ───────────── 잠들지 않게 깨우는 신호 (GitHub가 사흘마다 불러요) ─────────────
create or replace function public.ping() returns int language sql stable as $$ select 1 $$;
grant execute on function public.ping() to anon, authenticated;

-- ───────────── 관리자용: 암호를 잊은 팀원 암호 바꾸기 ─────────────
-- SQL Editor에서만 쓰세요:  select public.reset_password('김목자', '새암호123');
create or replace function public.reset_password(p_name text, p_new text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v_uid uuid;
begin
  if (select count(*) from public.members where name = p_name) > 1 then
    return '같은 이름이 여러 교회에 있어요. Authentication › Users 에서 바꿔 주세요';
  end if;
  select user_id into v_uid from public.members where name = p_name;
  if v_uid is null then return '그 이름의 팀원이 없어요'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf')) where id = v_uid;
  return p_name || ' 님의 암호를 바꿨어요';
end $$;
revoke execute on function public.reset_password(text, text) from public, anon, authenticated;
revoke execute on function public.my_name() from anon;

-- ───────────── 서버와 화면이 표를 쓸 수 있게 허락 ─────────────
-- (2026년 5월 이후 만든 Supabase 프로젝트는 표를 자동으로 열어 주지 않아서, 직접 허락해야 해요)
grant usage on schema public to anon, authenticated, service_role;
grant select on public.members to authenticated;
grant select, insert, update, delete on public.members, public.songs, public.services, public.edit_log to service_role;
grant select, insert, update, delete on public.songs, public.services to authenticated;
grant select on public.edit_log to authenticated;
grant select, insert, delete on public.ai_usage to service_role;
grant select, insert, update, delete on public.team_settings to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
revoke execute on function public.save_service(text, int, text, text, jsonb, text, text, boolean) from public, anon;
revoke execute on function public.restore_from_log(bigint) from public, anon;
grant execute on function public.save_service(text, int, text, text, jsonb, text, text, boolean) to authenticated;
grant execute on function public.restore_from_log(bigint) to authenticated;
grant execute on function public.is_member(), public.my_name() to authenticated, service_role;
grant execute on function public.ping() to anon, authenticated;

-- ───────────── 5단계 추가 (2026-11-22): 교회별 공간 ① 교회 칸 ─────────────
-- 서버 하나에 여러 교회가 들어올 준비예요. 지금 있는 것은 모두 옥수교회 것으로 옮겨요.
-- 이번 단계에서는 화면이 바뀌지 않아요. 교회끼리 서로 못 보게 잠그는 건 다음 단계예요.
create table if not exists public.churches (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  created_at timestamptz not null default now()
);
alter table public.churches add column if not exists suspended_at timestamptz; -- 멈춘 교회 (11단계)
-- 처음 만드는 서버에만 넣어요. 교회가 하나라도 있으면 안 넣어요 (실제 서버의 옛 옥수교회는 2026-11-25에 지웠으니 되살아나지 않게)
insert into public.churches (id, name) select '00000000-0000-0000-0000-000000000001', '옥수교회'
  where not exists (select 1 from public.churches);

alter table public.members       add column if not exists church_id uuid references public.churches;
alter table public.songs         add column if not exists church_id uuid references public.churches;
alter table public.services      add column if not exists church_id uuid references public.churches;
alter table public.team_settings add column if not exists church_id uuid references public.churches;
alter table public.edit_log      add column if not exists church_id uuid references public.churches;
-- 교회 표시를 붙이는 건 '고친 것'이 아니라서, 그동안 고친 사람·편집 기록 남기기를 꺼 둬요
-- (안 끄면 곡마다 이름 없는 '고침' 기록이 생기고 고친 사람·때·판 번호가 바뀌어요. 2026-11-22 실제로 겪음)
alter table public.songs         disable trigger user;
alter table public.services      disable trigger user;
alter table public.team_settings disable trigger user;
update public.members       set church_id = '00000000-0000-0000-0000-000000000001' where church_id is null;
update public.songs         set church_id = '00000000-0000-0000-0000-000000000001' where church_id is null;
update public.services      set church_id = '00000000-0000-0000-0000-000000000001' where church_id is null;
update public.team_settings set church_id = '00000000-0000-0000-0000-000000000001' where church_id is null;
update public.edit_log      set church_id = '00000000-0000-0000-0000-000000000001' where church_id is null;
alter table public.songs         enable trigger user;
alter table public.services      enable trigger user;
alter table public.team_settings enable trigger user;

-- 화면이 요청마다 'x-church'로 알리는 지금 교회. 안 알리면 null, 이상한 값이면 없는 교회(0번)로 봐요.
create or replace function public.req_church() returns uuid
language sql stable set search_path = public as $$
  select case when h is null or h = '' then null
              when h ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then h::uuid
              else '00000000-0000-0000-0000-000000000000'::uuid end
    from (select nullif(current_setting('request.headers', true), '')::json ->> 'x-church' as h) x;
$$;
revoke execute on function public.req_church() from public, anon, authenticated;

-- 지금 로그인한 사람의 지금 교회. 알린 교회의 팀원이 아니면 null.
-- 안 알렸을 때는 한 교회에만 속한 사람만 그 교회로 봐요 (여러 곳이면 짐작하지 않아요).
create or replace function public.my_church() returns uuid
language sql stable security definer set search_path = public as $$
  select case when count(*) = 1 then (array_agg(church_id))[1] end
    from public.members
   where user_id = auth.uid() and (public.req_church() is null or church_id = public.req_church())
     and church_id in (select id from public.churches where suspended_at is null);
$$;
create or replace function public.my_name(c uuid) returns text
language sql stable security definer set search_path = public as $$
  select name from public.members where user_id = auth.uid() and church_id = c;
$$;
create or replace function public.my_name() returns text
language sql stable security definer set search_path = public as $$
  select public.my_name(public.my_church());
$$;
revoke execute on function public.my_name(uuid) from public, anon;
grant execute on function public.my_name(uuid) to authenticated, service_role;
revoke execute on function public.my_church() from public, anon;
grant execute on function public.my_church() to authenticated, service_role;

-- 새로 저장하는 것은 서버가 교회를 채워요. 그래서 화면 코드는 그대로 둬요.
alter table public.songs         alter column church_id set default public.my_church();
alter table public.services      alter column church_id set default public.my_church();
alter table public.team_settings alter column church_id set default public.my_church();
-- 임시: 옛 가입은 교회를 몰라서 옥수교회로 넣었어요. 이 기본값은 8단계에서 없애요.
alter table public.members  alter column church_id set default coalesce(public.my_church(), '00000000-0000-0000-0000-000000000001');
alter table public.edit_log alter column church_id set default coalesce(public.my_church(), '00000000-0000-0000-0000-000000000001');
alter table public.members       alter column church_id set not null;
alter table public.songs         alter column church_id set not null;
alter table public.services      alter column church_id set not null;
alter table public.team_settings alter column church_id set not null;
alter table public.edit_log      alter column church_id set not null;

-- 곡 이름·설정 이름은 교회 안에서만 겹치지 않으면 돼요
do $$ begin
  if (select array_length(indkey::int2[], 1) from pg_index where indrelid = 'public.songs'::regclass and indisprimary) = 1 then
    alter table public.songs drop constraint songs_pkey, add primary key (church_id, title);
  end if;
  if (select array_length(indkey::int2[], 1) from pg_index where indrelid = 'public.team_settings'::regclass and indisprimary) = 1 then
    alter table public.team_settings drop constraint team_settings_pkey, add primary key (church_id, key);
  end if;
end $$;
create index if not exists services_church on public.services (church_id, updated_at desc);
create index if not exists edit_log_church_at on public.edit_log (church_id, at desc);

alter table public.churches enable row level security;
grant select on public.churches to authenticated;
grant select, insert, update, delete on public.churches to service_role;

-- ───────────── 6단계 추가 (2026-11-22): 교회별 공간 ② 교회끼리 잠그기 ─────────────
-- 예배·곡·설정·편집 기록·팀원 목록을 '내가 속한 교회 것'만 보고 쓸 수 있게 해요.
-- 다른 교회 것을 고치거나, 내 것을 다른 교회로 옮기는 것도 막아요.
-- 화면이 지금 교회를 알리면 그 교회 것만, 안 알리면(실시간 알림은 알릴 수 없어요) 내가 속한 교회 것만 열려요.
create or replace function public.in_church(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members m join public.churches ch on ch.id = m.church_id
                  where m.user_id = auth.uid() and m.church_id = c and ch.suspended_at is null)
     and (public.req_church() is null or c = public.req_church());
$$;
revoke execute on function public.in_church(uuid) from public, anon;
grant execute on function public.in_church(uuid) to authenticated, service_role;
create or replace function public.belongs_to(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid() and church_id = c);
$$;
revoke execute on function public.belongs_to(uuid) from public, anon;
grant execute on function public.belongs_to(uuid) to authenticated, service_role;

drop policy if exists "팀원은 팀 설정을 써요"   on public.team_settings;
drop policy if exists "팀원은 팀원 목록을 봐요" on public.members;
drop policy if exists "팀원은 곡 보관함을 써요" on public.songs;
drop policy if exists "팀원은 예배 기록을 써요" on public.services;
drop policy if exists "팀원은 편집 기록을 봐요" on public.edit_log;
drop policy if exists "팀원은 자기 교회를 봐요" on public.churches;

drop policy if exists "우리 교회 설정만 써요" on public.team_settings;
create policy "우리 교회 설정만 써요" on public.team_settings for all
  using (public.in_church(church_id)) with check (public.in_church(church_id));
drop policy if exists "우리 교회 곡만 써요" on public.songs;
create policy "우리 교회 곡만 써요" on public.songs for all
  using (public.in_church(church_id)) with check (public.in_church(church_id));
drop policy if exists "우리 교회 예배만 써요" on public.services;
create policy "우리 교회 예배만 써요" on public.services for all
  using (public.in_church(church_id)) with check (public.in_church(church_id));
drop policy if exists "우리 교회 편집 기록만 봐요" on public.edit_log;
create policy "우리 교회 편집 기록만 봐요" on public.edit_log for select using (public.in_church(church_id));
drop policy if exists "우리 교회 팀원만 봐요" on public.members;
create policy "우리 교회 팀원만 봐요" on public.members for select
  using (user_id = auth.uid() or public.in_church(church_id)); -- 내 줄은 어느 교회든 (교회 목록)
drop policy if exists "내가 속한 교회만 봐요" on public.churches;
create policy "내가 속한 교회만 봐요" on public.churches for select using (public.belongs_to(id)); -- 교회 목록이라 지금 교회와 상관없이

-- ───────────── 7단계 추가 (2026-11-22): 교회별 공간 ③ 접속 중 표시를 잠긴 방으로 ─────────────
-- 화면의 '지금 접속 중인 팀원'은 'online:교회번호' 방을 써요. 그 교회 팀원만 들어와서 보고 알릴 수 있어요.
-- (예전 방 'hogam-online'은 누구나 들어올 수 있어서 팀원 이름이 밖에서 보였어요)
drop policy if exists "우리 교회 접속 방만 봐요" on realtime.messages;
-- 읽기에 broadcast도 넣어야 방에 들어갈 수 있어요 (실시간 서버가 들어올 때 둘 다 확인해요. 2026-11-22 시험에서 확인)
create policy "우리 교회 접속 방만 봐요" on realtime.messages for select to authenticated
  using (realtime.messages.extension in ('presence', 'broadcast')
         and realtime.topic() in (select 'online:' || church_id from public.members where user_id = auth.uid() and public.in_church(church_id)));
drop policy if exists "우리 교회 접속 방에만 알려요" on realtime.messages;
create policy "우리 교회 접속 방에만 알려요" on realtime.messages for insert to authenticated
  with check (realtime.messages.extension = 'presence'
              and realtime.topic() in (select 'online:' || church_id from public.members where user_id = auth.uid() and public.in_church(church_id)));

-- ───────────── 8단계 추가 (2026-11-23): 교회별 공간 ④ 카카오 로그인 + 초대 코드로 교회 들어가기 ─────────────
-- 로그인은 카카오(또는 옛 팀원의 이름+암호). 로그인한 사람이 초대 코드와 '교회에서 쓸 이름'을 넣으면 그 교회 팀원이 돼요.
-- 초대 코드: 교회마다 한 번에 하나. 헷갈리는 글자(0·O·1·I)를 뺀 8글자. 그 교회 팀원만 볼 수 있어요 (churches 규칙).
create or replace function public.new_invite_code() returns text
language sql volatile set search_path = public, extensions as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 32), 1), '' order by i)
    from (select extensions.gen_random_bytes(8) b) x, generate_series(0, 7) i;
$$;
alter table public.churches add column if not exists invite_code text;
-- 코드는 '팀원 초대'를 누를 때 생기고 7일 뒤 막혀요 (11단계 get_invite)
create unique index if not exists churches_invite_code on public.churches (invite_code);

-- 이름은 교회 안에서만 안 겹치면 돼요 (서버 전체에서 하나만이던 것을 풀어요)
alter table public.members drop constraint if exists members_name_key;
create unique index if not exists members_church_name on public.members (church_id, name);
-- 가입 때 옥수교회로 넣던 임시 기본값을 없애요. 이제 교회는 초대 코드로만 정해져요.
alter table public.members  alter column church_id drop default;
alter table public.edit_log alter column church_id set default public.my_church();

-- 초대 코드를 틀린 기록 (join_church만 써요. 화면에서는 볼 수 없어요)
create table if not exists public.join_attempts (
  id      bigint generated always as identity primary key,
  user_id uuid not null,
  at      timestamptz not null default now()
);
create index if not exists join_attempts_user_at on public.join_attempts (user_id, at desc);
alter table public.join_attempts enable row level security;

-- 교회 들어가기: 맞는 초대 코드 + 2~10글자 이름이면 팀원으로 넣어요.
-- 틀린 코드는 기록이 남아야 해서 오류를 던지지 않고 {ok:false, error:…}로 돌려줘요.
create or replace function public.join_church(p_code text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_ch   public.churches;
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  if v_uid is null then raise exception '먼저 로그인해 주세요'; end if;
  if not public.agreed() then return jsonb_build_object('ok', false, 'error', '이용약관과 개인정보 처리방침에 먼저 동의해 주세요'); end if; -- 14단계
  if (select count(*) from public.join_attempts where user_id = v_uid and at > now() - interval '15 minutes') >= 5 then
    return jsonb_build_object('ok', false, 'error', '초대 코드를 여러 번 틀렸어요. 15분 뒤에 다시 해 주세요');
  end if;
  select * into v_ch from public.churches where invite_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
     and invite_expires_at > now() for update; -- 내보내기와 동시에, 또 두 사람이 한꺼번에 들어와 한도를 넘지 못하게 잠가요
  if not found then
    insert into public.join_attempts (user_id) values (v_uid);
    delete from public.join_attempts where at < now() - interval '1 day';
    return jsonb_build_object('ok', false, 'error', '초대 코드가 맞지 않거나 기한이 지났어요. 새 링크를 받아 주세요');
  end if;
  if v_ch.suspended_at is not null then
    return jsonb_build_object('ok', false, 'error', '지금은 쉬고 있는 교회예요');
  end if;
  if exists (select 1 from public.members where user_id = v_uid and church_id = v_ch.id) then
    return jsonb_build_object('ok', false, 'error', '이미 이 교회에 들어가 있어요');
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 10 then
    return jsonb_build_object('ok', false, 'error', '이름은 2~10글자로 적어 주세요');
  end if;
  if (select count(*) from public.members where church_id = v_ch.id) >= v_ch.member_limit then -- 한도는 13단계
    return jsonb_build_object('ok', false, 'error', '이 교회는 팀원이 다 찼어요. 교회 관리자에게 알려 주세요');
  end if;
  begin
    insert into public.members (user_id, name, church_id) values (v_uid, v_name, v_ch.id);
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', '이 교회에 같은 이름이 있어요. 이름 뒤에 직분이나 숫자를 붙여 주세요');
  end;
  insert into public.edit_log (church_id, user_id, name, action, target_type, target_id, summary)
    values (v_ch.id, v_uid, v_name, 'join', 'member', v_name, v_name);
  return jsonb_build_object('ok', true, 'church', v_ch.name, 'church_id', v_ch.id);
end $$;
revoke execute on function public.join_church(text, text) from public, anon;
grant execute on function public.join_church(text, text) to authenticated;
revoke execute on function public.new_invite_code() from public, anon, authenticated;


-- ───────────── 9단계 추가 (2026-11-24): 교회별 공간 ⑤ 한 사람이 여러 교회 · 새 교회 만들기 ─────────────
do $$ begin
  if (select array_length(indkey::int2[], 1) from pg_index where indrelid = 'public.members'::regclass and indisprimary) = 1 then
    alter table public.members drop constraint members_pkey, add primary key (user_id, church_id);
  end if;
end $$;
-- 만든 사람은 그 교회 관리자예요. 한 사람이 만들 수 있는 교회는 1곳.
alter table public.members  add column if not exists role text not null default 'member' check (role in ('member', 'admin'));
alter table public.churches add column if not exists created_by uuid references auth.users on delete set null;
create unique index if not exists churches_created_by on public.churches (created_by);

create or replace function public.create_church(p_church text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_ch     public.churches;
  v_church text := regexp_replace(btrim(coalesce(p_church, '')), '\s+', ' ', 'g');
  v_name   text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  if v_uid is null then raise exception '먼저 로그인해 주세요'; end if;
  if not public.agreed() then return jsonb_build_object('ok', false, 'error', '이용약관과 개인정보 처리방침에 먼저 동의해 주세요'); end if; -- 14단계
  if char_length(v_church) < 2 or char_length(v_church) > 20 then
    return jsonb_build_object('ok', false, 'error', '교회 이름은 2~20글자로 적어 주세요');
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 10 then
    return jsonb_build_object('ok', false, 'error', '이름은 2~10글자로 적어 주세요');
  end if;
  insert into public.churches (name, created_by) values (v_church, v_uid)
    on conflict (created_by) do nothing returning * into v_ch;
  if v_ch.id is null then
    return jsonb_build_object('ok', false, 'error', '교회는 한 사람이 한 곳만 만들 수 있어요');
  end if;
  insert into public.members (user_id, name, church_id, role) values (v_uid, v_name, v_ch.id, 'admin');
  insert into public.edit_log (church_id, user_id, name, action, target_type, target_id, summary)
    values (v_ch.id, v_uid, v_name, 'join', 'member', v_name, v_name);
  return jsonb_build_object('ok', true, 'church', v_ch.name, 'church_id', v_ch.id);
end $$;
revoke execute on function public.create_church(text, text) from public, anon;
grant execute on function public.create_church(text, text) to authenticated;

-- ───────────── 10단계 추가 (2026-11-24): 예배 휴지통 ─────────────
-- 예배를 지우면 휴지통 표시만 해요. 30일이 지나면 편집 기록에 남은 그 예배 내용까지 서버가 지워요.
alter table public.services add column if not exists deleted_at      timestamptz;
alter table public.services add column if not exists deleted_by_name text;
create index if not exists services_trash on public.services (deleted_at) where deleted_at is not null;

-- 지운 때·지운 사람은 서버가 적어요. 휴지통에 넣고 꺼내는 건 '고친 것'이 아니라서 고친 사람·때는 그대로 둬요.
create or replace function public.stamp_trash() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.forgetting() then return new; end if; -- 탈퇴 처리 중엔 이름만 바꿔요 (14단계)
  if tg_op = 'INSERT' then
    new.deleted_at := null; new.deleted_by_name := null;
    return new;
  end if;
  if new.deleted_at is null then
    new.deleted_by_name := null;
  elsif old.deleted_at is null then
    new.deleted_at := now(); new.deleted_by_name := public.my_name(new.church_id);
  else
    new.deleted_at := old.deleted_at; new.deleted_by_name := old.deleted_by_name;
  end if;
  if (old.deleted_at is not null or new.deleted_at is not null) -- 두 사람이 연달아 지워도
     and new.name = old.name and new.text = old.text and new.results = old.results
     and new.verse_in = old.verse_in and new.b_title = old.b_title then
    new.updated_at := old.updated_at; new.updated_by_name := old.updated_by_name;
  end if;
  return new;
end $$;
-- 이름순으로 실행돼서 services_stamp 다음에 돌아요
drop trigger if exists services_trash on public.services;
create trigger services_trash before insert or update on public.services for each row execute function public.stamp_trash();

-- 완전히 지우기: 예배와 편집 기록에 남은 그 예배 내용을 지우고, 이름만 한 줄 남겨요 (화면에서는 못 불러요)
create or replace function public.purge_one(p_church uuid, p_id text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare v_sum text;
begin
  delete from public.services where church_id = p_church and id = p_id and deleted_at is not null returning name into v_sum;
  if not found then return; end if;
  delete from public.edit_log where church_id = p_church and target_type = 'service' and target_id = p_id;
  insert into public.edit_log (church_id, user_id, name, action, target_type, target_id, summary)
    values (p_church, auth.uid(), p_name, 'purge', 'service', p_id, v_sum);
end $$;
revoke execute on function public.purge_one(uuid, text, text) from public, anon, authenticated;

create or replace function public.purge_service(p_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_ch uuid := public.my_church();
begin
  if v_ch is null then raise exception '팀원만 지울 수 있어요'; end if;
  if not public.is_admin(v_ch) then raise exception '교회 관리자만 완전히 지울 수 있어요'; end if;
  if not exists (select 1 from public.services where church_id = v_ch and id = p_id and deleted_at is not null) then return false; end if;
  perform public.purge_one(v_ch, p_id, public.my_name(v_ch));
  return true;
end $$;
revoke execute on function public.purge_service(text) from public, anon;
grant execute on function public.purge_service(text) to authenticated;

create or replace function public.purge_old_trash() returns int
language plpgsql security definer set search_path = public as $$
declare s record; n int := 0;
begin
  for s in select church_id, id from public.services where deleted_at < now() - interval '30 days' loop
    perform public.purge_one(s.church_id, s.id, '자동 정리');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.purge_old_trash() from public, anon, authenticated;

-- 날마다 새벽 3시 20분(한국)에 서버가 스스로 돌려요
create extension if not exists pg_cron;
select cron.schedule('hogam-purge-trash', '20 18 * * *', 'select public.purge_old_trash()');

-- ───────────── 11단계 추가 (2026-11-24): 교회 관리자 · 7일 초대 링크 · 전체 관리자 ─────────────
-- 초대 코드: 처음 적용할 때 기한 없는 옛 코드는 모두 막아요.
alter table public.churches alter column invite_code drop not null;
alter table public.churches alter column invite_code drop default;
alter table public.churches add column if not exists invite_expires_at timestamptz;
update public.churches set invite_code = null where invite_expires_at is null and invite_code is not null;

-- 전체 관리자. 화면에서는 읽지도 쓰지도 못하고, SQL Editor에서만 넣어요:
--   insert into public.super_admins (user_id) values ('계정 번호');
create table if not exists public.super_admins (user_id uuid primary key references auth.users on delete cascade);
alter table public.super_admins enable row level security;
revoke all on public.super_admins from public, anon, authenticated;

create or replace function public.is_super() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.super_admins where user_id = auth.uid());
$$;
create or replace function public.is_admin(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.in_church(c) and exists (select 1 from public.members where user_id = auth.uid() and church_id = c and role = 'admin');
$$;

-- 초대 코드 받기 (팀원 모두): 살아 있는 코드가 있으면 그것, 없으면 새로 만들어요.
create or replace function public.get_invite() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_ch public.churches;
begin
  select * into v_ch from public.churches where id = public.my_church() for update;
  if not found or not public.in_church(v_ch.id) then raise exception '팀원만 초대할 수 있어요'; end if;
  if v_ch.invite_code is null or v_ch.invite_expires_at is null or v_ch.invite_expires_at <= now() then
    update public.churches set invite_code = public.new_invite_code(), invite_expires_at = now() + interval '7 days'
     where id = v_ch.id returning * into v_ch;
  end if;
  return jsonb_build_object('code', v_ch.invite_code, 'expires_at', v_ch.invite_expires_at);
end $$;

-- 교회 줄을 잠그고 관리 권한을 확인해요. 잠그는 까닭: 두 관리자가 동시에 서로 내려서 관리자가 없어지지 않게.
create or replace function public.lock_for_admin(p_church uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from public.churches where id = p_church for update;
  if not found or not (public.is_admin(p_church) or public.is_super()) then raise exception '교회 관리자만 할 수 있어요'; end if;
end $$;

-- 내보내기: 그 교회에서만 빠져요. 만든 예배·곡은 남고, 초대 링크는 바로 막혀요.
create or replace function public.remove_member(p_church uuid, p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v public.members;
begin
  perform public.lock_for_admin(p_church);
  if p_user = auth.uid() then return jsonb_build_object('ok', false, 'error', '나 자신은 내보낼 수 없어요'); end if;
  select * into v from public.members where church_id = p_church and user_id = p_user;
  if not found then return jsonb_build_object('ok', false, 'error', '이미 나간 팀원이에요'); end if;
  if v.role = 'admin' and (select count(*) from public.members where church_id = p_church and role = 'admin') = 1 then
    return jsonb_build_object('ok', false, 'error', '마지막 관리자예요. 다른 관리자를 먼저 세워 주세요');
  end if;
  delete from public.members where church_id = p_church and user_id = p_user;
  update public.churches set invite_code = null, invite_expires_at = null where id = p_church;
  insert into public.edit_log (church_id, user_id, name, action, target_type, target_id, summary)
    values (p_church, auth.uid(), coalesce(public.my_name(p_church), '전체 관리자'), 'remove', 'member', v.name, v.name);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.set_admin(p_church uuid, p_user uuid, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v public.members;
begin
  if p_on is null then raise exception '값이 비었어요'; end if;
  perform public.lock_for_admin(p_church);
  select * into v from public.members where church_id = p_church and user_id = p_user;
  if not found then return jsonb_build_object('ok', false, 'error', '이미 나간 팀원이에요'); end if;
  if (v.role = 'admin') = p_on then return jsonb_build_object('ok', true); end if;
  if not p_on and (select count(*) from public.members where church_id = p_church and role = 'admin') = 1 then
    return jsonb_build_object('ok', false, 'error', '마지막 관리자예요. 다른 관리자를 먼저 세워 주세요');
  end if;
  update public.members set role = case when p_on then 'admin' else 'member' end where church_id = p_church and user_id = p_user;
  insert into public.edit_log (church_id, user_id, name, action, target_type, target_id, summary)
    values (p_church, auth.uid(), coalesce(public.my_name(p_church), '전체 관리자'), case when p_on then 'admin_on' else 'admin_off' end, 'member', v.name, v.name);
  return jsonb_build_object('ok', true);
end $$;

-- 전체 관리 화면: 교회 이름·팀원까지만. 예배·곡 내용을 여는 길은 만들지 않아요.
create or replace function public.super_churches() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'created_at', c.created_at, 'suspended_at', c.suspended_at,
            'members', (select count(*) from public.members m where m.church_id = c.id)) order by c.created_at), '[]'::jsonb) from public.churches c);
end $$;
create or replace function public.super_members(p_church uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', m.name, 'role', m.role, 'joined_at', m.joined_at) order by m.joined_at), '[]'::jsonb)
            from public.members m where m.church_id = p_church);
end $$;
create or replace function public.set_suspended(p_church uuid, p_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception '전체 관리자만 할 수 있어요'; end if;
  if p_on is null then raise exception '값이 비었어요'; end if;
  update public.churches set suspended_at = case when p_on then coalesce(suspended_at, now()) end,
         invite_code = null, invite_expires_at = null where id = p_church;
  return found;
end $$;

create or replace function public.clear_old_invites() returns void
language sql security definer set search_path = public as $$
  update public.churches set invite_code = null, invite_expires_at = null where invite_expires_at <= now();
$$;
revoke execute on function public.clear_old_invites(), public.lock_for_admin(uuid) from public, anon, authenticated;
revoke execute on function public.is_super(), public.is_admin(uuid), public.get_invite(), public.remove_member(uuid, uuid), public.set_admin(uuid, uuid, boolean),
  public.super_churches(), public.super_members(uuid), public.set_suspended(uuid, boolean) from public, anon;
grant execute on function public.is_super(), public.is_admin(uuid), public.get_invite(), public.remove_member(uuid, uuid), public.set_admin(uuid, uuid, boolean),
  public.super_churches(), public.super_members(uuid), public.set_suspended(uuid, boolean) to authenticated;

-- 예배는 휴지통으로만 지워요. 바로 지우기를 닫아야 '완전히 지우기는 관리자만'이 지켜져요.
revoke delete on public.services from authenticated;

select cron.schedule('hogam-clear-invites', '25 18 * * *', 'select public.clear_old_invites()');

-- ───────────── 12단계 추가 (2026-11-24): 전체 관리 카드 · 교회별 AI 횟수 · 용량 ─────────────
-- 누가 썼는지(ai_usage)는 3일, 교회별 하루 횟수(ai_daily)는 13개월만 남겨요. 지난 사용은 교회를 몰라서 0부터 세요.
alter table public.ai_usage add column if not exists church_id uuid references public.churches on delete cascade;
create table if not exists public.ai_daily (
  church_id uuid not null references public.churches on delete cascade,
  day       date not null,             -- 한국 날짜
  n         int not null default 0,
  last_at   timestamptz not null default now(),
  primary key (church_id, day)
);
alter table public.ai_daily enable row level security;
revoke all on public.ai_daily from public, anon, authenticated;
-- 호감만 보는 메모. churches 는 팀원도 볼 수 있어서 따로 둬요.
create table if not exists public.church_memos (
  church_id uuid primary key references public.churches on delete cascade,
  memo      text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.church_memos enable row level security;
revoke all on public.church_memos from public, anon, authenticated;

-- AI를 쓸 때 ai 함수(service_role)만 불러요. 교회를 안 알렸으면 한 교회에만 속한 사람만 그 교회로 봐요.
create or replace function public.ai_church(p_user uuid, p_church uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select case when count(*) = 1 then (array_agg(m.church_id))[1] end
    from public.members m join public.churches c on c.id = m.church_id
   where m.user_id = p_user and c.suspended_at is null and (p_church is null or m.church_id = p_church);
$$;
create or replace function public.log_ai(p_user uuid, p_church uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.ai_usage (user_id, church_id) values (p_user, p_church);
  insert into public.ai_daily (church_id, day, n) values (p_church, (now() at time zone 'Asia/Seoul')::date, 1)
    on conflict (church_id, day) do update set n = ai_daily.n + 1, last_at = now();
end $$;
create or replace function public.clear_old_ai() returns void
language sql security definer set search_path = public as $$
  delete from public.ai_usage where at < now() - interval '3 days';
  delete from public.ai_daily where day < (now() at time zone 'Asia/Seoul')::date - interval '13 months';
$$;

-- 마지막 사용: 그 교회 사람이 남긴 편집 기록과 AI 사용 중 가장 최근 (교회 밖 전체 관리자가 한 일은 빼요)
create or replace function public.church_last_used(c uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select greatest(
    (select max(l.at) from public.edit_log l where l.church_id = c and l.user_id is not null
        and not (l.user_id in (select user_id from public.super_admins)
                 and l.user_id not in (select user_id from public.members where church_id = c))),
    (select max(d.last_at) from public.ai_daily d where d.church_id = c));
$$;
-- 용량(바이트, 어림): 저장된 칸의 크기를 더해요. 내용은 내보내지 않아요.
create or replace function public.church_bytes(c uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'media',    (select coalesce(sum(pg_column_size(value)), 0) from public.team_settings where church_id = c and key like 'media.%'),
    'settings', (select coalesce(sum(pg_column_size(value)), 0) from public.team_settings where church_id = c and key not like 'media.%'),
    'services', (select coalesce(sum(coalesce(pg_column_size(text), 0) + coalesce(pg_column_size(results), 0) + coalesce(pg_column_size(verse_in), 0)), 0) from public.services where church_id = c),
    'songs',    (select coalesce(sum(coalesce(pg_column_size(result), 0) + coalesce(pg_column_size(thumb), 0)), 0) from public.songs where church_id = c),
    'log',      (select coalesce(sum(coalesce(pg_column_size(before), 0) + coalesce(pg_column_size(summary), 0)), 0) from public.edit_log where church_id = c));
$$;

-- 전체 관리 화면: 숫자와 이름만. 새 칸을 넣으면 supabase/tests/church-admin.sql 의 허용 목록도 같이 고쳐요.
create or replace function public.super_churches() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'created_at', c.created_at, 'suspended_at', c.suspended_at,
            'members',  (select count(*) from public.members m where m.church_id = c.id),
            'admins',   (select count(*) from public.members m where m.church_id = c.id and m.role = 'admin'),
            'services', (select count(*) from public.services s where s.church_id = c.id and s.deleted_at is null),
            'songs',    (select count(*) from public.songs s where s.church_id = c.id),
            'ai_month', (select coalesce(sum(d.n), 0) from public.ai_daily d where d.church_id = c.id and d.day >= date_trunc('month', v_today)),
            'ai_today', (select coalesce(sum(d.n), 0) from public.ai_daily d where d.church_id = c.id and d.day = v_today),
            'bytes',    (select sum(v::bigint) from jsonb_each_text(public.church_bytes(c.id)) x(k, v)),
            'last_used', public.church_last_used(c.id)) order by c.created_at), '[]'::jsonb) from public.churches c);
end $$;
create or replace function public.super_church(p_church uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return jsonb_build_object(
    'memo',  coalesce((select memo from public.church_memos where church_id = p_church), ''),
    'bytes', public.church_bytes(p_church),
    'ai_days', (select jsonb_agg(coalesce(d.n, 0) order by g.i desc) from generate_series(0, 13) g(i)
                  left join public.ai_daily d on d.church_id = p_church and d.day = v_today - g.i));
end $$;
create or replace function public.super_set_memo(p_church uuid, p_memo text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception '전체 관리자만 할 수 있어요'; end if;
  if p_memo is null or char_length(p_memo) > 2000 then raise exception '메모는 2000글자까지 적을 수 있어요'; end if;
  insert into public.church_memos (church_id, memo) values (p_church, p_memo)
    on conflict (church_id) do update set memo = excluded.memo, updated_at = now();
  return true;
end $$;
revoke execute on function public.ai_church(uuid, uuid), public.log_ai(uuid, uuid), public.clear_old_ai(), public.church_last_used(uuid), public.church_bytes(uuid) from public, anon, authenticated;
grant execute on function public.ai_church(uuid, uuid), public.log_ai(uuid, uuid) to service_role;
revoke execute on function public.super_church(uuid), public.super_set_memo(uuid, text) from public, anon;
grant execute on function public.super_church(uuid), public.super_set_memo(uuid, text) to authenticated;

select cron.schedule('hogam-clear-ai', '30 18 * * *', 'select public.clear_old_ai()');

-- ───────────── 13단계 추가 (2026-11-25): 교회별 한도 · 호감이 바꾼 기록 · 새 교회 알림 ─────────────
-- 한도는 교회마다 따로 둬요. 나중에 요금제가 생기면 이 값을 바꾸면 돼요.
alter table public.churches add column if not exists ai_limit     int not null default 50 check (ai_limit between 0 and 5000);
alter table public.churches add column if not exists member_limit int not null default 5   check (member_limit between 1 and 200);
alter table public.churches add column if not exists mb_limit     int not null default 50 check (mb_limit between 1 and 5000);
alter table public.churches alter column mb_limit set default 50; -- 처음엔 100이었어요. 배경·로고·곡·예배를 다 더한 크기

-- 새 교회 알림: 호감이 확인한 때. 처음 적용할 때 이미 있던 교회는 확인한 것으로 봐요.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'church_memos' and column_name = 'seen_at') then
    alter table public.church_memos add column seen_at timestamptz;
    insert into public.church_memos (church_id, seen_at) select id, now() from public.churches
      on conflict (church_id) do update set seen_at = excluded.seen_at;
  end if;
end $$;

-- 호감이 바꾼 기록 (1년). 화면에서는 super_church 로만 봐요.
create table if not exists public.super_log (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  church_id uuid not null references public.churches on delete cascade,
  what      text not null
);
create index if not exists super_log_church on public.super_log (church_id, at desc);
alter table public.super_log enable row level security;
revoke all on public.super_log from public, anon, authenticated;

-- AI 작업: 악보 1곡·주보 1번·맞춤법 1번을 1번으로 세요. 같은 작업의 재시도는 3번·10분까지 더 안 세요.
create table if not exists public.ai_jobs (
  id        uuid primary key,
  church_id uuid not null references public.churches on delete cascade,
  user_id   uuid not null,
  kind      text not null,
  day       date not null,
  at        timestamptz not null default now(),
  calls     int not null default 0,
  pending   int not null default 0,
  charged   boolean not null default false,
  ok        boolean not null default false
);
alter table public.ai_jobs enable row level security;
revoke all on public.ai_jobs from public, anon, authenticated;
-- 원가 재기: 교회별·날짜별 작업 종류와 AI가 쓴 양(토큰)만. 누가 했는지와 내용은 안 남겨요.
create table if not exists public.ai_kinds (
  church_id  uuid not null references public.churches on delete cascade,
  day        date not null,
  kind       text not null,
  n          int not null default 0,
  claude_in  bigint not null default 0,
  claude_out bigint not null default 0,
  gemini_in  bigint not null default 0,
  gemini_out bigint not null default 0,
  primary key (church_id, day, kind)
);
alter table public.ai_kinds enable row level security;
revoke all on public.ai_kinds from public, anon, authenticated;

create or replace function public.ai_used(c uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(sum(n), 0) from public.ai_daily
   where (c is null or church_id = c) and day >= date_trunc('month', now() at time zone 'Asia/Seoul')::date;
$$;
-- AI 부르기 전: 교회 한 달 한도와 서비스 전체 한 달 3000번을 한 줄로 세워서 세요 (동시에 눌러도 안 넘게)
create or replace function public.ai_begin(p_user uuid, p_church uuid, p_job uuid, p_kind text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_day date := (now() at time zone 'Asia/Seoul')::date; v_limit int; j public.ai_jobs; v_id uuid := coalesce(p_job, gen_random_uuid());
  v_kind text := case when p_kind in ('score', 'bulletin', 'spell', 'format') then p_kind else 'other' end;
begin
  perform pg_advisory_xact_lock(hashtext('hogam_ai'));
  select ai_limit into v_limit from public.churches where id = p_church;
  if v_limit is null then raise exception '교회를 찾지 못했어요'; end if;
  select * into j from public.ai_jobs where id = v_id;
  if found and (j.user_id <> p_user or j.church_id <> p_church or j.kind <> v_kind or j.calls >= 3 or j.at < now() - interval '10 minutes') then
    return jsonb_build_object('ok', false, 'code', 'job', 'error', '다시 시작해 주세요');
  end if;
  if j.id is null or not j.charged then
    if v_limit = 0 then
      return jsonb_build_object('ok', false, 'code', 'quota', 'error', '이 교회는 지금 AI를 쓸 수 없어요. 교회 관리자에게 알려 주세요');
    end if;
    if public.ai_used(p_church) >= v_limit then
      return jsonb_build_object('ok', false, 'code', 'quota', 'error', '이번 달 AI ' || v_limit || '번을 다 썼어요. 다음 달 1일에 다시 돼요');
    end if;
    if public.ai_used(null) >= 3000 then
      return jsonb_build_object('ok', false, 'code', 'quota', 'error', '지금은 AI를 쓸 수 없어요. 호감슬라이드에 문의해 주세요');
    end if;
    insert into public.ai_daily (church_id, day, n) values (p_church, v_day, 1)
      on conflict (church_id, day) do update set n = ai_daily.n + 1, last_at = now();
    insert into public.ai_kinds (church_id, day, kind, n) values (p_church, v_day, v_kind, 1)
      on conflict (church_id, day, kind) do update set n = ai_kinds.n + 1;
  end if;
  insert into public.ai_jobs (id, church_id, user_id, kind, day, calls, pending, charged) values (v_id, p_church, p_user, v_kind, v_day, 1, 1, true)
    on conflict (id) do update set calls = ai_jobs.calls + 1, pending = ai_jobs.pending + 1, charged = true,
      day = case when ai_jobs.charged then ai_jobs.day else excluded.day end;
  insert into public.ai_usage (user_id, church_id) values (p_user, p_church); -- 한 사람 하루 200번은 부를 때마다 세요
  return jsonb_build_object('ok', true, 'job', v_id);
end $$;
-- AI를 부른 뒤: 쓴 양을 적고, 그 작업이 한 번도 답을 못 받았으면 돌려줘요
create or replace function public.ai_end(p_job uuid, p_ok boolean, p_by text, p_in int, p_out int) returns void
language plpgsql security definer set search_path = public as $$
declare j public.ai_jobs; v_in int := greatest(coalesce(p_in, 0), 0); v_out int := greatest(coalesce(p_out, 0), 0);
begin
  perform pg_advisory_xact_lock(hashtext('hogam_ai'));
  update public.ai_jobs set pending = greatest(pending - 1, 0), ok = ok or coalesce(p_ok, false) where id = p_job returning * into j;
  if not found then return; end if;
  update public.ai_kinds set
      claude_in = claude_in + case when p_by = 'claude' then v_in else 0 end, claude_out = claude_out + case when p_by = 'claude' then v_out else 0 end,
      gemini_in = gemini_in + case when p_by = 'gemini' then v_in else 0 end, gemini_out = gemini_out + case when p_by = 'gemini' then v_out else 0 end
   where church_id = j.church_id and day = j.day and kind = j.kind;
  if j.pending = 0 and not j.ok and j.charged then
    update public.ai_jobs set charged = false where id = p_job;
    update public.ai_daily set n = greatest(n - 1, 0) where church_id = j.church_id and day = j.day;
    update public.ai_kinds set n = greatest(n - 1, 0) where church_id = j.church_id and day = j.day and kind = j.kind;
  end if;
end $$;
-- 팀원 모두 보는 남은 횟수 (지금 교회)
create or replace function public.ai_left() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.churches;
begin
  select * into c from public.churches where id = public.my_church();
  if not found then raise exception '팀원만 볼 수 있어요'; end if;
  return jsonb_build_object('limit', c.ai_limit, 'left', greatest(c.ai_limit - public.ai_used(c.id), 0));
end $$;
create or replace function public.clear_old_ai() returns void
language sql security definer set search_path = public as $$
  delete from public.ai_usage where at < now() - interval '3 days';
  delete from public.ai_jobs where at < now() - interval '1 day';
  delete from public.ai_daily where day < (now() at time zone 'Asia/Seoul')::date - interval '13 months';
  delete from public.ai_kinds where day < (now() at time zone 'Asia/Seoul')::date - interval '13 months';
$$;

-- 용량: 넘으면 새 배경 사진·로고만 막아요. 줄이거나 지우기, 예배·곡 저장은 안 막아요.
create or replace function public.media_quota() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_old bigint; v_new bigint := coalesce(pg_column_size(new.value), 0); v_total bigint; v_limit bigint;
begin
  if new.key not like 'media.%' then return new; end if;
  select coalesce(pg_column_size(value), 0) into v_old from public.team_settings where church_id = new.church_id and key = new.key;
  v_old := coalesce(v_old, 0);
  if v_new <= v_old then return new; end if;
  select sum(v::bigint) into v_total from jsonb_each_text(public.church_bytes(new.church_id)) x(k, v);
  select mb_limit::bigint * 1048576 into v_limit from public.churches where id = new.church_id;
  if v_total - v_old + v_new > v_limit then
    raise exception '교회 저장 공간이 다 찼어요. 안 쓰는 사진을 지우거나 교회 관리자에게 알려 주세요. 예배와 곡은 그대로 저장돼요';
  end if;
  return new;
end $$;
drop trigger if exists team_settings_quota on public.team_settings;
create trigger team_settings_quota before insert or update on public.team_settings for each row execute function public.media_quota();

-- 교회 관리자가 보는 남은 양 (지금 교회 것만)
create or replace function public.church_usage() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.churches;
begin
  select * into c from public.churches where id = public.my_church();
  if not found then raise exception '팀원만 볼 수 있어요'; end if; -- 숫자만 있어서 팀원 모두 봐요
  return jsonb_build_object('ai_limit', c.ai_limit, 'member_limit', c.member_limit, 'mb_limit', c.mb_limit,
    'members',  (select count(*) from public.members where church_id = c.id),
    'ai_month', (select coalesce(sum(n), 0) from public.ai_daily where church_id = c.id and day >= date_trunc('month', now() at time zone 'Asia/Seoul')::date),
    'bytes',    (select sum(v::bigint) from jsonb_each_text(public.church_bytes(c.id)) x(k, v)));
end $$;

create or replace function public.super_set_limits(p_church uuid, p_ai int, p_members int, p_mb int) returns boolean
language plpgsql security definer set search_path = public as $$
declare c public.churches;
begin
  if not public.is_super() then raise exception '전체 관리자만 할 수 있어요'; end if;
  if p_ai is null or p_members is null or p_mb is null or p_ai not between 0 and 5000 or p_members not between 1 and 200 or p_mb not between 1 and 5000 then
    raise exception '숫자 범위가 맞지 않아요';
  end if;
  select * into c from public.churches where id = p_church for update;
  if not found then return false; end if;
  update public.churches set ai_limit = p_ai, member_limit = p_members, mb_limit = p_mb where id = p_church;
  insert into public.super_log (church_id, what)
    select p_church, w from (values
      (c.ai_limit <> p_ai,          '한 달 AI ' || c.ai_limit || '번 → ' || p_ai || '번'),
      (c.member_limit <> p_members, '팀원 ' || c.member_limit || '명 → ' || p_members || '명'),
      (c.mb_limit <> p_mb,          '용량 ' || c.mb_limit || 'MB → ' || p_mb || 'MB')) x(changed, w) where changed;
  return true;
end $$;
create or replace function public.super_seen(p_church uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception '전체 관리자만 할 수 있어요'; end if;
  insert into public.church_memos (church_id, seen_at) values (p_church, now())
    on conflict (church_id) do update set seen_at = coalesce(church_memos.seen_at, now());
  return true;
end $$;
create or replace function public.super_new_count() returns int
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return (select count(*) from public.churches c where not exists (select 1 from public.church_memos m where m.church_id = c.id and m.seen_at is not null));
end $$;

-- 호감이 교회 밖에서 한 멈추기·관리자 바꾸기·내보내기도 기록해요 (자기 교회 관리자로 한 일은 편집 기록에 남아요)
create or replace function public.log_super_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super() or public.is_admin(old.church_id) then return null; end if;
  if tg_op = 'DELETE' then
    if exists (select 1 from public.churches where id = old.church_id) then
      insert into public.super_log (church_id, what) values (old.church_id, old.name || '님을 내보냄');
    end if;
  elsif old.role <> new.role then
    insert into public.super_log (church_id, what) values (old.church_id, old.name || case when new.role = 'admin' then '님을 관리자로 세움' else '님을 관리자에서 내림' end);
  end if;
  return null;
end $$;
drop trigger if exists members_super_log on public.members;
create trigger members_super_log after update or delete on public.members for each row execute function public.log_super_member();
create or replace function public.log_super_church() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_super() and (old.suspended_at is null) <> (new.suspended_at is null) then
    insert into public.super_log (church_id, what) values (new.id, case when new.suspended_at is null then '교회를 다시 엶' else '교회를 멈춤' end);
  end if;
  return null;
end $$;
drop trigger if exists churches_super_log on public.churches;
create trigger churches_super_log after update on public.churches for each row execute function public.log_super_church();

create or replace function public.super_churches() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'created_at', c.created_at, 'suspended_at', c.suspended_at,
            'ai_limit', c.ai_limit, 'member_limit', c.member_limit, 'mb_limit', c.mb_limit,
            'is_new',   not exists (select 1 from public.church_memos m where m.church_id = c.id and m.seen_at is not null),
            'members',  (select count(*) from public.members m where m.church_id = c.id),
            'admins',   (select count(*) from public.members m where m.church_id = c.id and m.role = 'admin'),
            'services', (select count(*) from public.services s where s.church_id = c.id and s.deleted_at is null),
            'songs',    (select count(*) from public.songs s where s.church_id = c.id),
            'ai_month', (select coalesce(sum(d.n), 0) from public.ai_daily d where d.church_id = c.id and d.day >= date_trunc('month', v_today)),
            'ai_today', (select coalesce(sum(d.n), 0) from public.ai_daily d where d.church_id = c.id and d.day = v_today),
            'bytes',    (select sum(v::bigint) from jsonb_each_text(public.church_bytes(c.id)) x(k, v)),
            'last_used', public.church_last_used(c.id)) order by c.created_at), '[]'::jsonb) from public.churches c);
end $$;
create or replace function public.super_church(p_church uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return jsonb_build_object(
    'memo',  coalesce((select memo from public.church_memos where church_id = p_church), ''),
    'bytes', public.church_bytes(p_church),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('at', l.at, 'what', l.what) order by l.id desc), '[]'::jsonb)
                  from (select * from public.super_log where church_id = p_church order by id desc limit 100) l),
    'ai_kinds', (select coalesce(jsonb_agg(to_jsonb(x) order by x.n desc, x.kind), '[]'::jsonb) from (
                   select kind, sum(n) as n, sum(claude_in) as claude_in, sum(claude_out) as claude_out, sum(gemini_in) as gemini_in, sum(gemini_out) as gemini_out
                     from public.ai_kinds where church_id = p_church and day >= date_trunc('month', v_today) group by kind) x),
    'ai_days', (select jsonb_agg(coalesce(d.n, 0) order by g.i desc) from generate_series(0, 13) g(i)
                  left join public.ai_daily d on d.church_id = p_church and d.day = v_today - g.i));
end $$;
create or replace function public.clear_old_super_log() returns void
language sql security definer set search_path = public as $$
  delete from public.super_log where at < now() - interval '1 year';
$$;
revoke execute on function public.ai_begin(uuid, uuid, uuid, text), public.ai_end(uuid, boolean, text, int, int), public.ai_used(uuid), public.clear_old_super_log() from public, anon, authenticated;
grant execute on function public.ai_begin(uuid, uuid, uuid, text), public.ai_end(uuid, boolean, text, int, int) to service_role;
revoke execute on function public.church_usage(), public.super_set_limits(uuid, int, int, int), public.super_seen(uuid), public.super_new_count(), public.ai_left() from public, anon;
grant execute on function public.church_usage(), public.super_set_limits(uuid, int, int, int), public.super_seen(uuid), public.super_new_count(), public.ai_left() to authenticated;

select cron.schedule('hogam-clear-super-log', '35 18 * * *', 'select public.clear_old_super_log()');

-- ───────────── 14단계 추가 (2026-11-26): 이용약관·개인정보 동의 · 편집 기록 1년 · 탈퇴한 팀원 ─────────────
-- 약관 판 번호. terms.html·privacy.html을 바꿔 다시 동의를 받아야 하면 이 숫자와 index.html의 TERMS_VER를 같이 올려요.
create or replace function public.terms_ver() returns int language sql immutable as $$ select 2 $$; -- 2판 2026-12-30
-- 누가 몇 판에 언제 동의했는지. 화면에서는 직접 못 읽고 아래 함수로만 써요.
create table if not exists public.consents (
  user_id uuid primary key references auth.users on delete cascade,
  ver     int not null,
  at      timestamptz not null default now()
);
alter table public.consents enable row level security;
revoke all on public.consents from anon, authenticated;
-- 지금 판에 동의했나 (교회 만들기·들어가기가 이걸로 막아요)
create or replace function public.agreed() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.consents where user_id = auth.uid() and ver >= public.terms_ver());
$$;
create or replace function public.agree_terms(p_ver int) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception '먼저 로그인해 주세요'; end if;
  if p_ver is distinct from public.terms_ver() then
    return jsonb_build_object('ok', false, 'error', '약관이 새로 바뀌었어요. 화면을 새로고침한 뒤 다시 동의해 주세요');
  end if;
  insert into public.consents (user_id, ver) values (auth.uid(), p_ver)
    on conflict (user_id) do update set ver = excluded.ver, at = now();
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.terms_ver(), public.agreed(), public.agree_terms(int) from public, anon;
grant execute on function public.terms_ver(), public.agreed(), public.agree_terms(int) to authenticated;

-- 편집 기록은 1년만 보관해요 (개인정보 처리방침 3번)
create or replace function public.clear_old_edit_log() returns void
language sql security definer set search_path = public as $$
  delete from public.edit_log where at < now() - interval '1 year';
$$;
revoke execute on function public.clear_old_edit_log() from public, anon, authenticated;
select cron.schedule('hogam-clear-edit-log', '40 18 * * *', 'select public.clear_old_edit_log()');

-- 탈퇴(Authentication에서 사용자 지우기)하면 남은 기록의 이름을 '탈퇴한 팀원'으로 바꿔요.
-- 팀원 명단이 함께 지워지기 전에 이름을 알아야 해서 '지우기 전'에 돌아요. 곡·예배는 교회 것이라 그대로 남아요.
create or replace function public.forget_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m record; v text := '탈퇴한 팀원';
begin
  perform set_config('hogam.forget', '1', true);
  update public.edit_log set name = v where user_id = old.id;
  for m in select church_id, name from public.members where user_id = old.id loop
    update public.edit_log set target_id = v, summary = v where church_id = m.church_id and target_type = 'member' and target_id = m.name;
    update public.songs set created_by_name = v where church_id = m.church_id and created_by_name = m.name;
    update public.songs set updated_by_name = v where church_id = m.church_id and updated_by_name = m.name;
    update public.services set created_by_name = v where church_id = m.church_id and created_by_name = m.name;
    update public.services set updated_by_name = v where church_id = m.church_id and updated_by_name = m.name;
    update public.team_settings set updated_by_name = v where church_id = m.church_id and updated_by_name = m.name;
    update public.songs set verified_by = v where church_id = m.church_id and verified_by = m.name;
    update public.services set deleted_by_name = v where church_id = m.church_id and deleted_by_name = m.name;
  end loop;
  perform set_config('hogam.forget', '', true);
  return old;
end $$;
revoke execute on function public.forget_user() from public, anon, authenticated;
create or replace trigger hogam_forget_user before delete on auth.users for each row execute function public.forget_user();

-- ───────────── 15단계 추가 (2026-11-27): 설정에서 내 이름 바꾸기 ─────────────
-- '교회에서 쓸 이름'을 그 교회 안에서만 바꿔요. 지난 기록(편집 기록·고친 사람)은 그때 이름 그대로 둬요.
create or replace function public.set_my_name(p_church uuid, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  if auth.uid() is null then raise exception '먼저 로그인해 주세요'; end if;
  if char_length(v_name) < 2 or char_length(v_name) > 10 then
    return jsonb_build_object('ok', false, 'error', '이름은 2~10글자로 적어 주세요');
  end if;
  if not exists (select 1 from public.members where user_id = auth.uid() and church_id = p_church) then
    return jsonb_build_object('ok', false, 'error', '이 교회 팀원만 바꿀 수 있어요');
  end if;
  begin
    update public.members set name = v_name where user_id = auth.uid() and church_id = p_church;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', '이 교회에 같은 이름이 있어요. 이름 뒤에 직분이나 숫자를 붙여 주세요');
  end;
  return jsonb_build_object('ok', true, 'name', v_name);
end $$;
revoke execute on function public.set_my_name(uuid, text) from public, anon;
grant execute on function public.set_my_name(uuid, text) to authenticated;

-- ───────────── 16단계 추가 (2026-11-27): 마스터 관리 홈 ─────────────
-- 관리 홈 위쪽 숫자와 카드에 쓸 서비스 전체 모음. 교회별 숫자는 super_churches()로 따로 받아요.
create or replace function public.super_home() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return jsonb_build_object(
    'ai_month',   public.ai_used(null),
    'ai_service', 3000,
    'ai_days',    (select jsonb_agg(coalesce((select sum(d.n) from public.ai_daily d where d.day = v_today - g.i), 0) order by g.i desc) from generate_series(0, 13) g(i)),
    'tokens',     (select jsonb_build_object('claude_in', coalesce(sum(claude_in), 0), 'claude_out', coalesce(sum(claude_out), 0))
                     from public.ai_kinds where day >= date_trunc('month', v_today)),
    'people',     (select count(distinct user_id) from public.members),
    'agreed',     (select count(distinct m.user_id) from public.members m join public.consents c on c.user_id = m.user_id and c.ver >= public.terms_ver()),
    'terms_ver',  public.terms_ver(),
    'log',        (select coalesce(jsonb_agg(jsonb_build_object('at', l.at, 'what', l.what, 'church', ch.name) order by l.id desc), '[]'::jsonb)
                     from (select * from public.super_log order by id desc limit 5) l left join public.churches ch on ch.id = l.church_id));
end $$;
revoke execute on function public.super_home() from public, anon;
grant execute on function public.super_home() to authenticated;

-- ───────────── 17단계 추가 (2026-11-27): 유료 1단계 · AI 충전 · 용량 추가 · 교회 정보 ─────────────
-- AI 횟수는 속으로 5배 숫자(점)로 세요. 악보·주보 1번 = 5점, 맞춤법 1번 = 1점(5번을 1번으로).
-- 빠지는 순서: 매달 무료(ai_limit, 초기 교회만) → 처음 무료(free_pts, 교회마다 한 번) → 충전 잔액(paid_pts, 취소하면 마이너스도 돼요).
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'churches' and column_name = 'free_pts') then
    alter table public.churches add column free_pts int not null default 0;
    alter table public.churches add column paid_pts int not null default 0;
    update public.churches set mb_limit = 20 where mb_limit = 50; -- 처음 한 번만: 기존 교회도 20MB로
  end if;
end $$;
alter table public.churches alter column ai_limit set default 0;  -- 새 교회는 매달 무료 없음
alter table public.churches alter column mb_limit set default 20;
alter table public.ai_daily add column if not exists month_pts int not null default 0; -- 매달 무료에서 뺀 점
alter table public.ai_jobs  add column if not exists from_month int not null default 0;
alter table public.ai_jobs  add column if not exists from_free  int not null default 0;
alter table public.ai_jobs  add column if not exists from_paid  int not null default 0;

-- 교회 정보: 호감과 그 교회 관리자만 봐요 (churches는 팀원 모두 보니까 따로 둬요)
create table if not exists public.church_info (
  church_id  uuid primary key references public.churches on delete cascade,
  road       text not null,          -- 도로명 주소 (우편번호 검색에서 고른 것)
  road_key   text not null,          -- 같은 주소 찾기용 (띄어쓰기 뺀 것)
  detail     text not null default '',
  zip        text not null default '',
  denom      text not null default '',
  phone      text not null default '',
  updated_at timestamptz not null default now()
);
create index if not exists church_info_road on public.church_info (road_key);
alter table public.church_info enable row level security;
revoke all on public.church_info from public, anon, authenticated;

-- 교회 정보 검사: 잘못되면 오류 글, 맞으면 null
create or replace function public.info_error(p jsonb) returns text
language sql immutable as $$
  select case
    when char_length(btrim(coalesce(p->>'road', ''))) not between 5 and 200 then '교회 주소를 골라 주세요'
    when char_length(coalesce(p->>'detail', '')) > 100 then '상세 주소는 100글자까지 적을 수 있어요'
    when coalesce(p->>'zip', '') !~ '^([0-9]{5})?$' then '우편번호가 맞지 않아요'
    when char_length(coalesce(p->>'denom', '')) > 30 then '교단은 30글자까지 적을 수 있어요'
    when coalesce(p->>'phone', '') !~ '^[0-9 ()+-]{0,20}$' then '전화번호는 숫자와 -만 적어 주세요'
  end;
$$;
create or replace function public.road_key(p text) returns text
language sql immutable as $$ select lower(regexp_replace(coalesce(p, ''), '\s+', '', 'g')) $$;

-- 새 교회 만들기: 이름·주소 필수. 같은 도로명 주소의 교회가 이미 있으면 처음 무료 50번은 없어요.
create or replace function public.create_church(p_church text, p_name text, p_info jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_ch     public.churches;
  v_church text := regexp_replace(btrim(coalesce(p_church, '')), '\s+', ' ', 'g');
  v_name   text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_err    text := public.info_error(coalesce(p_info, '{}'));
  v_road   text := regexp_replace(btrim(coalesce(p_info->>'road', '')), '\s+', ' ', 'g');
  v_free   boolean;
begin
  if v_uid is null then raise exception '먼저 로그인해 주세요'; end if;
  if not public.agreed() then return jsonb_build_object('ok', false, 'error', '이용약관과 개인정보 처리방침에 먼저 동의해 주세요'); end if;
  if char_length(v_church) < 2 or char_length(v_church) > 20 then
    return jsonb_build_object('ok', false, 'error', '교회 이름은 2~20글자로 적어 주세요');
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 10 then
    return jsonb_build_object('ok', false, 'error', '이름은 2~10글자로 적어 주세요');
  end if;
  if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;
  perform pg_advisory_xact_lock(hashtext('hogam_road:' || public.road_key(v_road))); -- 같은 주소로 동시에 만들어도 무료는 한 곳만
  v_free := not exists (select 1 from public.church_info where road_key = public.road_key(v_road));
  insert into public.churches (name, created_by, free_pts) values (v_church, v_uid, case when v_free then 250 else 0 end)
    on conflict (created_by) do nothing returning * into v_ch;
  if v_ch.id is null then
    return jsonb_build_object('ok', false, 'error', '교회는 한 사람이 한 곳만 만들 수 있어요');
  end if;
  insert into public.church_info (church_id, road, road_key, detail, zip, denom, phone)
    values (v_ch.id, v_road, public.road_key(v_road), btrim(coalesce(p_info->>'detail', '')), coalesce(p_info->>'zip', ''),
            btrim(coalesce(p_info->>'denom', '')), btrim(coalesce(p_info->>'phone', '')));
  insert into public.members (user_id, name, church_id, role) values (v_uid, v_name, v_ch.id, 'admin');
  insert into public.edit_log (church_id, user_id, name, action, target_type, target_id, summary)
    values (v_ch.id, v_uid, v_name, 'join', 'member', v_name, v_name);
  return jsonb_build_object('ok', true, 'church', v_ch.name, 'church_id', v_ch.id, 'free', v_free);
end $$;
-- 옛 화면(주소 없이 만들기)은 막아요
create or replace function public.create_church(p_church text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception '먼저 로그인해 주세요'; end if;
  if not public.agreed() then return jsonb_build_object('ok', false, 'error', '이용약관과 개인정보 처리방침에 먼저 동의해 주세요'); end if;
  return jsonb_build_object('ok', false, 'error', '교회 주소가 필요해요. 화면을 새로고침한 뒤 다시 해 주세요');
end $$;

-- 교회 정보 보기·고치기: 그 교회 관리자와 호감만. 나중에 고쳐도 처음 무료는 그대로예요.
create or replace function public.church_info_get(p_church uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_admin(p_church) or public.is_super()) then raise exception '교회 관리자만 볼 수 있어요'; end if;
  return (select jsonb_build_object('road', road, 'detail', detail, 'zip', zip, 'denom', denom, 'phone', phone, 'updated_at', updated_at)
            from public.church_info where church_id = p_church);
end $$;
create or replace function public.church_info_set(p_church uuid, p_info jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_err text := public.info_error(coalesce(p_info, '{}')); v_road text := regexp_replace(btrim(coalesce(p_info->>'road', '')), '\s+', ' ', 'g');
begin
  if not public.is_admin(p_church) then raise exception '교회 관리자만 고칠 수 있어요'; end if;
  if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;
  insert into public.church_info (church_id, road, road_key, detail, zip, denom, phone)
    values (p_church, v_road, public.road_key(v_road), btrim(coalesce(p_info->>'detail', '')), coalesce(p_info->>'zip', ''),
            btrim(coalesce(p_info->>'denom', '')), btrim(coalesce(p_info->>'phone', '')))
    on conflict (church_id) do update set road = excluded.road, road_key = excluded.road_key, detail = excluded.detail,
      zip = excluded.zip, denom = excluded.denom, phone = excluded.phone, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

-- 이번 달 매달 무료에서 쓴 점
create or replace function public.month_pts(c uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(sum(month_pts), 0) from public.ai_daily
   where church_id = c and day >= date_trunc('month', now() at time zone 'Asia/Seoul')::date;
$$;

-- AI 부르기 전: 빠지는 순서대로 점을 빼고 어디서 뺐는지 적어 둬요 (실패하면 그대로 돌려주려고)
create or replace function public.ai_begin(p_user uuid, p_church uuid, p_job uuid, p_kind text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_day date := (now() at time zone 'Asia/Seoul')::date; c public.churches; j public.ai_jobs; v_id uuid := coalesce(p_job, gen_random_uuid());
  v_kind text := case when p_kind in ('score', 'bulletin', 'spell', 'format') then p_kind else 'other' end;
  v_cost int := case when p_kind = 'spell' then 1 else 5 end;
  v_mleft int; v_m int := 0; v_f int := 0; v_p int := 0; v_rest int;
begin
  perform pg_advisory_xact_lock(hashtext('hogam_ai'));
  select * into c from public.churches where id = p_church for update;
  if not found then raise exception '교회를 찾지 못했어요'; end if;
  select * into j from public.ai_jobs where id = v_id;
  if found and (j.user_id <> p_user or j.church_id <> p_church or j.kind <> v_kind or j.calls >= 3 or j.at < now() - interval '10 minutes') then
    return jsonb_build_object('ok', false, 'code', 'job', 'error', '다시 시작해 주세요');
  end if;
  if j.id is null or not j.charged then
    v_mleft := greatest(c.ai_limit * 5 - public.month_pts(p_church), 0);
    if v_mleft + greatest(c.free_pts, 0) + greatest(c.paid_pts, 0) < v_cost then
      return jsonb_build_object('ok', false, 'code', 'charge', 'error',
        case when c.ai_limit > 0 then '이번 달 AI ' || c.ai_limit || '번을 다 썼어요. 다음 달 1일에 다시 되고, 지금 더 쓰려면 충전을 신청해 주세요'
             else 'AI 횟수를 다 썼어요. 충전을 신청하면 바로 5번을 먼저 쓸 수 있어요' end);
    end if;
    if public.ai_used(null) >= 3000 then
      return jsonb_build_object('ok', false, 'code', 'quota', 'error', '지금은 AI를 쓸 수 없어요. 호감슬라이드에 문의해 주세요');
    end if;
    v_m := least(v_cost, v_mleft); v_rest := v_cost - v_m;
    v_f := least(v_rest, greatest(c.free_pts, 0)); v_rest := v_rest - v_f;
    v_p := v_rest;
    update public.churches set free_pts = free_pts - v_f, paid_pts = paid_pts - v_p where id = p_church;
    insert into public.ai_daily (church_id, day, n, month_pts) values (p_church, v_day, 1, v_m)
      on conflict (church_id, day) do update set n = ai_daily.n + 1, month_pts = ai_daily.month_pts + v_m, last_at = now();
    insert into public.ai_kinds (church_id, day, kind, n) values (p_church, v_day, v_kind, 1)
      on conflict (church_id, day, kind) do update set n = ai_kinds.n + 1;
  end if;
  insert into public.ai_jobs (id, church_id, user_id, kind, day, calls, pending, charged, from_month, from_free, from_paid)
    values (v_id, p_church, p_user, v_kind, v_day, 1, 1, true, v_m, v_f, v_p)
    on conflict (id) do update set calls = ai_jobs.calls + 1, pending = ai_jobs.pending + 1, charged = true,
      day        = case when ai_jobs.charged then ai_jobs.day        else excluded.day end,
      from_month = case when ai_jobs.charged then ai_jobs.from_month else excluded.from_month end,
      from_free  = case when ai_jobs.charged then ai_jobs.from_free  else excluded.from_free end,
      from_paid  = case when ai_jobs.charged then ai_jobs.from_paid  else excluded.from_paid end;
  insert into public.ai_usage (user_id, church_id) values (p_user, p_church);
  return jsonb_build_object('ok', true, 'job', v_id);
end $$;
-- AI를 부른 뒤: 한 번도 답을 못 받았으면 뺀 곳으로 그대로 돌려줘요
create or replace function public.ai_end(p_job uuid, p_ok boolean, p_by text, p_in int, p_out int) returns void
language plpgsql security definer set search_path = public as $$
declare j public.ai_jobs; v_in int := greatest(coalesce(p_in, 0), 0); v_out int := greatest(coalesce(p_out, 0), 0);
begin
  perform pg_advisory_xact_lock(hashtext('hogam_ai'));
  update public.ai_jobs set pending = greatest(pending - 1, 0), ok = ok or coalesce(p_ok, false) where id = p_job returning * into j;
  if not found then return; end if;
  update public.ai_kinds set
      claude_in = claude_in + case when p_by = 'claude' then v_in else 0 end, claude_out = claude_out + case when p_by = 'claude' then v_out else 0 end,
      gemini_in = gemini_in + case when p_by = 'gemini' then v_in else 0 end, gemini_out = gemini_out + case when p_by = 'gemini' then v_out else 0 end
   where church_id = j.church_id and day = j.day and kind = j.kind;
  if j.pending = 0 and not j.ok and j.charged then
    update public.ai_jobs set charged = false, from_month = 0, from_free = 0, from_paid = 0 where id = p_job;
    update public.ai_daily set n = greatest(n - 1, 0), month_pts = greatest(month_pts - j.from_month, 0) where church_id = j.church_id and day = j.day;
    update public.ai_kinds set n = greatest(n - 1, 0) where church_id = j.church_id and day = j.day and kind = j.kind;
    update public.churches set free_pts = free_pts + j.from_free, paid_pts = paid_pts + j.from_paid where id = j.church_id;
  end if;
end $$;

-- 남은 AI 횟수 (팀원 모두): 번 단위, 맞춤법 때문에 소수 한 자리까지
create or replace function public.ai_left() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.churches; v_m numeric;
begin
  select * into c from public.churches where id = public.my_church();
  if not found then raise exception '팀원만 볼 수 있어요'; end if;
  v_m := greatest(c.ai_limit * 5 - public.month_pts(c.id), 0) / 5.0;
  return jsonb_build_object('limit', c.ai_limit, 'month', trim_scale(round(v_m, 1)), 'free', trim_scale(round(c.free_pts / 5.0, 1)), 'paid', trim_scale(round(c.paid_pts / 5.0, 1)),
    'left', trim_scale(round(v_m + greatest(c.free_pts, 0) / 5.0 + greatest(c.paid_pts, 0) / 5.0, 1)),
    'pending', exists (select 1 from public.pay_requests where church_id = c.id and status = 'pending'));
end $$;

-- 유료 신청 · 입금 기록 (교회가 지워지거나 신청한 사람이 탈퇴해도 5년 남겨요)
create table if not exists public.pay_requests (
  id             bigint generated always as identity primary key,
  at             timestamptz not null default now(),
  church_id      uuid references public.churches on delete set null,
  church_name    text not null,
  kind           text not null check (kind in ('ai', 'mb')),
  amount         int not null,             -- 원
  user_id        uuid references auth.users on delete set null,
  user_name      text not null,
  payer          text not null,            -- 입금자 이름
  status         text not null default 'pending' check (status in ('pending', 'approved', 'cancelled', 'refunded')),
  done_at        timestamptz,
  seen_at        timestamptz                -- 호감이 본 때 (NEW)
);
create index if not exists pay_requests_church on public.pay_requests (church_id, at desc);
alter table public.pay_requests enable row level security;
revoke all on public.pay_requests from public, anon, authenticated;

-- 신청 (팀원 누구나): 교회마다 처리 안 된 신청은 하나만. AI는 바로 5번(25점)을 먼저 열어 줘요.
create or replace function public.pay_request(p_kind text, p_payer text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.churches; v_payer text := regexp_replace(btrim(coalesce(p_payer, '')), '\s+', ' ', 'g'); v_id bigint;
begin
  if p_kind is null or p_kind not in ('ai', 'mb') then raise exception '신청 종류가 맞지 않아요'; end if;
  select * into c from public.churches where id = public.my_church() for update;
  if not found then raise exception '팀원만 신청할 수 있어요'; end if;
  if c.suspended_at is not null then return jsonb_build_object('ok', false, 'error', '멈춘 교회는 신청할 수 없어요'); end if;
  if char_length(v_payer) < 1 or char_length(v_payer) > 20 then
    return jsonb_build_object('ok', false, 'error', '입금자 이름을 20글자 안으로 적어 주세요');
  end if;
  if exists (select 1 from public.pay_requests where church_id = c.id and status = 'pending') then
    return jsonb_build_object('ok', false, 'error', '입금 확인 중인 신청이 있어요. 확인이 끝난 뒤 다시 신청해 주세요');
  end if;
  insert into public.pay_requests (church_id, church_name, kind, amount, user_id, user_name, payer)
    values (c.id, c.name, p_kind, 5000, auth.uid(), public.my_name(c.id), v_payer) returning id into v_id;
  if p_kind = 'ai' then update public.churches set paid_pts = paid_pts + 25 where id = c.id; end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
-- 우리 교회 신청 목록 (팀원 모두)
create or replace function public.pay_mine() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_c uuid := public.my_church();
begin
  if v_c is null then raise exception '팀원만 볼 수 있어요'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'at', at, 'kind', kind, 'amount', amount, 'user_name', user_name,
            'payer', payer, 'status', status, 'done_at', done_at) order by id desc), '[]'::jsonb)
            from (select * from public.pay_requests where church_id = v_c order by id desc limit 50) x);
end $$;

-- 관리 홈 '유료 신청·입금' (호감만)
create or replace function public.super_pay_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return jsonb_build_object(
    'db_bytes', pg_database_size(current_database()),
    'list', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'at', p.at, 'church_id', p.church_id, 'church_name', p.church_name,
               'kind', p.kind, 'amount', p.amount, 'user_name', p.user_name, 'payer', p.payer, 'status', p.status, 'done_at', p.done_at,
               'is_new', p.seen_at is null) order by p.id desc), '[]'::jsonb)
             from (select * from public.pay_requests order by id desc limit 200) p));
end $$;
create or replace function public.super_pay_seen() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_super() then raise exception '전체 관리자만 할 수 있어요'; end if;
  update public.pay_requests set seen_at = now() where seen_at is null;
  get diagnostics n = row_count;
  return n;
end $$;
-- 승인(입금 확인, 한 번만) · 취소(입금 안 됨, 먼저 연 5번을 뺌) · 환불됨(남은 충전에서 50번까지 빼거나 50MB 내림)
create or replace function public.super_pay_set(p_id bigint, p_action text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.pay_requests; c public.churches; v_take int; v_what text;
begin
  if not public.is_super() then raise exception '전체 관리자만 할 수 있어요'; end if;
  select * into r from public.pay_requests where id = p_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', '신청을 찾지 못했어요'); end if;
  if p_action in ('approve', 'cancel') and r.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', '이미 처리한 신청이에요');
  elsif p_action = 'refund' and r.status <> 'approved' then
    return jsonb_build_object('ok', false, 'error', '승인한 신청만 환불됨으로 바꿀 수 있어요');
  elsif p_action is null or p_action not in ('approve', 'cancel', 'refund') then
    raise exception '처리 종류가 맞지 않아요';
  end if;
  select * into c from public.churches where id = r.church_id for update;
  if not found and p_action <> 'cancel' then return jsonb_build_object('ok', false, 'error', '지워진 교회예요'); end if;
  if r.kind = 'ai' then
    if p_action = 'approve' then
      update public.churches set paid_pts = paid_pts + 225 where id = c.id; v_what := 'AI 충전 승인 (+50번)';
    elsif p_action = 'cancel' then
      update public.churches set paid_pts = paid_pts - 25 where id = r.church_id; v_what := 'AI 충전 신청 취소 (먼저 연 5번 뺌)';
    else
      v_take := least(250, greatest(c.paid_pts, 0));
      update public.churches set paid_pts = paid_pts - v_take where id = c.id;
      v_what := 'AI 충전 환불됨 (남은 ' || trim_scale(round(v_take / 5.0, 1)) || '번 뺌)';
    end if;
  else
    if p_action = 'approve' then
      update public.churches set mb_limit = least(mb_limit + 50, 5000) where id = c.id; v_what := '용량 추가 승인 (+50MB)';
    elsif p_action = 'cancel' then
      v_what := '용량 추가 신청 취소';
    else
      update public.churches set mb_limit = greatest(mb_limit - 50, 1) where id = c.id; v_what := '용량 추가 환불됨 (-50MB)';
    end if;
  end if;
  update public.pay_requests set status = case p_action when 'approve' then 'approved' when 'cancel' then 'cancelled' else 'refunded' end,
         done_at = now(), seen_at = coalesce(seen_at, now()) where id = p_id;
  if r.church_id is not null and found then insert into public.super_log (church_id, what) values (r.church_id, v_what || ' · ' || r.payer); end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.clear_old_pay() returns void
language sql security definer set search_path = public as $$
  delete from public.pay_requests where at < now() - interval '5 years';
$$;
select cron.schedule('hogam-clear-pay', '45 18 * * *', 'select public.clear_old_pay()');

-- 관리 홈: 교회 정보와 남은 횟수, 새 신청 수, 서버 전체 크기
create or replace function public.super_church(p_church uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return jsonb_build_object(
    'memo',  coalesce((select memo from public.church_memos where church_id = p_church), ''),
    'bytes', public.church_bytes(p_church),
    'info',  public.church_info_get(p_church),
    'free',  (select trim_scale(round(free_pts / 5.0, 1)) from public.churches where id = p_church),
    'paid',  (select trim_scale(round(paid_pts / 5.0, 1)) from public.churches where id = p_church),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('at', l.at, 'what', l.what) order by l.id desc), '[]'::jsonb)
                  from (select * from public.super_log where church_id = p_church order by id desc limit 100) l),
    'ai_kinds', (select coalesce(jsonb_agg(to_jsonb(x) order by x.n desc, x.kind), '[]'::jsonb) from (
                   select kind, sum(n) as n, sum(claude_in) as claude_in, sum(claude_out) as claude_out, sum(gemini_in) as gemini_in, sum(gemini_out) as gemini_out
                     from public.ai_kinds where church_id = p_church and day >= date_trunc('month', v_today) group by kind) x),
    'ai_days', (select jsonb_agg(coalesce(d.n, 0) order by g.i desc) from generate_series(0, 13) g(i)
                  left join public.ai_daily d on d.church_id = p_church and d.day = v_today - g.i));
end $$;
create or replace function public.super_home() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return jsonb_build_object(
    'ai_month',   public.ai_used(null),
    'ai_service', 3000,
    'ai_days',    (select jsonb_agg(coalesce((select sum(d.n) from public.ai_daily d where d.day = v_today - g.i), 0) order by g.i desc) from generate_series(0, 13) g(i)),
    'tokens',     (select jsonb_build_object('claude_in', coalesce(sum(claude_in), 0), 'claude_out', coalesce(sum(claude_out), 0))
                     from public.ai_kinds where day >= date_trunc('month', v_today)),
    'people',     (select count(distinct user_id) from public.members),
    'agreed',     (select count(distinct m.user_id) from public.members m join public.consents c on c.user_id = m.user_id and c.ver >= public.terms_ver()),
    'terms_ver',  public.terms_ver(),
    'pay_new',    (select count(*) from public.pay_requests where seen_at is null),
    'pay_pending',(select count(*) from public.pay_requests where status = 'pending'),
    'db_bytes',   pg_database_size(current_database()),
    'log',        (select coalesce(jsonb_agg(jsonb_build_object('at', l.at, 'what', l.what, 'church', ch.name) order by l.id desc), '[]'::jsonb)
                     from (select * from public.super_log order by id desc limit 5) l left join public.churches ch on ch.id = l.church_id));
end $$;

-- 남은 AI(번, 소수 한 자리): 매달 무료 남은 것 + 처음 무료 + 충전(마이너스는 0으로)
create or replace function public.ai_left_of(c public.churches) returns numeric
language sql stable security definer set search_path = public as $$
  select trim_scale(round((greatest(c.ai_limit * 5 - public.month_pts(c.id), 0) + greatest(c.free_pts, 0) + greatest(c.paid_pts, 0)) / 5.0, 1));
$$;
-- 교회 관리자가 보는 남은 양: 어디서 온 횟수인지까지
create or replace function public.church_usage() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.churches;
begin
  select * into c from public.churches where id = public.my_church();
  if not found then raise exception '팀원만 볼 수 있어요'; end if;
  return jsonb_build_object('ai_limit', c.ai_limit, 'member_limit', c.member_limit, 'mb_limit', c.mb_limit,
    'members',  (select count(*) from public.members where church_id = c.id),
    'ai_month', (select coalesce(sum(n), 0) from public.ai_daily where church_id = c.id and day >= date_trunc('month', now() at time zone 'Asia/Seoul')::date),
    'month', trim_scale(round(greatest(c.ai_limit * 5 - public.month_pts(c.id), 0) / 5.0, 1)),
    'free', trim_scale(round(c.free_pts / 5.0, 1)), 'paid', trim_scale(round(c.paid_pts / 5.0, 1)), 'left', public.ai_left_of(c),
    'bytes',    (select sum(v::bigint) from jsonb_each_text(public.church_bytes(c.id)) x(k, v)));
end $$;
-- 관리 홈 교회 목록: 남은 AI를 더해요 ('다 씀'을 매달 한도가 아니라 남은 횟수로 봐요)
create or replace function public.super_churches() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'created_at', c.created_at, 'suspended_at', c.suspended_at,
            'ai_limit', c.ai_limit, 'member_limit', c.member_limit, 'mb_limit', c.mb_limit, 'ai_left', public.ai_left_of(c),
            'is_new',   not exists (select 1 from public.church_memos m where m.church_id = c.id and m.seen_at is not null),
            'members',  (select count(*) from public.members m where m.church_id = c.id),
            'admins',   (select count(*) from public.members m where m.church_id = c.id and m.role = 'admin'),
            'services', (select count(*) from public.services s where s.church_id = c.id and s.deleted_at is null),
            'songs',    (select count(*) from public.songs s where s.church_id = c.id),
            'ai_month', (select coalesce(sum(d.n), 0) from public.ai_daily d where d.church_id = c.id and d.day >= date_trunc('month', v_today)),
            'ai_today', (select coalesce(sum(d.n), 0) from public.ai_daily d where d.church_id = c.id and d.day = v_today),
            'bytes',    (select sum(v::bigint) from jsonb_each_text(public.church_bytes(c.id)) x(k, v)),
            'last_used', public.church_last_used(c.id)) order by c.created_at), '[]'::jsonb) from public.churches c);
end $$;

revoke execute on function public.info_error(jsonb), public.road_key(text), public.month_pts(uuid), public.ai_left_of(public.churches), public.clear_old_pay() from public, anon, authenticated;
revoke execute on function public.create_church(text, text, jsonb), public.church_info_get(uuid), public.church_info_set(uuid, jsonb),
  public.pay_request(text, text), public.pay_mine(), public.super_pay_list(), public.super_pay_seen(), public.super_pay_set(bigint, text) from public, anon;
grant execute on function public.create_church(text, text, jsonb), public.church_info_get(uuid), public.church_info_set(uuid, jsonb),
  public.pay_request(text, text), public.pay_mine(), public.super_pay_list(), public.super_pay_seen(), public.super_pay_set(bigint, text) to authenticated;

-- ───────────── 18단계 추가 (2026-11-27): 호감 읽기 전용 보기 ─────────────
-- 호감(전체 관리자)이 문의 처리 때 교회 안(예배·곡·슬라이드 모양)을 읽기만 해요.
-- 열 때마다 기록이 남고(호감 쪽에만, 1년), 기록이 있어야 그 뒤 2시간 동안만 읽혀요. 쓰기는 팀원 규칙 그대로라 막혀요.
create table if not exists public.super_views (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  church_id uuid not null references public.churches on delete cascade,
  user_id   uuid references auth.users on delete set null
);
create index if not exists super_views_church on public.super_views (church_id, user_id, at desc);
alter table public.super_views enable row level security;
revoke all on public.super_views from public, anon, authenticated;

create or replace function public.super_view_open(p_church uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  select name into v_name from public.churches where id = p_church;
  if v_name is null then return jsonb_build_object('ok', false, 'error', '교회를 찾지 못했어요'); end if;
  insert into public.super_views (church_id, user_id) values (p_church, auth.uid());
  insert into public.super_log (church_id, what) values (p_church, '읽기 전용으로 봄');
  return jsonb_build_object('ok', true, 'name', v_name, 'until', now() + interval '2 hours');
end $$;
-- 지금 이 교회를 읽기 전용으로 보는 중인가: 호감 · 화면이 이 교회를 알림 · 2시간 안에 연 기록
create or replace function public.super_viewing(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super() and public.req_church() = c
     and exists (select 1 from public.super_views where church_id = c and user_id = auth.uid() and at > now() - interval '2 hours');
$$;
drop policy if exists "호감은 연 동안 예배를 읽기만" on public.services;
create policy "호감은 연 동안 예배를 읽기만" on public.services for select using (public.super_viewing(church_id));
drop policy if exists "호감은 연 동안 곡을 읽기만" on public.songs;
create policy "호감은 연 동안 곡을 읽기만" on public.songs for select using (public.super_viewing(church_id));
drop policy if exists "호감은 연 동안 설정을 읽기만" on public.team_settings;
create policy "호감은 연 동안 설정을 읽기만" on public.team_settings for select using (public.super_viewing(church_id));
-- 예배 첫 장 그림(22단계)이 먼저 올라가 있으면 그것도 읽기만
do $$ begin
  if to_regclass('public.service_thumbs') is not null then
    drop policy if exists "호감은 연 동안 예배 그림을 읽기만" on public.service_thumbs;
    create policy "호감은 연 동안 예배 그림을 읽기만" on public.service_thumbs for select using (public.super_viewing(church_id));
  end if;
end $$;

create or replace function public.clear_old_super_views() returns void
language sql security definer set search_path = public as $$
  delete from public.super_views where at < now() - interval '1 year';
$$;
select cron.schedule('hogam-clear-super-views', '50 18 * * *', 'select public.clear_old_super_views()');
revoke execute on function public.clear_old_super_views() from public, anon, authenticated;
revoke execute on function public.super_view_open(uuid), public.super_viewing(uuid) from public, anon;
grant execute on function public.super_view_open(uuid), public.super_viewing(uuid) to authenticated;

-- ───────────── 19단계 추가 (2026-12-01): 호감 공지 (전체 · 고른 교회) ─────────────
-- 받는 사람: 그 교회 팀원 모두. 어느 교회들에 보냈는지는 교회 쪽에 안 보여요(my_notices로만 읽어요). 읽음 기록은 안 남겨요
create table if not exists public.notices (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(btrim(title)) between 1 and 60),
  body       text not null default '' check (char_length(body) <= 1000),
  churches   uuid[] check (churches is null or cardinality(churches) between 1 and 1000), -- null이면 전체
  important  boolean not null default false,
  starts_at  timestamptz not null default now(),
  ends_at    timestamptz,
  created_at timestamptz not null default now(),
  constraint notices_period check (ends_at is null or ends_at >= starts_at) -- 같으면 그냥 안 보여요 (올리자마자 내려도 돼요)
);
-- 처음 넣은 시험 서버용: 이름 없는 규칙(끝 > 시작)을 바꿔요
alter table public.notices drop constraint if exists notices_check;
alter table public.notices drop constraint if exists notices_period;
alter table public.notices add constraint notices_period check (ends_at is null or ends_at >= starts_at);
alter table public.notices enable row level security;
revoke all on public.notices from public, anon, authenticated;
grant select, insert, update, delete on public.notices to authenticated;
drop policy if exists "호감만 공지를 다룸" on public.notices;
create policy "호감만 공지를 다룸" on public.notices for all using (public.is_super()) with check (public.is_super());

-- 지금 교회에 보이는 공지 (중요한 것 먼저, 최근 것 먼저, 5개까지)
create or replace function public.my_notices() returns table(id uuid, title text, body text, important boolean, starts_at timestamptz)
language sql stable security definer set search_path = public as $$
  select n.id, n.title, n.body, n.important, n.starts_at
    from public.notices n, (select public.my_church() as c) m
   where m.c is not null and n.starts_at <= now() and (n.ends_at is null or n.ends_at > now())
     and (n.churches is null or m.c = any(n.churches))
   order by n.important desc, n.starts_at desc
   limit 5;
$$;
revoke execute on function public.my_notices() from public, anon;
grant execute on function public.my_notices() to authenticated;

-- ───────────── 20단계 추가 (2026-12-01): 폰 리모컨 방 ─────────────
-- 송출 중인 컴퓨터와 폰이 'remote:교회번호' 방에서 지금 화면(작은 그림)과 넘기기 신호를 주고받아요.
-- 그 교회 팀원만 들어와서 보고 보낼 수 있어요. 접속 방('online:')은 예전처럼 접속 알림(presence)만 보낼 수 있어요.
drop policy if exists "우리 교회 접속 방만 봐요" on realtime.messages;
create policy "우리 교회 접속 방만 봐요" on realtime.messages for select to authenticated
  using (realtime.messages.extension in ('presence', 'broadcast')
         and realtime.topic() in (select r || church_id from public.members, unnest(array['online:', 'remote:']) r
                                  where user_id = auth.uid() and public.in_church(church_id)));
drop policy if exists "우리 교회 접속 방에만 알려요" on realtime.messages;
create policy "우리 교회 접속 방에만 알려요" on realtime.messages for insert to authenticated
  with check ((realtime.messages.extension = 'presence'
               and realtime.topic() in (select 'online:' || church_id from public.members where user_id = auth.uid() and public.in_church(church_id)))
           or (realtime.messages.extension = 'broadcast'
               and realtime.topic() in (select 'remote:' || church_id from public.members where user_id = auth.uid() and public.in_church(church_id))));

-- ───────────── 21단계 추가 (2026-12-02): OBS 주소 ─────────────
-- OBS '브라우저 소스'에 넣는 교회 전용 주소. 로그인 없이 지금 송출 중인 장의 '글자만(투명)' 그림 한 장만 받아요.
-- 열쇠는 만들 때 화면에 한 번만 주고, 서버에는 sha256 값만 둬요. 교회마다 하나 · 새로 만들면 옛 주소는 바로 끊겨요 · 기한 없음.
-- 열쇠는 24바이트(192비트) 무작위라 맞혀서 들어오는 건 불가능해요. 그래서 틀린 횟수로 막지는 않아요.
-- 만들기·끊기는 교회 관리자만, 그림 올리기는 그 교회 팀원만. 주소로는 받기만 돼요(화면을 바꿀 수 없어요).
create table if not exists public.obs_links (
  church_id  uuid primary key references public.churches on delete cascade,
  token_hash text not null unique,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
-- 교회마다 지금 그림 한 줄. png가 null이면 아무것도 안 띄워요(송출 끝 · 검은 화면 · 자막 지움)
create table if not exists public.obs_frames (
  church_id uuid primary key references public.churches on delete cascade,
  seq       bigint not null default 0,
  png       text check (png is null or (png like 'data:image/png;base64,%' and char_length(png) <= 3000000)),
  at        timestamptz not null default now()
);
alter table public.obs_links enable row level security;
alter table public.obs_frames enable row level security;
revoke all on public.obs_links, public.obs_frames from public, anon, authenticated;

-- 주소 만들기(관리자): 새 열쇠를 돌려줘요. 옛 열쇠·옛 그림은 지워요
create or replace function public.obs_link_new() returns text
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_church(); t text;
begin
  if c is null or not public.is_admin(c) then raise exception '교회 관리자만 OBS 주소를 만들 수 있어요'; end if;
  t := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_');
  insert into public.obs_links (church_id, token_hash, created_by) values (c, encode(extensions.digest(t, 'sha256'), 'hex'), auth.uid())
    on conflict (church_id) do update set token_hash = excluded.token_hash, created_by = excluded.created_by, created_at = now();
  delete from public.obs_frames where church_id = c;
  return t;
end $$;
-- 주소 끊기(관리자)
create or replace function public.obs_link_off() returns boolean
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_church();
begin
  if c is null or not public.is_admin(c) then raise exception '교회 관리자만 OBS 주소를 끊을 수 있어요'; end if;
  delete from public.obs_links where church_id = c;
  delete from public.obs_frames where church_id = c;
  return true;
end $$;
-- 주소가 있는지(팀원): 있으면 송출 컴퓨터가 그림을 올려요
create or replace function public.obs_link_info() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.my_church() is null then null
    else (select jsonb_build_object('on', true, 'at', created_at) from public.obs_links where church_id = public.my_church()) end;
$$;
-- 그림 올리기(팀원): 주소가 없으면 저장하지 않아요. 번호는 서버가 올려요
create or replace function public.obs_push(p_png text) returns bigint
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_church(); n bigint;
begin
  if c is null or not public.in_church(c) then raise exception '팀원만 올릴 수 있어요'; end if;
  if not exists (select 1 from public.obs_links where church_id = c) then return null; end if;
  insert into public.obs_frames (church_id, seq, png, at) values (c, 1, p_png, now())
    on conflict (church_id) do update set seq = public.obs_frames.seq + 1, png = excluded.png, at = now()
    returning seq into n;
  return n;
end $$;
-- 그림 받기(OBS, 로그인 없음): 열쇠가 맞을 때만. 번호가 같으면 그림은 빼고 돌려줘요(가볍게 자주 물을 수 있게).
-- 12시간 넘게 안 바뀐 그림은 띄우지 않아요(송출 창을 닫지 않고 끝낸 경우). 쉬는 교회도 안 돼요
create or replace function public.obs_pull(p_token text, p_seq bigint default -1) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c uuid; f public.obs_frames;
begin
  if p_token is null or char_length(p_token) <> 32 then return jsonb_build_object('ok', false); end if;
  select l.church_id into c from public.obs_links l join public.churches ch on ch.id = l.church_id
   where l.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and ch.suspended_at is null;
  if c is null then return jsonb_build_object('ok', false); end if;
  select * into f from public.obs_frames where church_id = c;
  if f.church_id is null or f.at < now() - interval '12 hours' then return jsonb_build_object('ok', true, 'seq', 0, 'png', null); end if;
  if f.seq = p_seq then return jsonb_build_object('ok', true, 'seq', f.seq, 'same', true); end if;
  return jsonb_build_object('ok', true, 'seq', f.seq, 'png', f.png);
end $$;
revoke execute on function public.obs_link_new(), public.obs_link_off(), public.obs_link_info(), public.obs_push(text), public.obs_pull(text, bigint) from public, anon;
grant execute on function public.obs_link_new(), public.obs_link_off(), public.obs_link_info(), public.obs_push(text) to authenticated;
grant execute on function public.obs_pull(text, bigint) to anon, authenticated;
-- 하루 지난 그림(가사·설교 글이 들어 있어요)은 날마다 지워요
create or replace function public.clear_old_obs_frames() returns void
language sql security definer set search_path = public as $$
  delete from public.obs_frames where at < now() - interval '1 day';
$$;
select cron.schedule('hogam-clear-obs-frames', '10 19 * * *', 'select public.clear_old_obs_frames()');
revoke execute on function public.clear_old_obs_frames() from public, anon, authenticated;

-- ───────────── 22단계 추가 (2026-12-04): 예배 첫 장 미리보기를 서버에 ─────────────
-- 예배 보관함의 첫 장 그림(384×216 JPEG)을 팀원·다른 기기와 같이 봐요. 보관함 창을 열 때만 받아요.
-- 예배 표에 안 넣는 까닭: 넣으면 그림만 바뀌어도 판 번호·편집 기록·실시간 알림이 움직여요.
-- 예배가 지워지면(휴지통 30일 · 교회 삭제) 같이 지워져요.
create table if not exists public.service_thumbs (
  id         text primary key references public.services on delete cascade,
  church_id  uuid not null default public.my_church() references public.churches on delete cascade,
  thumb      text not null check (char_length(thumb) <= 80000 and thumb like 'data:image/jpeg;base64,%'),
  updated_at timestamptz not null default now()
);
create index if not exists service_thumbs_church on public.service_thumbs (church_id);
alter table public.service_thumbs enable row level security;
revoke all on public.service_thumbs from public, anon, authenticated;
grant select, insert, update, delete on public.service_thumbs to authenticated;
grant select, insert, update, delete on public.service_thumbs to service_role;
-- 우리 교회 예배의 그림만: 남의 교회 예배 번호에 그림을 걸 수 없어요
drop policy if exists "우리 교회 예배 그림만 써요" on public.service_thumbs;
create policy "우리 교회 예배 그림만 써요" on public.service_thumbs for all
  using (public.in_church(church_id))
  with check (public.in_church(church_id) and exists (select 1 from public.services s where s.id = service_thumbs.id and s.church_id = service_thumbs.church_id));
-- 호감 읽기 전용 보기(18단계)가 있으면 그림도 읽기만. 18단계가 나중에 올라가면 18단계 쪽에서 만들어요
do $$ begin
  if to_regprocedure('public.super_viewing(uuid)') is not null then
    drop policy if exists "호감은 연 동안 예배 그림을 읽기만" on public.service_thumbs;
    create policy "호감은 연 동안 예배 그림을 읽기만" on public.service_thumbs for select using (public.super_viewing(church_id));
  end if;
end $$;
-- 고친 때는 서버가 적어요
create or replace function public.stamp_thumb() returns trigger
language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists service_thumbs_stamp on public.service_thumbs;
create trigger service_thumbs_stamp before insert or update on public.service_thumbs for each row execute function public.stamp_thumb();
-- 용량: 그림도 '예배'에 더해요 (칸 이름은 그대로)
create or replace function public.church_bytes(c uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'media',    (select coalesce(sum(pg_column_size(value)), 0) from public.team_settings where church_id = c and key like 'media.%'),
    'settings', (select coalesce(sum(pg_column_size(value)), 0) from public.team_settings where church_id = c and key not like 'media.%'),
    'services', (select coalesce(sum(coalesce(pg_column_size(text), 0) + coalesce(pg_column_size(results), 0) + coalesce(pg_column_size(verse_in), 0)), 0) from public.services where church_id = c)
              + (select coalesce(sum(pg_column_size(thumb)), 0) from public.service_thumbs where church_id = c),
    'songs',    (select coalesce(sum(coalesce(pg_column_size(result), 0) + coalesce(pg_column_size(thumb), 0)), 0) from public.songs where church_id = c),
    'log',      (select coalesce(sum(coalesce(pg_column_size(before), 0) + coalesce(pg_column_size(summary), 0)), 0) from public.edit_log where church_id = c));
$$;
revoke execute on function public.church_bytes(uuid) from public, anon, authenticated;

-- ───────────── 23단계 추가 (2026-12-05): 무료 사진 찾기(Pixabay) 답 저장 ─────────────
-- Pixabay 약속: 같은 찾기는 24시간 저장해 둔 답을 써요. 서버 기능(photos)만 읽고 써요(화면에선 못 봐요).
-- 하루 지난 답은 매일 지워요. 교회·사람 정보는 안 남겨요(찾은 낱말과 Pixabay 답만).
create table if not exists public.photo_cache (
  k   text primary key check (char_length(k) <= 300),
  v   jsonb not null,
  at  timestamptz not null default now()
);
alter table public.photo_cache enable row level security;
revoke all on public.photo_cache from public, anon, authenticated;
grant select, insert, update, delete on public.photo_cache to service_role;
create or replace function public.clear_old_photo_cache() returns void
language sql security definer set search_path = public as $$
  delete from public.photo_cache where at < now() - interval '1 day';
$$;
revoke execute on function public.clear_old_photo_cache() from public, anon, authenticated;
select cron.schedule('hogam-clear-photo-cache', '20 19 * * *', 'select public.clear_old_photo_cache()');

-- ───────────── 24단계 추가 (2026-12-07): 새 교회 만들 때 같은 주소 교회 미리 알리기 ─────────────
-- 주소를 고르면 '이 주소에 이미 쓰는 교회가 있는지'만 알려 줘요(있다/없다). 교회 이름·수는 안 알려 줘요.
-- 로그인한 사람만. 같은 주소 기준은 create_church와 같아요(road_key).
create or replace function public.road_taken(p_road text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception '먼저 로그인해 주세요'; end if;
  if char_length(btrim(coalesce(p_road, ''))) not between 5 and 200 then return false; end if;
  return exists (select 1 from public.church_info where road_key = public.road_key(p_road));
end $$;
revoke execute on function public.road_taken(text) from public, anon;
grant execute on function public.road_taken(text) to authenticated;

-- ───────────── 25단계 (2026-12-10 호감): 2027 새해 맞이 추천 이벤트 ─────────────
-- 12월 31일(한국 시각)까지 추천 링크로 만든 새 교회가 실제로 쓰기 시작하면 추천한 교회에 AI 10번(50점).
-- '실제로 쓰기' = AI 1번 이상, 또는 가입한 날 말고 다른 날에도 편집(편집한 날이 이틀 이상). 새 교회 덤은 없어요. 상한 없어요.
-- 가입하면 빈 예배가 저절로 저장돼서 '첫 예배'로는 가짜 교회를 못 걸러요(실측 12-10).
-- 빼는 교회: 옥수교회 · 위클레시아 교회 · 시험용 옥수교회(12-07). 같은 주소 교회·추천한 교회 팀원이 만든 교회는 안 쳐요.
alter table public.churches add column if not exists ref_code text;
create unique index if not exists churches_ref_code on public.churches (ref_code);
create table if not exists public.referrals (
  church_id   uuid primary key references public.churches on delete cascade, -- 추천받아 새로 만든 교회
  referrer    uuid not null references public.churches on delete cascade,    -- 추천한 교회
  at          timestamptz not null default now(),
  rewarded_at timestamptz                                                     -- AI 10번을 준 때 (없으면 기다리는 중)
);
create index if not exists referrals_referrer on public.referrals (referrer);
alter table public.referrals enable row level security;
revoke all on public.referrals from public, anon, authenticated;

create or replace function public.ref_open() returns boolean
language sql stable as $$ select now() < '2027-01-01T00:00:00+09:00'::timestamptz $$;
create or replace function public.ref_out(c uuid) returns boolean
language sql immutable as $$
  select c in ('52a31723-5c2a-4110-8c4c-18f9d6f7ff39', '4bd002df-a29f-4956-8e3a-8fce5cfddcaf', '00b6fa84-630b-4382-8a70-93fe71c43e3e')
$$;

-- 기다리는 추천을 확인해서 AI 10번을 줘요 (10분마다, 그리고 추천 창을 열 때)
create or replace function public.ref_settle() returns int
language plpgsql security definer set search_path = public as $$
declare r record; v_n int := 0;
begin
  for r in select f.*, ch.name new_name from public.referrals f join public.churches ch on ch.id = f.church_id
            where f.rewarded_at is null for update of f skip locked loop
    if exists (select 1 from public.ai_daily d where d.church_id = r.church_id and d.n > 0)
       or (select count(distinct (l.at at time zone 'Asia/Seoul')::date) from public.edit_log l
            where l.church_id = r.church_id and l.action <> 'join') >= 2 then
      update public.churches set free_pts = free_pts + 50 where id = r.referrer;
      update public.referrals set rewarded_at = now() where church_id = r.church_id;
      insert into public.super_log (church_id, what) values (r.referrer, '추천 보상 AI 10번 (' || r.new_name || ')');
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;
revoke execute on function public.ref_settle() from public, anon, authenticated;
select cron.schedule('hogam-ref-settle', '*/10 * * * *', 'select public.ref_settle()');

-- 우리 교회 추천 코드와 현황 (팀원 누구나)
create or replace function public.my_ref() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_ch public.churches;
begin
  select * into v_ch from public.churches where id = public.my_church() for update;
  if not found or not public.in_church(v_ch.id) then raise exception '팀원만 볼 수 있어요'; end if;
  if public.ref_out(v_ch.id) then return jsonb_build_object('ok', false); end if;
  perform public.ref_settle();
  if v_ch.ref_code is null then
    update public.churches set ref_code = public.new_invite_code() where id = v_ch.id returning * into v_ch;
  end if;
  return jsonb_build_object('ok', true, 'code', v_ch.ref_code, 'open', public.ref_open(),
    'n',    (select count(*) from public.referrals where referrer = v_ch.id),
    'done', (select count(*) from public.referrals where referrer = v_ch.id and rewarded_at is not null));
end $$;
revoke execute on function public.my_ref() from public, anon;
grant execute on function public.my_ref() to authenticated;

-- 관리 홈: 추천 목록
create or replace function public.super_referrals() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('from', a.name, 'to', b.name, 'at', f.at, 'done', f.rewarded_at) order by f.at desc)
    from public.referrals f join public.churches a on a.id = f.referrer join public.churches b on b.id = f.church_id), '[]'::jsonb);
end $$;
revoke execute on function public.super_referrals() from public, anon;
grant execute on function public.super_referrals() to authenticated;

-- 새 교회 만들기: p_info.ref(추천 코드)가 있으면 추천을 적어 둬요. 코드가 틀려도 교회는 그대로 만들어요.
create or replace function public.create_church(p_church text, p_name text, p_info jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_ch     public.churches;
  v_church text := regexp_replace(btrim(coalesce(p_church, '')), '\s+', ' ', 'g');
  v_name   text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_err    text := public.info_error(coalesce(p_info, '{}'));
  v_road   text := regexp_replace(btrim(coalesce(p_info->>'road', '')), '\s+', ' ', 'g');
  v_free   boolean;
  v_ref    uuid;
  v_refd   boolean := false;
begin
  if v_uid is null then raise exception '먼저 로그인해 주세요'; end if;
  if not public.agreed() then return jsonb_build_object('ok', false, 'error', '이용약관과 개인정보 처리방침에 먼저 동의해 주세요'); end if;
  if char_length(v_church) < 2 or char_length(v_church) > 20 then
    return jsonb_build_object('ok', false, 'error', '교회 이름은 2~20글자로 적어 주세요');
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 10 then
    return jsonb_build_object('ok', false, 'error', '이름은 2~10글자로 적어 주세요');
  end if;
  if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;
  perform pg_advisory_xact_lock(hashtext('hogam_road:' || public.road_key(v_road))); -- 같은 주소로 동시에 만들어도 무료는 한 곳만
  v_free := not exists (select 1 from public.church_info where road_key = public.road_key(v_road));
  insert into public.churches (name, created_by, free_pts) values (v_church, v_uid, case when v_free then 250 else 0 end)
    on conflict (created_by) do nothing returning * into v_ch;
  if v_ch.id is null then
    return jsonb_build_object('ok', false, 'error', '교회는 한 사람이 한 곳만 만들 수 있어요');
  end if;
  insert into public.church_info (church_id, road, road_key, detail, zip, denom, phone)
    values (v_ch.id, v_road, public.road_key(v_road), btrim(coalesce(p_info->>'detail', '')), coalesce(p_info->>'zip', ''),
            btrim(coalesce(p_info->>'denom', '')), btrim(coalesce(p_info->>'phone', '')));
  insert into public.members (user_id, name, church_id, role) values (v_uid, v_name, v_ch.id, 'admin');
  insert into public.edit_log (church_id, user_id, name, action, target_type, target_id, summary)
    values (v_ch.id, v_uid, v_name, 'join', 'member', v_name, v_name);
  if public.ref_open() and v_free and coalesce(p_info->>'ref', '') <> '' then
    select id into v_ref from public.churches where ref_code = upper(btrim(p_info->>'ref'));
    if v_ref is not null and v_ref <> v_ch.id and not public.ref_out(v_ref)
       and not exists (select 1 from public.members where church_id = v_ref and user_id = v_uid) then
      insert into public.referrals (church_id, referrer) values (v_ch.id, v_ref);
      v_refd := true;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'church', v_ch.name, 'church_id', v_ch.id, 'free', v_free, 'ref', v_refd);
end $$;

-- ───────────── 26단계 (2026-12-11 호감): 추천 이벤트 관리 ─────────────
-- 켜기·끄기, 저절로 뜨기, 끝나는 날, 한 번에 주는 AI 횟수, 창 글, 빼는 교회를 관리 홈에서 바꿔요 (줄 하나짜리 설정 표).
-- 보상은 추천이 적힐 때의 횟수로 줘요. 중간에 횟수를 바꿔도 이미 적힌 추천은 그대로.
create table if not exists public.ref_config (
  id         boolean primary key default true check (id),
  enabled    boolean not null default true,
  auto       boolean not null default true,                                  -- 앱을 열면 하루 한 번 저절로 띄우기
  ends_at    timestamptz not null default '2027-01-01T00:00:00+09:00',       -- 이 때부터 새 추천을 안 받아요
  reward     int not null default 10 check (reward between 1 and 100),        -- 한 곳에 AI 몇 번
  texts      jsonb not null default '{}'::jsonb,                              -- 창 글 (비우면 기본 글)
  out_ids    uuid[] not null default '{52a31723-5c2a-4110-8c4c-18f9d6f7ff39,4bd002df-a29f-4956-8e3a-8fce5cfddcaf,00b6fa84-630b-4382-8a70-93fe71c43e3e}',
  updated_at timestamptz not null default now()
);
insert into public.ref_config (id) values (true) on conflict (id) do nothing;
alter table public.ref_config enable row level security;
revoke all on public.ref_config from public, anon, authenticated;

alter table public.referrals add column if not exists pts int; -- 줄 점수 (AI 1번 = 5점). 없으면 50
create or replace function public.ref_pts() returns trigger
language plpgsql security definer set search_path = public as $$
begin new.pts := coalesce(new.pts, (select reward * 5 from public.ref_config), 50); return new; end $$;
drop trigger if exists referrals_pts on public.referrals;
create trigger referrals_pts before insert on public.referrals for each row execute function public.ref_pts();

create or replace function public.ref_open() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select enabled and now() < ends_at from public.ref_config), false) $$;
create or replace function public.ref_out(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select c = any(out_ids) from public.ref_config), false) $$;

create or replace function public.ref_settle() returns int
language plpgsql security definer set search_path = public as $$
declare r record; v_n int := 0;
begin
  for r in select f.*, ch.name new_name from public.referrals f join public.churches ch on ch.id = f.church_id
            where f.rewarded_at is null for update of f skip locked loop
    if exists (select 1 from public.ai_daily d where d.church_id = r.church_id and d.n > 0)
       or (select count(distinct (l.at at time zone 'Asia/Seoul')::date) from public.edit_log l
            where l.church_id = r.church_id and l.action <> 'join') >= 2 then
      update public.churches set free_pts = free_pts + coalesce(r.pts, 50) where id = r.referrer;
      update public.referrals set rewarded_at = now() where church_id = r.church_id;
      insert into public.super_log (church_id, what) values (r.referrer, '추천 보상 AI ' || coalesce(r.pts, 50) / 5 || '번 (' || r.new_name || ')');
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;
revoke execute on function public.ref_settle() from public, anon, authenticated;

-- 새 교회 만들기 화면에서 추천 코드 칸을 보일지 (로그인한 사람)
create or replace function public.ref_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('open', public.ref_open(), 'ends', (select ends_at from public.ref_config)) $$;
revoke execute on function public.ref_state() from public, anon;
grant execute on function public.ref_state() to authenticated;

create or replace function public.my_ref() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_ch public.churches; v_cf public.ref_config;
begin
  select * into v_ch from public.churches where id = public.my_church() for update;
  if not found or not public.in_church(v_ch.id) then raise exception '팀원만 볼 수 있어요'; end if;
  if public.ref_out(v_ch.id) then return jsonb_build_object('ok', false); end if;
  perform public.ref_settle();
  if v_ch.ref_code is null then
    update public.churches set ref_code = public.new_invite_code() where id = v_ch.id returning * into v_ch;
  end if;
  select * into v_cf from public.ref_config;
  return jsonb_build_object('ok', true, 'code', v_ch.ref_code, 'open', public.ref_open(),
    'auto', coalesce(v_cf.auto, true), 'ends', v_cf.ends_at, 'reward', coalesce(v_cf.reward, 10), 'texts', coalesce(v_cf.texts, '{}'::jsonb),
    'n',    (select count(*) from public.referrals where referrer = v_ch.id),
    'done', (select count(*) from public.referrals where referrer = v_ch.id and rewarded_at is not null),
    'got',  (select coalesce(sum(coalesce(pts, 50)), 0) / 5 from public.referrals where referrer = v_ch.id and rewarded_at is not null));
end $$;
revoke execute on function public.my_ref() from public, anon;
grant execute on function public.my_ref() to authenticated;

-- 관리 홈: 추천 목록 (AI를 썼는지 · 편집한 날 수도 같이 · 기다리는 까닭을 보게)
create or replace function public.super_referrals() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', f.church_id, 'from_id', f.referrer, 'from', a.name, 'to', b.name, 'at', f.at,
      'done', f.rewarded_at, 'pts', coalesce(f.pts, 50),
      'ai', exists (select 1 from public.ai_daily d where d.church_id = f.church_id and d.n > 0),
      'days', (select count(distinct (l.at at time zone 'Asia/Seoul')::date) from public.edit_log l where l.church_id = f.church_id and l.action <> 'join'))
      order by f.at desc)
    from public.referrals f join public.churches a on a.id = f.referrer join public.churches b on b.id = f.church_id), '[]'::jsonb);
end $$;
revoke execute on function public.super_referrals() from public, anon;
grant execute on function public.super_referrals() to authenticated;

create or replace function public.super_ref_config() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception '전체 관리자만 볼 수 있어요'; end if;
  return (select to_jsonb(c) from public.ref_config c);
end $$;

-- 설정 바꾸기. 글은 정해 둔 칸만, 한 칸 300글자까지 (빈 칸은 기본 글)
create or replace function public.super_ref_set(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_t jsonb := '{}'::jsonb; k text; v text; v_end timestamptz; v_rw int; v_out uuid[];
begin
  if not public.is_super() then raise exception '전체 관리자만 바꿀 수 있어요'; end if;
  begin v_end := (p->>'ends_at')::timestamptz; v_rw := (p->>'reward')::int;
    v_out := coalesce((select array_agg(distinct x::uuid) from jsonb_array_elements_text(coalesce(p->'out_ids', '[]')) x), '{}');
  exception when others then return jsonb_build_object('ok', false, 'error', '값 모양이 틀렸어요'); end;
  if v_end is null then return jsonb_build_object('ok', false, 'error', '끝나는 날을 정해 주세요'); end if;
  if v_rw is null or v_rw not between 1 and 100 then return jsonb_build_object('ok', false, 'error', 'AI 횟수는 1~100번으로 정해 주세요'); end if;
  if cardinality(v_out) > 100 then return jsonb_build_object('ok', false, 'error', '빼는 교회가 너무 많아요'); end if;
  if jsonb_typeof(coalesce(p->'texts', '{}')) <> 'object' then return jsonb_build_object('ok', false, 'error', '값 모양이 틀렸어요'); end if;
  for k, v in select key, btrim(value) from jsonb_each_text(coalesce(p->'texts', '{}')) loop
    if k not in ('chip', 'pre', 'title', 'when', 'lead', 'lead2', 'fine', 'msg') then return jsonb_build_object('ok', false, 'error', '모르는 글 칸이에요: ' || k); end if;
    if char_length(v) > 300 then return jsonb_build_object('ok', false, 'error', '글은 한 칸에 300글자까지예요'); end if;
    if v <> '' then v_t := v_t || jsonb_build_object(k, v); end if;
  end loop;
  update public.ref_config set enabled = coalesce((p->>'enabled')::boolean, enabled), auto = coalesce((p->>'auto')::boolean, auto),
    ends_at = v_end, reward = v_rw, texts = v_t, out_ids = v_out, updated_at = now()
    where id;  -- 실제 서버는 화면에서 온 요청의 WHERE 없는 UPDATE를 막아요 (pg_safeupdate)
  return jsonb_build_object('ok', true);
end $$;

-- 직접 지급 (기준을 아직 못 채웠어도) · 추천 취소 (이미 줬으면 남은 무료 AI에서 그만큼 거둬요)
create or replace function public.super_ref_pay(p_church uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not public.is_super() then raise exception '전체 관리자만 할 수 있어요'; end if;
  select f.*, ch.name new_name into r from public.referrals f join public.churches ch on ch.id = f.church_id where f.church_id = p_church for update of f;
  if not found then return jsonb_build_object('ok', false, 'error', '추천 기록이 없어요'); end if;
  if r.rewarded_at is not null then return jsonb_build_object('ok', false, 'error', '이미 줬어요'); end if;
  update public.churches set free_pts = free_pts + coalesce(r.pts, 50) where id = r.referrer;
  update public.referrals set rewarded_at = now() where church_id = p_church;
  insert into public.super_log (church_id, what) values (r.referrer, '추천 보상 AI ' || coalesce(r.pts, 50) / 5 || '번 직접 지급 (' || r.new_name || ')');
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.super_ref_cancel(p_church uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; v_take int := 0;
begin
  if not public.is_super() then raise exception '전체 관리자만 할 수 있어요'; end if;
  select f.*, ch.name new_name into r from public.referrals f join public.churches ch on ch.id = f.church_id where f.church_id = p_church for update of f;
  if not found then return jsonb_build_object('ok', false, 'error', '추천 기록이 없어요'); end if;
  if r.rewarded_at is not null then
    select least(free_pts, coalesce(r.pts, 50)) into v_take from public.churches where id = r.referrer for update;
    update public.churches set free_pts = free_pts - v_take where id = r.referrer;
  end if;
  delete from public.referrals where church_id = p_church;
  insert into public.super_log (church_id, what) values (r.referrer, '추천 취소 (' || r.new_name || ')' || case when v_take > 0 then ' · 무료 AI ' || round(v_take / 5.0, 1) || '번 거둠' else '' end);
  return jsonb_build_object('ok', true, 'took', v_take);
end $$;
revoke execute on function public.super_ref_config(), public.super_ref_set(jsonb), public.super_ref_pay(uuid), public.super_ref_cancel(uuid) from public, anon;
grant execute on function public.super_ref_config(), public.super_ref_set(jsonb), public.super_ref_pay(uuid), public.super_ref_cancel(uuid) to authenticated;

-- ───────────── 27단계 (2026-12-11 호감): 추천 창 글 칸 늘리기 ─────────────
-- 큰 숫자 옆 글 · 단추 3개 · 링크 이름표 · 숫자 이름표 3개 · 그림 속 띠 3개도 관리 홈에서 고쳐요. 칸 목록은 index.html REF_TXN 과 같아요.
create or replace function public.super_ref_set(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_t jsonb := '{}'::jsonb; k text; v text; v_end timestamptz; v_rw int; v_out uuid[];
begin
  if not public.is_super() then raise exception '전체 관리자만 바꿀 수 있어요'; end if;
  begin v_end := (p->>'ends_at')::timestamptz; v_rw := (p->>'reward')::int;
    v_out := coalesce((select array_agg(distinct x::uuid) from jsonb_array_elements_text(coalesce(p->'out_ids', '[]')) x), '{}');
  exception when others then return jsonb_build_object('ok', false, 'error', '값 모양이 틀렸어요'); end;
  if v_end is null then return jsonb_build_object('ok', false, 'error', '끝나는 날을 정해 주세요'); end if;
  if v_rw is null or v_rw not between 1 and 100 then return jsonb_build_object('ok', false, 'error', 'AI 횟수는 1~100번으로 정해 주세요'); end if;
  if cardinality(v_out) > 100 then return jsonb_build_object('ok', false, 'error', '빼는 교회가 너무 많아요'); end if;
  if jsonb_typeof(coalesce(p->'texts', '{}')) <> 'object' then return jsonb_build_object('ok', false, 'error', '값 모양이 틀렸어요'); end if;
  for k, v in select key, btrim(value) from jsonb_each_text(coalesce(p->'texts', '{}')) loop
    if k not in ('chip', 'pre', 'title', 'when', 'unit', 'lead', 'lead2', 'fine', 'msg', 'btn_msg', 'btn_link', 'btn_share', 'link_lbl',
                  'st_n', 'st_got', 'st_wait', 'tk_a', 'tk_b', 'tk_c') then return jsonb_build_object('ok', false, 'error', '모르는 글 칸이에요: ' || k); end if;
    if char_length(v) > 300 then return jsonb_build_object('ok', false, 'error', '글은 한 칸에 300글자까지예요'); end if;
    if v <> '' then v_t := v_t || jsonb_build_object(k, v); end if;
  end loop;
  update public.ref_config set enabled = coalesce((p->>'enabled')::boolean, enabled), auto = coalesce((p->>'auto')::boolean, auto),
    ends_at = v_end, reward = v_rw, texts = v_t, out_ids = v_out, updated_at = now()
    where id;  -- 실제 서버는 화면에서 온 요청의 WHERE 없는 UPDATE를 막아요 (pg_safeupdate)
  return jsonb_build_object('ok', true);
end $$;

-- ───────────── 28단계 (2026-12-12 호감): 하단 악보 그림 정리 ─────────────
-- 악보 띠 그림(team_settings media.score.<악보id>.<줄>)은 곡·예배·편집 기록(되살리기) 어디에도 안 남으면 날마다 지워요.
-- 곡을 지울 때 바로 지우지 않는 건 '되살리기'로 살린 곡도 띠가 나와야 해서예요. 막 만든 그림은 하루 동안 남겨요(저장 전일 수 있어요).
create or replace function public.clear_orphan_scores() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from public.team_settings t
  where t.key like 'media.score.%' and t.updated_at < now() - interval '1 day'
    and not exists (select 1 from public.songs s where s.church_id = t.church_id
      and jsonb_path_exists(s.result, 'lax $.**.score.id ? (@ == $id)', jsonb_build_object('id', split_part(t.key, '.', 3))))
    and not exists (select 1 from public.services v where v.church_id = t.church_id
      and jsonb_path_exists(v.results, 'lax $.**.score.id ? (@ == $id)', jsonb_build_object('id', split_part(t.key, '.', 3))))
    and not exists (select 1 from public.edit_log e where e.church_id = t.church_id and e.before is not null
      and jsonb_path_exists(e.before, 'lax $.**.score.id ? (@ == $id)', jsonb_build_object('id', split_part(t.key, '.', 3))));
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.clear_orphan_scores() from public, anon, authenticated;
select cron.schedule('hogam-clear-scores', '55 18 * * *', 'select public.clear_orphan_scores()');

-- ───────────── 29단계 (2026-12-24 호감): 가입 줄이기 — 교회 이름만으로 새 교회 ─────────────
-- 주소는 가입 때 안 받아요(교회 정보에서 나중에 채워요). 처음 무료 AI 50번은 새 교회마다 드리고,
-- 여러 번 받기는 '카카오 계정 하나에 교회 하나'(churches.created_by 하나)로만 막아요. 같은 주소 검사는 없앰.
-- 주소를 같이 보내면(옛 화면) 전처럼 검사하고 교회 정보에 넣어요.
create or replace function public.create_church(p_church text, p_name text, p_info jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_ch     public.churches;
  v_church text := regexp_replace(btrim(coalesce(p_church, '')), '\s+', ' ', 'g');
  v_name   text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_road   text := regexp_replace(btrim(coalesce(p_info->>'road', '')), '\s+', ' ', 'g');
  v_err    text;
  v_ref    uuid;
  v_refd   boolean := false;
begin
  if v_uid is null then raise exception '먼저 로그인해 주세요'; end if;
  if not public.agreed() then return jsonb_build_object('ok', false, 'error', '이용약관과 개인정보 처리방침에 먼저 동의해 주세요'); end if;
  if char_length(v_church) < 2 or char_length(v_church) > 20 then
    return jsonb_build_object('ok', false, 'error', '교회 이름은 2~20글자로 적어 주세요');
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 10 then
    return jsonb_build_object('ok', false, 'error', '이름은 2~10글자로 적어 주세요');
  end if;
  if v_road <> '' then
    v_err := public.info_error(p_info);
    if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;
  end if;
  insert into public.churches (name, created_by, free_pts) values (v_church, v_uid, 250)
    on conflict (created_by) do nothing returning * into v_ch;
  if v_ch.id is null then
    return jsonb_build_object('ok', false, 'error', '교회는 한 사람이 한 곳만 만들 수 있어요');
  end if;
  if v_road <> '' then
    insert into public.church_info (church_id, road, road_key, detail, zip, denom, phone)
      values (v_ch.id, v_road, public.road_key(v_road), btrim(coalesce(p_info->>'detail', '')), coalesce(p_info->>'zip', ''),
              btrim(coalesce(p_info->>'denom', '')), btrim(coalesce(p_info->>'phone', '')));
  end if;
  insert into public.members (user_id, name, church_id, role) values (v_uid, v_name, v_ch.id, 'admin');
  insert into public.edit_log (church_id, user_id, name, action, target_type, target_id, summary)
    values (v_ch.id, v_uid, v_name, 'join', 'member', v_name, v_name);
  if public.ref_open() and coalesce(p_info->>'ref', '') <> '' then
    select id into v_ref from public.churches where ref_code = upper(btrim(p_info->>'ref'));
    if v_ref is not null and v_ref <> v_ch.id and not public.ref_out(v_ref)
       and not exists (select 1 from public.members where church_id = v_ref and user_id = v_uid) then
      insert into public.referrals (church_id, referrer) values (v_ch.id, v_ref);
      v_refd := true;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'church', v_ch.name, 'church_id', v_ch.id, 'free', true, 'ref', v_refd);
end $$;
-- 옛 화면이 부르는 주소 없는 만들기도 같은 규칙으로
create or replace function public.create_church(p_church text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  return public.create_church(p_church, p_name, '{}'::jsonb);
end $$;
