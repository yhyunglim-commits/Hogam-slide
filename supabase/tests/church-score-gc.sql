-- 시험 프로젝트 전용: 어디에도 안 쓰는 악보 그림만 지워지는지 봐요. 실제 서버에서는 돌리지 마세요.
do $$
declare c uuid := '00000000-0000-0000-0000-000000000002'; n int;
begin
  if (select count(*) from public.songs) > 50 then raise exception '곡이 너무 많아요. 실제 서버 같아서 멈췄어요'; end if;
  insert into public.songs (church_id, title, result) values (c, '악보시험곡', '{"title":"악보시험곡","sections":[],"score":{"id":"sgcsong","st":[]}}') on conflict do nothing;
  insert into public.services (church_id, id, name, text, results) values (c, 'gc-svc', '악보시험', '', '[{"title":"x","sections":[],"score":{"id":"sgcsvc","st":[]}}]') on conflict (id) do nothing;
  insert into public.edit_log (church_id, action, target_type, target_id, before) values (c, 'delete', 'song', '악보시험곡2', '{"title":"악보시험곡2","result":{"score":{"id":"sgclog","st":[]}}}');
  alter table public.team_settings disable trigger user;
  insert into public.team_settings (church_id, key, value, updated_at) values
    (c, 'media.score.sgcsong.0', '"a"', now() - interval '2 days'),
    (c, 'media.score.sgcsvc.0', '"a"', now() - interval '2 days'),
    (c, 'media.score.sgclog.0', '"a"', now() - interval '2 days'),
    (c, 'media.score.sgcgone.0', '"a"', now() - interval '2 days'),
    (c, 'media.score.sgcgone.1', '"a"', now() - interval '2 days'),
    (c, 'media.score.sgcnew.0', '"a"', now())
    on conflict (church_id, key) do update set value = excluded.value, updated_at = excluded.updated_at;
  alter table public.team_settings enable trigger user;
  n := public.clear_orphan_scores();
  if exists (select 1 from public.team_settings where church_id = c and key like 'media.score.sgcgone.%') then raise exception '실패: 안 쓰는 그림이 남음'; end if;
  if not exists (select 1 from public.team_settings where church_id = c and key = 'media.score.sgcsong.0') then raise exception '실패: 보관함 곡 그림이 지워짐'; end if;
  if not exists (select 1 from public.team_settings where church_id = c and key = 'media.score.sgcsvc.0') then raise exception '실패: 예배 기록 그림이 지워짐'; end if;
  if not exists (select 1 from public.team_settings where church_id = c and key = 'media.score.sgclog.0') then raise exception '실패: 되살리기 기록 그림이 지워짐'; end if;
  if not exists (select 1 from public.team_settings where church_id = c and key = 'media.score.sgcnew.0') then raise exception '실패: 막 만든 그림이 지워짐'; end if;
  if not exists (select 1 from cron.job where jobname = 'hogam-clear-scores' and active) then raise exception '실패: 날마다 도는 일이 없음'; end if;
  delete from public.team_settings where church_id = c and key like 'media.score.sgc%';
  delete from public.songs where church_id = c and title = '악보시험곡';
  delete from public.services where id = 'gc-svc';
  delete from public.edit_log where target_id in ('악보시험곡', '악보시험곡2', 'gc-svc');
end $$;
select '모두 통과' 결과;
