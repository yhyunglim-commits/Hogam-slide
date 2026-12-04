// 예배 첫 장 미리보기(22단계) 자동 시험. 시험 프로젝트에서만 돌려요.  TEST_URL=... TEST_KEY=... TEST_PW=... node supabase/tests/church-thumbs.mjs
// A = test2 (옥수교회), B = test3 (시험교회).
import { readFileSync } from 'node:fs';
const URL_ = process.env.TEST_URL, KEY = process.env.TEST_KEY, PW = process.env.TEST_PW;
const live = readFileSync(new URL('../../config.js', import.meta.url), 'utf8').match(/SUPABASE_URL:\s*'([^']+)'/)[1];
if (!URL_ || !KEY || !PW) { console.error('TEST_URL, TEST_KEY, TEST_PW를 넣어 주세요'); process.exit(2); }
if (URL_.replace(/\/$/, '') === live.replace(/\/$/, '')) { console.error('실제 서버 주소예요. 시험 프로젝트에서만 돌려요'); process.exit(2); }
async function login(email) {
  const t = await (await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: PW }) })).json();
  if (!t.access_token) { console.error('로그인 실패', email, t); process.exit(2); }
  const api = async (path, { method = 'GET', body, prefer } = {}) => {
    const r = await fetch(`${URL_}/rest/v1/${path}`, { method, headers: { apikey: KEY, Authorization: `Bearer ${t.access_token}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) }, body: body && JSON.stringify(body) });
    const x = await r.text(); let j; try { j = x ? JSON.parse(x) : null; } catch { j = x; }
    if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${x}`);
    return j;
  };
  const put = (id, thumb) => api('service_thumbs', { method: 'POST', body: { id, thumb }, prefer: 'resolution=merge-duplicates,return=representation' });
  return { api, put, rpc: (f, b) => api(`rpc/${f}`, { method: 'POST', body: b }), thumb: async (id) => (await api(`service_thumbs?id=eq.${id}&select=*`))[0] };
}
const A = await login('test2@hogamslide.app'), B = await login('test3@hogamslide.app');
let fail = 0;
async function check(name, fn) {
  try { const why = await fn(); if (why) { fail++; console.log('실패 ·', name, '·', why); } else console.log('통과 ·', name); }
  catch (e) { fail++; console.log('실패 ·', name, '·', e.message); }
}
const no = p => p.then(() => false, () => true); // 막혔으면 true
const ID = 'thumb-' + Date.now(), JPG = 'data:image/jpeg;base64,' + 'A'.repeat(2000);
await A.rpc('save_service', { p_id: ID, p_base: null, p_name: '미리보기 시험', p_text: '가사', p_results: [], p_verse_in: '', p_b_title: '', p_dirty: false });
const svBefore = (await A.api(`services?id=eq.${ID}&select=version,updated_at`))[0];

await check('우리 교회 예배에 그림을 올리면 교회·고친 때를 서버가 채움', async () => {
  const [r] = await A.put(ID, JPG);
  if (!r.church_id || Math.abs(Date.now() - Date.parse(r.updated_at)) > 120e3) return JSON.stringify(r).slice(0, 200);
});
await check('그림을 다시 올려도(덮어쓰기) 예배의 판 번호·고친 때는 그대로', async () => {
  await A.put(ID, JPG + 'B');
  const s = (await A.api(`services?id=eq.${ID}&select=version,updated_at`))[0];
  if (s.version !== svBefore.version || s.updated_at !== svBefore.updated_at) return JSON.stringify([svBefore, s]);
  if ((await A.thumb(ID)).thumb !== JPG + 'B') return '덮어쓰기 안 됨';
});
await check('다른 교회는 그림을 못 봄', async () => { if (await B.thumb(ID)) return '보임'; });
await check('다른 교회는 우리 예배 번호에 그림을 못 걸고 못 바꿈', async () => {
  if (!(await no(B.put(ID, JPG)))) return '걸림';
  await B.api(`service_thumbs?id=eq.${ID}`, { method: 'PATCH', body: { thumb: JPG + 'X' } }).catch(() => {});
  if ((await A.thumb(ID)).thumb !== JPG + 'B') return '바뀜';
});
await check('다른 교회는 우리 그림을 못 지움', async () => {
  await B.api(`service_thumbs?id=eq.${ID}`, { method: 'DELETE' }).catch(() => {});
  if (!(await A.thumb(ID))) return '지워짐';
});
await check('없는 예배·JPEG 아닌 것·너무 큰 것은 막힘', async () => {
  if (!(await no(A.put('없는예배-' + Date.now(), JPG)))) return '없는 예배';
  if (!(await no(A.put(ID, 'data:image/png;base64,AAAA')))) return 'PNG';
  if (!(await no(A.put(ID, 'data:image/jpeg;base64,' + 'A'.repeat(80001))))) return '큰 것';
});
await check('우리 교회는 그림을 지울 수 있음', async () => {
  await A.api(`service_thumbs?id=eq.${ID}`, { method: 'DELETE' });
  if (await A.thumb(ID)) return '안 지워짐';
  await A.put(ID, JPG);
});
await check('예배를 휴지통에서 완전히 지우면 그림도 같이 지워짐', async () => {
  await A.api(`services?id=eq.${ID}`, { method: 'PATCH', body: { deleted_at: new Date().toISOString() } });
  if (!(await A.thumb(ID))) return '휴지통에 넣자마자 지워짐 (되돌릴 때 그림이 없어짐)';
  if ((await A.rpc('purge_service', { p_id: ID })) !== true) return '예배가 안 지워짐';
  if (await A.thumb(ID)) return '그림이 남음';
});
console.log(fail ? `실패 ${fail}개` : '모두 통과');
process.exit(fail ? 1 : 0);
