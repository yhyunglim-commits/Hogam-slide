-- 시험 프로젝트 전용: 25단계(2027 새해 맞이 추천 이벤트). 실제 서버에서는 돌리지 마세요.
-- 끝에 일부러 오류를 내서 넣은 것을 모두 되돌려요. '모두 통과 N개'라는 오류가 나오면 성공이에요.
-- 12월 31일이 지나면 ref_open()이 false라 '추천 적힘' 줄들이 실패해요 (이벤트가 끝난 것이라 정상).
do $$
declare
  t record; got text; n int := 0; bad text := ''; s text := '';
  u text := 'b1000000-0000-4000-8000-00000000000'; -- 1 A관리자 · 2 빠지는 교회 팀원 · 3·4·5·6·7 새 교회 만들 사람 · 5는 A팀원이기도
  ca text := 'c2000000-0000-4000-8000-000000000001'; cx text := '4bd002df-a29f-4956-8e3a-8fce5cfddcaf'; cb text := 'c2000000-0000-4000-8000-000000000002';
begin
  if (select count(*) from public.songs) > 50 then raise exception '곡이 너무 많아요. 실제 서버 같아서 멈췄어요'; end if;
  for i in 1..7 loop insert into auth.users (id, email) values ((u || i)::uuid, 'ref-sql-' || i || '@hogamslide.app'); end loop;
  insert into public.churches (id, name, free_pts) values (ca::uuid, '추천시험A', 0), (cb::uuid, '추천시험B', 0);
  insert into public.churches (id, name) values (cx::uuid, '빠지는교회') on conflict (id) do nothing;
  insert into public.church_info (church_id, road, road_key) values (cb::uuid, '서울 중구 같은주소로 1', public.road_key('서울 중구 같은주소로 1'));
  insert into public.members (user_id, name, church_id, role) values ((u||1)::uuid,'관리자',ca::uuid,'admin'), ((u||2)::uuid,'빠짐',cx::uuid,'admin'), ((u||5)::uuid,'A팀원',ca::uuid,'member');
  insert into public.consents (user_id, ver) select (u || i)::uuid, public.terms_ver() from generate_series(1, 7) i;
  for t in select * from (values
    -- 누구(0=서버, -1=로그인 안 함), 교회, 무엇, 바라는 것('{save}'면 값을 {s}로 기억), 이름
    (-1,'','select public.my_ref()::text','ERR:%','로그인 안 하면 못 봄'),
    (3,'','select count(*) from public.referrals','ERR:%permission%','추천 표는 사용자가 직접 못 읽음'),
    (2,cx,'select public.my_ref()->>''ok''','false','빠지는 교회(위클레시아)는 추천 코드 없음'),
    (1,ca,'select public.my_ref()->>''code''','{save}','A교회 추천 코드 받기'),
    (1,ca,'select public.my_ref()->>''code'' = ''{s}''','true','다시 열어도 같은 코드'),
    (1,ca,'select public.my_ref()->>''n''','0','아직 추천 0곳'),
    -- 추천 링크로 새 교회
    (3,'','select create_church(''추천새교회'',''새사람'',''{"road":"서울 새주소로 3","ref":"{s}"}'')->>''ref''','true','새 주소 + 코드 → 추천 적힘'),
    (4,'','select create_church(''같은주소교회'',''새사람'',''{"road":"서울 중구 같은주소로 1","ref":"{s}"}'')->>''ref''','false','이미 있는 주소면 안 침'),
    (5,'','select create_church(''A팀원교회'',''새사람'',''{"road":"서울 새주소로 5","ref":"{s}"}'')->>''ref''','false','추천한 교회 팀원이 만든 교회는 안 침'),
    (6,'','select create_church(''틀린코드교회'',''새사람'',''{"road":"서울 새주소로 6","ref":"ZZZZ2222"}'')->>''ok''','true','틀린 코드여도 교회는 만들어짐'),
    (0,'','select count(*) from public.referrals where church_id = (select id from churches where name=''틀린코드교회'')','0','틀린 코드는 추천 없음'),
    (7,'','select create_church(''AI교회'',''새사람'',''{"road":"서울 새주소로 7","ref":"{s}"}'')->>''ref''','true','둘째 추천 적힘'),
    (1,ca,'select public.my_ref()->>''n''','2','추천 2곳'),
    -- 실제로 쓰기 전엔 안 줌 (가입 기록·같은 날 편집만)
    (0,'','insert into edit_log (church_id, user_id, name, action, target_type, target_id, summary) select id, created_by, ''새사람'', ''create'', ''service'', ''x'', ''빈 예배'' from churches where name=''추천새교회'' returning 1','1','가입한 날 편집 1번'),
    (0,'','select public.ref_settle()','0','하루만 쓰면 아직 안 줌'),
    (0,'','select free_pts from churches where id=''{a}''','0','A는 아직 0'),
    -- 다른 날 편집 → 줌
    (0,'','insert into edit_log (church_id, user_id, name, action, target_type, target_id, summary, at) select id, created_by, ''새사람'', ''edit'', ''service'', ''x'', ''고침'', now() - interval ''1 day'' from churches where name=''추천새교회'' returning 1','1','다른 날 편집'),
    (0,'','select public.ref_settle()','1','이틀 쓰면 줌'),
    (0,'','select free_pts from churches where id=''{a}''','50','A에 AI 10번(50점)'),
    (0,'','select public.ref_settle()','0','두 번 주지 않음'),
    -- AI 한 번 → 줌
    (0,'','insert into ai_daily (church_id, day, n) select id, current_date, 1 from churches where name=''AI교회'' returning 1','1','AI 1번 씀'),
    (1,ca,'select public.my_ref()->>''done''','2','추천 창을 열면 바로 확인해서 2곳 지급'),
    (0,'','select free_pts from churches where id=''{a}''','100','A에 모두 AI 20번'),
    (0,'','select count(*) from super_log where church_id=''{a}'' and what like ''추천 보상%''','2','마스터 기록 2줄'),
    (0,'','select public.ref_settle()::text','0','다시 돌려도 그대로'),
    (1,ca,'select public.super_referrals()::text','ERR:%','교회 관리자는 추천 목록 못 봄')
  ) as x(who, church, sql, want, label) loop
    perform set_config('request.jwt.claims', case when t.who > 0 then json_build_object('sub', u || t.who, 'role', 'authenticated')::text else '' end, true);
    perform set_config('request.jwt.claim.sub', case when t.who > 0 then u || t.who else '' end, true);
    perform set_config('request.headers', json_build_object('x-church', t.church)::text, true);
    begin
      if t.who > 0 then set local role authenticated; elsif t.who < 0 then set local role anon; end if;
      execute replace(replace(replace(t.sql, '{a}', ca), '{u}', u), '{s}', s) into got;
    exception when others then got := 'ERR:' || sqlerrm;
    end;
    reset role;
    if got in ('t','f') then got := case got when 't' then 'true' else 'false' end; end if;
    n := n + 1;
    if t.want = '{save}' then
      if got is null or got like 'ERR:%' then bad := bad || E'\n실패 · ' || t.label || ' · ' || coalesce(got, '(빈 값)'); else s := got; end if;
    elsif got is null or got not like t.want then
      bad := bad || E'\n실패 · ' || t.label || ' · ' || coalesce(got, '(빈 값)');
    end if;
  end loop;
  if bad <> '' then raise exception '%', bad; end if;
  raise exception '모두 통과 %개 (일부러 낸 오류예요. 시험 자료는 되돌렸어요)', n;
end $$;
