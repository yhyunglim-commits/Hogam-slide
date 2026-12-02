// OBS 주소(21단계) 시험: 열쇠로 지금 그림만 받는지, 다른 교회·끊은 주소·로그인 안 한 사람이 막히는지 봐요.
// 시험 프로젝트에서만 돌려요.  TEST_URL=... TEST_KEY=... TEST_PW=... node supabase/tests/church-obs.mjs
// church-step2-seed.sql 을 넣은 뒤에 돌려요. A = test2 (옥수교회 관리자), B = test3 (시험교회 관리자).
import { readFileSync } from 'node:fs';
const URL_ = process.env.TEST_URL, KEY = process.env.TEST_KEY, PW = process.env.TEST_PW;
const live = readFileSync(new URL('../../config.js', import.meta.url), 'utf8').match(/SUPABASE_URL:\s*'([^']+)'/)[1];
if (!URL_ || !KEY || !PW) { console.error('TEST_URL, TEST_KEY, TEST_PW를 넣어 주세요'); process.exit(2); }
if (URL_.replace(/\/$/, '') === live.replace(/\/$/, '')) { console.error('실제 서버 주소예요. 시험 프로젝트에서만 돌려요'); process.exit(2); }
const OKSU = '00000000-0000-0000-0000-000000000001', C2 = '00000000-0000-0000-0000-000000000002';

async function token(email) {
  const t = await (await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: PW }) })).json();
  if (!t.access_token) { console.error('로그인 실패', email, t); process.exit(2); }
  return t.access_token;
}
const tA = await token('test2@hogamslide.app'), tB = await token('test3@hogamslide.app');
// 함수 부르기: tok 없으면 로그인 안 한 사람(OBS). {ok, status, data}
async function rpc(fn, body = {}, tok = null, church = null) {
  const h = { apikey: KEY, Authorization: `Bearer ${tok || KEY}`, 'Content-Type': 'application/json' };
  if (church) h['x-church'] = church;
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: h, body: JSON.stringify(body) });
  const t = await r.text(); let data = null; try { data = JSON.parse(t); } catch { data = t; }
  return { ok: r.ok, status: r.status, data };
}
const A = (fn, b) => rpc(fn, b, tA, OKSU), B = (fn, b) => rpc(fn, b, tB, C2), pull = (t, seq = -1) => rpc('obs_pull', { p_token: t, p_seq: seq });
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

