-- 시험 프로젝트 전용: 19단계(호감 공지). 실제 서버에서는 돌리지 마세요.
-- 끝에 일부러 오류를 내서 넣은 것을 모두 되돌려요. '모두 통과 N개'라는 오류가 나오면 성공이에요.
do $$
declare
  t record; got text; n int := 0; bad text := '';
  u text := 'd1000000-0000-4000-8000-00000000000'; -- 1 A관리자 · 2 A팀원 · 4 B관리자 · 5 호감(전체 관리자)
  ca text := 'c3000000-0000-4000-8000-000000000001'; cb text := 'c3000000-0000-4000-8000-000000000002';
begin
  if (select count(*) from public.songs) > 50 then raise exception '곡이 너무 많아요. 실제 서버 같아서 멈췄어요'; end if;
  for i in 1..5 loop insert into auth.users (id, email) values ((u || i)::uuid, 'notice-sql-' || i || '@hogamslide.app'); end loop;
  insert into public.churches (id, name) values (ca::uuid, '공지시험A'), (cb::uuid, '공지시험B');
  insert into public.members (user_id, name, church_id, role) values ((u||1)::uuid,'관리자',ca::uuid,'admin'), ((u||2)::uuid,'팀원',ca::uuid,'member'), ((u||4)::uuid,'남관리자',cb::uuid,'admin');
  insert into public.super_admins values ((u||5)::uuid);

  for t in select * from (values
    (5,'','with x as (insert into notices (title,body) values (''전체 공지'',''모두에게'') returning 1) select count(*) from x','1','호감은 전체 공지를 씀'),
    (5,'','with x as (insert into notices (title,churches,important) values (''A만'',array[''{a}''::uuid],true) returning 1) select count(*) from x','1','호감은 고른 교회 공지를 씀'),
    (5,'','with x as (insert into notices (title,starts_at) values (''예약'',now()+interval ''1 day'') returning 1) select count(*) from x','1','예약 공지'),
    (5,'','with x as (insert into notices (title,starts_at,ends_at) values (''끝남'',now()-interval ''2 days'',now()-interval ''1 day'') returning 1) select count(*) from x','1','끝난 공지'),
    (5,'','with x as (insert into notices (title) values ('''') returning 1) select count(*) from x','ERR:%','빈 제목은 안 됨'),
    (5,'','with x as (insert into notices (title,starts_at,ends_at) values (''거꾸로'',now(),now()-interval ''1 day'') returning 1) select count(*) from x','ERR:%','끝이 시작보다 앞이면 안 됨'),
    (5,'','select count(*) from notices','4','호감은 공지 목록을 다 봄'),
    (1,ca,'select string_agg(title,'','' order by title) from my_notices()','A만,전체 공지','A 관리자: 전체 + A 공지 (예약·끝난 것 빼고)'),
    (2,ca,'select string_agg(title,'','' order by title) from my_notices()','A만,전체 공지','A 팀원도 같이 봄'),
    (2,ca,'select title from my_notices() limit 1','A만','중요한 공지가 먼저'),
    (4,cb,'select string_agg(title,'','') from my_notices()','전체 공지','B 관리자는 전체 공지만'),
    (4,ca,'select count(*) from my_notices()','0','B 사람이 A라고 알려도 A 공지는 못 봄'),
    (-1,'','select count(*) from my_notices()','ERR:%','로그인 안 하면 못 봄'),
    (1,ca,'select count(*) from notices','0','교회 사람은 공지 표를 직접 못 읽음(어느 교회에 보냈는지 안 보임)'),
    (1,ca,'with x as (insert into notices (title) values (''몰래'') returning 1) select count(*) from x','ERR:%','교회 관리자는 공지를 못 씀'),
    (1,ca,'with x as (update notices set title=''바꿈'' returning 1) select count(*) from x','0','교회 관리자는 공지를 못 고침'),
    (1,ca,'with x as (delete from notices returning 1) select count(*) from x','0','교회 관리자는 공지를 못 지움'),
    (5,'','with x as (update notices set ends_at=now() where title=''A만'' returning 1) select count(*) from x','1','호감이 공지를 내림'),
    (2,ca,'select string_agg(title,'','') from my_notices()','전체 공지','내린 공지는 안 보임'),
    (5,'','with x as (insert into notices (title,starts_at,ends_at) values (''올리자마자 내림'',now(),now()) returning 1) select count(*) from x','1','올리자마자 내려도 됨(끝=시작)'),
    (2,ca,'select count(*) from my_notices() where title=''올리자마자 내림''','0','끝=시작이면 안 보임'),
    (5,'','with x as (delete from notices where title=''예약'' returning 1) select count(*) from x','1','호감이 공지를 지움'),
    (0,'','with x as (update churches set suspended_at=now() where id=''{a}'' returning 1) select count(*) from x','1','(A를 멈춤)'),
    (2,ca,'select count(*) from my_notices()','0','멈춘 교회에는 안 보임')
  ) as x(who, church, sql, want, label) loop
    perform set_config('request.jwt.claims', case when t.who > 0 then json_build_object('sub', u || t.who, 'role', 'authenticated')::text else '' end, true);
    perform set_config('request.jwt.claim.sub', case when t.who > 0 then u || t.who else '' end, true);
    perform set_config('request.headers', json_build_object('x-church', t.church)::text, true);
    begin
      if t.who > 0 then set local role authenticated; elsif t.who < 0 then set local role anon; end if;
      execute replace(replace(replace(t.sql, '{a}', ca), '{b}', cb), '{u}', u) into got;
    exception when others then got := 'ERR:' || sqlerrm;
    end;
    reset role;
    if got in ('t','f') then got := case got when 't' then 'true' else 'false' end; end if;
    n := n + 1;
    if got is null or got not like t.want then
      if not (got is null and t.want = '%') then bad := bad || E'\n실패 · ' || t.label || ' · ' || coalesce(got, '(빈 값)'); end if;
    end if;
  end loop;
  if bad <> '' then raise exception '%', bad; end if;
  raise exception '모두 통과 %개 (일부러 낸 오류예요. 시험 자료는 되돌렸어요)', n;
end $$;
