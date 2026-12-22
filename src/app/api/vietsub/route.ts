import { createHash, timingSafeEqual } from "node:crypto";
import { hasSupabase, supabase } from "@/lib/supabase/server";
import { VIDEO_LIBRARY } from "@/lib/video-library";

export const runtime = "nodejs";

/**
 * The owner's own copy of the translated subtitles, shared between their devices. These are full transcripts of
 * other people's videos, so the bucket is private and every request needs the owner's code.
 */
const BUCKET = "vietsub";
const MIN_CODE = 12;
const MAX_LINES = 1500;
const IDS = new Set(VIDEO_LIBRARY.flatMap((group) => group.videos.map((video) => video.id)));
const HEADERS = { "Cache-Control": "private, no-store" };

const fail = (error: string, status: number) => Response.json({ error }, { status, headers: HEADERS });
/** Names a stored translation by its content, so a device can tell whether its own copy is current. */
const versionOf = (file: string) => createHash("sha256").update(file).digest("hex").slice(0, 16);
const digest = (value: string) => createHash("sha256").update(value).digest();

/** Null when the caller may go on. */
async function refuse(req: Request): Promise<Response | null> {
  const code = process.env.VIETSUB_CODE ?? "";
  if (!hasSupabase() || code.length < MIN_CODE) return fail("Máy chủ này chưa bật đồng bộ.", 503);
  let given = "";
  try {
    // Header values are ASCII only, so the page sends the code percent-encoded.
    given = decodeURIComponent(req.headers.get("x-vietsub-code") ?? "");
  } catch {
    // malformed encoding: treated as a wrong code
  }
  if (timingSafeEqual(digest(given), digest(code))) return null;
  // ponytail: a fixed delay plus a 12+ character code; add a per-address limit if the code ever gets shorter.
  await new Promise((resolve) => setTimeout(resolve, 700));
  return fail("Mã không đúng.", 401);
}

/** No id: the ids kept so far. With ?id=: that translation, or 204 when &have= names the version kept now. */
export async function GET(req: Request) {
  const refused = await refuse(req);
  if (refused) return refused;
  const store = supabase().storage.from(BUCKET);
  const query = new URL(req.url).searchParams;
  const id = query.get("id");
  if (id === null) {
    const { data, error } = await store.list("", { limit: 1000 });
    if (error && !/not found/i.test(error.message)) return fail("Không đọc được kho Vietsub.", 502);
    return Response.json({ ids: (data ?? []).map((file) => file.name.replace(/\.json$/, "")).filter((name) => IDS.has(name)) }, { headers: HEADERS });
  }
  if (!IDS.has(id)) return fail("Không có video này.", 404);
  const { data, error } = await store.download(`${id}.json`);
  if (error || !data) return fail("Chưa có bản dịch của video này.", 404);
  const file = await new Response(data).text();
  const version = versionOf(file);
  if (query.get("have") === version) return new Response(null, { status: 204, headers: HEADERS });
  return new Response(file, { headers: { ...HEADERS, "Content-Type": "application/json", "x-vietsub-version": version } });
}

export async function PUT(req: Request) {
  const refused = await refuse(req);
  if (refused) return refused;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const id = body?.videoId;
  const lines = body?.lines;
  if (!body || typeof id !== "string" || !IDS.has(id) || !Array.isArray(lines) || !lines.length || lines.length > MAX_LINES) {
    return fail("Bản dịch không hợp lệ.", 400);
  }
  const clean = lines.map((line) => ({ start: line?.start, dur: line?.dur, text: line?.text, vi: line?.vi }));
  if (!clean.every((l) => Number.isFinite(l.start) && Number.isFinite(l.dur) && typeof l.text === "string" && typeof l.vi === "string" && l.vi)) {
    return fail("Bản dịch còn thiếu câu.", 400);
  }
  const file = JSON.stringify({
    videoId: id,
    title: String(body.title ?? ""),
    language: String(body.language ?? "en"),
    generated: body.generated === true,
    truncated: body.truncated === true,
    translator: body.translator === "gemini" ? "gemini" : "browser",
    lines: clean,
  });
  const storage = supabase().storage;
  const upload = () => storage.from(BUCKET).upload(`${id}.json`, file, { contentType: "application/json", upsert: true });
  let { error } = await upload();
  if (error && /bucket not found/i.test(error.message)) {
    await storage.createBucket(BUCKET, { public: false });
    ({ error } = await upload());
  }
  if (error) {
    console.error("vietsub upload", error);
    return fail("Không lưu được bản dịch.", 502);
  }
  return Response.json({ version: versionOf(file) }, { headers: HEADERS });
}
