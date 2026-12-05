// 호감슬라이드 — 무료 사진 찾기 (Pixabay)
// 비밀값(Secrets): PIXABAY_API_KEY  (pixabay.com 가입 뒤 https://pixabay.com/api/docs/ 에서 보여요)
// Supabase › Edge Functions 에 "photos" 라는 이름으로 만들어요. 함수 설정의 "Verify JWT"는 꺼 주세요.
// (팀원인지는 이 코드가 직접 확인해요. ai 기능과 같은 방식)
// {q, page} → 찾기: 가로 사진 24장씩의 작은 그림 주소와 올린 사람 이름
// {get: 사진 번호} → 그 사진(가로 최대 1280)을 받아 base64로 돌려줘요. 화면이 우리 교회 보관함에 담아요
// Pixabay 약속: 찾은 결과는 24시간 저장해 두고 다시 써요(photo_cache) · 사진을 계속 쓸 때는 Pixabay 주소가 아니라 우리 쪽에 받아 둬요
import { createClient } from "npm:@supabase/supabase-js@2";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-church",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const okUrl = (u: unknown) => typeof u === "string" && (u.startsWith("https://pixabay.com/") || u.startsWith("https://cdn.pixabay.com/"));
const DAY = 24 * 3600_000;
type Hit = { id: number; user?: string; tags?: string; pageURL?: string; previewURL?: string; webformatURL?: string; largeImageURL?: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    // 팀원만 쓸 수 있어요
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: u } = await admin.auth.getUser(token);
    if (!u?.user) return reply({ error: "다시 로그인해 주세요", code: "not_granted" }, 401);
    const h = req.headers.get("x-church") ?? "";
    if (h && !UUID.test(h)) return reply({ error: "교회를 다시 골라 주세요", code: "not_granted" }, 403);
    const { data: church, error: cErr } = await admin.rpc("ai_church", { p_user: u.user.id, p_church: h || null });
    if (cErr) return reply({ error: "서버가 교회를 확인하지 못했어요. 잠시 뒤에 다시 해 주세요" }, 500);
    if (!church) return reply({ error: "이 교회 팀원만 쓸 수 있어요. 새로고침한 뒤 다시 해 주세요", code: "not_granted" }, 403);

    const key = Deno.env.get("PIXABAY_API_KEY");
    if (!key) return reply({ error: "관리자가 아직 사진 검색 키를 넣지 않았어요" }, 500);
    const busy = () => reply({ error: "사진 검색이 잠시 붐벼요. 조금 뒤에 다시 해 주세요", code: "busy" }, 503);

    // Pixabay에 묻기. 같은 물음은 24시간 동안 저장한 답을 써요 (fresh면 저장한 답을 건너뛰어요)
    const ask = async (params: Record<string, string>, fresh = false): Promise<{ hits: Hit[]; totalHits: number } | number> => {
      const k = JSON.stringify(params);
      if (!fresh) {
        const { data: c } = await admin.from("photo_cache").select("v,at").eq("k", k).maybeSingle();
        if (c && Date.now() - new Date(c.at).getTime() < DAY) return c.v;
      }
      const qs = new URLSearchParams({ key, image_type: "photo", safesearch: "true", ...params });
      const r = await fetch("https://pixabay.com/api/?" + qs);
      if (!r.ok) return r.status;
      const v = await r.json();
      const { error } = await admin.from("photo_cache").upsert({ k, v, at: new Date().toISOString() });
      if (error) console.error("photo_cache", error.message);
      return v;
    };
    const body = await req.json().catch(() => ({}));

    // 사진 한 장 받기: 번호로 Pixabay에 다시 물어 진짜 주소를 얻어요(아무 주소나 대신 받아 주지 않게)
    if (body.get != null) {
      const id = String(body.get);
      if (!/^\d{1,12}$/.test(id)) return reply({ error: "사진 번호가 이상해요" }, 400);
      for (const fresh of [false, true]) { // 저장한 답의 주소가 만료됐으면 한 번 새로 물어요
        const v = await ask({ id }, fresh);
        if (v === 429) return busy();
        const p = typeof v === "number" ? null : v.hits?.[0];
        if (!p) return reply({ error: "사진을 찾지 못했어요. 다른 사진을 골라 주세요" }, 404);
        if (!okUrl(p.largeImageURL)) return reply({ error: "사진을 받지 못했어요" }, 502);
        const ir = await fetch(p.largeImageURL!);
        const mime = (ir.headers.get("content-type") ?? "").split(";")[0];
        if (!ir.ok || !/^image\/(jpeg|png|webp)$/.test(mime)) { if (!fresh) continue; return reply({ error: "사진을 받지 못했어요. 다시 해 주세요" }, 502); }
        const buf = new Uint8Array(await ir.arrayBuffer());
        if (buf.length > 8 * 1048576) return reply({ error: "사진이 너무 커요. 다른 사진을 골라 주세요" }, 413);
        return reply({ mime, data: encodeBase64(buf), by: String(p.user ?? ""), url: String(p.pageURL ?? "") });
      }
    }

    // 찾기
    const q = String(body.q ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    if (!q) return reply({ error: "찾을 낱말을 적어 주세요" }, 400);
    const page = Math.min(10, Math.max(1, Math.floor(Number(body.page)) || 1));
    const v = await ask({ q: q.toLowerCase(), lang: "ko", orientation: "horizontal", min_width: "1280", per_page: "24", page: String(page) });
    if (v === 429) return busy();
    if (typeof v === "number") return reply({ error: "사진을 찾지 못했어요. 잠시 뒤에 다시 해 주세요" }, 502);
    const photos = (Array.isArray(v.hits) ? v.hits : []).filter((p) => okUrl(p.webformatURL)).map((p) => ({
      id: p.id, by: String(p.user ?? "").slice(0, 60), alt: String(p.tags ?? "").slice(0, 120), url: String(p.pageURL ?? ""),
      t: String(p.webformatURL).replace("_640.", "_340."), p: okUrl(p.previewURL) ? p.previewURL : "",
    }));
    return reply({ photos, more: page * 24 < Math.min(Number(v.totalHits) || 0, 240) });
  } catch (_e) {
    return reply({ error: "사진 요청을 처리하지 못했어요" }, 500);
  }
});