let fail = 0;
async function check(name, fn) {
  try { const why = await fn(); if (why) { fail++; console.log('실패 ·', name, '·', why); } else console.log('통과 ·', name); }
  catch (e) { fail++; console.log('실패 ·', name, '·', e.message); }
}
let tok1, tok2, tokB;
await check('관리자가 주소를 만들면 32글자 열쇠', async () => {
  const r = await A('obs_link_new'); tok1 = r.data;
  if (!r.ok || typeof tok1 !== 'string' || !/^[A-Za-z0-9_-]{32}$/.test(tok1)) return JSON.stringify(r);
});
await check('팀원은 주소가 있는지 알 수 있음', async () => { const r = await A('obs_link_info'); if (!r.data?.on) return JSON.stringify(r); });
await check('열쇠로 받으면 아직 그림 없음', async () => { const r = await pull(tok1); if (!r.data?.ok || r.data.png !== null) return JSON.stringify(r.data); });
let seq;
await check('팀원이 올린 그림을 열쇠로 받음', async () => {
  const p = await A('obs_push', { p_png: PNG }); seq = p.data; if (!p.ok || !(seq > 0)) return JSON.stringify(p);
  const r = await pull(tok1); if (r.data?.png !== PNG || r.data.seq !== seq) return JSON.stringify(r.data).slice(0, 200);
});
await check('번호가 같으면 그림 없이 같다고만', async () => { const r = await pull(tok1, seq); if (!r.data?.same || 'png' in r.data) return JSON.stringify(r.data).slice(0, 200); });
await check('비우면(검은 화면·끝) 그림 없음', async () => {
  await A('obs_push', { p_png: null }); const r = await pull(tok1, seq); if (r.data?.png !== null || r.data.same) return JSON.stringify(r.data).slice(0, 200);
  await A('obs_push', { p_png: PNG });
});
await check('PNG 그림이 아니면 못 올림', async () => { const r = await A('obs_push', { p_png: 'data:text/html;base64,PHNjcmlwdD4=' }); if (r.ok) return '올라감'; });
await check('너무 큰 그림은 못 올림', async () => { const r = await A('obs_push', { p_png: 'data:image/png;base64,' + 'A'.repeat(3000001) }); if (r.ok) return '올라감'; });
await check('틀린 열쇠·짧은 열쇠·빈 열쇠는 못 받음', async () => {
  for (const t of ['x'.repeat(32), tok1.slice(0, 31), '', null]) { const r = await pull(t); if (r.data?.ok !== false) return `${t} → ${JSON.stringify(r.data).slice(0, 120)}`; }
});
await check('로그인 안 한 사람은 주소를 못 만들고 그림도 못 올림', async () => {
  const a = await rpc('obs_link_new'), b = await rpc('obs_push', { p_png: PNG }), c = await rpc('obs_link_off');
  if (a.ok || b.ok || c.ok) return [a.status, b.status, c.status].join();
});
await check('다른 교회 사람은 우리 교회 주소를 만들거나 끊거나 올리지 못함', async () => {
  const a = await rpc('obs_link_new', {}, tB, OKSU), b = await rpc('obs_link_off', {}, tB, OKSU), c = await rpc('obs_push', { p_png: PNG }, tB, OKSU);
  if (a.ok || b.ok || c.ok) return [a.status, b.status, c.status].join();
  if ((await pull(tok1)).data?.ok !== true) return '우리 주소가 끊김';
});
await check('다른 교회가 올린 그림은 우리 주소로 안 나옴', async () => {
  const p0 = await B('obs_push', { p_png: PNG }); if (p0.data !== null) return '주소 없는 교회 그림이 저장됨 ' + JSON.stringify(p0.data);
  tokB = (await B('obs_link_new')).data; const PNG2 = 'data:image/png;base64,QkJC';
  await B('obs_push', { p_png: PNG2 });
  const mine = await pull(tok1), theirs = await pull(tokB);
  if (mine.data?.png !== PNG || theirs.data?.png !== PNG2) return JSON.stringify([mine.data, theirs.data]).slice(0, 300);
  await B('obs_link_off');
});
await check('주소를 다시 만들면 옛 주소는 바로 끊김', async () => {
  tok2 = (await A('obs_link_new')).data; const o = await pull(tok1), n = await pull(tok2);
  if (o.data?.ok !== false || n.data?.ok !== true || tok2 === tok1) return JSON.stringify([o.data, n.data]);
  if (n.data.png !== null) return '새 주소에 옛 그림이 남음';
});
await check('끊으면 열쇠로 못 받고 올린 그림도 안 남음', async () => {
  await A('obs_push', { p_png: PNG }); const off = await A('obs_link_off'); if (!off.ok) return JSON.stringify(off);
  const r = await pull(tok2), p = await A('obs_push', { p_png: PNG }), i = await A('obs_link_info');
  if (r.data?.ok !== false || p.data !== null || i.data !== null) return JSON.stringify([r.data, p.data, i.data]);
});
await check('표는 화면에서 직접 못 읽음 (함수로만)', async () => {
  for (const t of ['obs_links', 'obs_frames']) { const r = await fetch(`${URL_}/rest/v1/${t}?select=*`, { headers: { apikey: KEY, Authorization: `Bearer ${tA}`, 'x-church': OKSU } }); if (r.ok) { const j = await r.json(); if (j.length) return t + ' 읽힘'; } }
});
console.log(fail ? `실패 ${fail}개` : '모두 통과');
process.exit(fail ? 1 : 0);
