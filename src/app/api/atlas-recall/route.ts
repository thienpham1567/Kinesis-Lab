import { mergeProgress, parseProgress, type RecallProgress } from "@/lib/learning/recall";
import { fail, PRIVATE_BUCKET, PRIVATE_HEADERS, refuse } from "@/lib/owner-code";
import { supabase } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** Sits beside the translations, whose list only ever names library videos. */
const FILE = "atlas-recall.json";

/** Takes a device's answers, adds what the other devices sent, and returns the lot. */
export async function POST(req: Request) {
  const refused = await refuse(req);
  if (refused) return refused;
  const sent = parseProgress(await req.json().catch(() => null));
  if (!sent) return fail("Kết quả ôn không hợp lệ.", 400);
  // A device whose clock runs ahead would otherwise win every merge until that time comes.
  const now = new Date().toISOString();
  const mine: RecallProgress = Object.fromEntries(
    Object.entries(sent).map(([id, entry]) => [id, entry.at > now ? { ...entry, at: now } : entry]),
  );

  const store = supabase().storage.from(PRIVATE_BUCKET);
  // ponytail: read, merge, write without a lock. Every device keeps its own full copy, so answers lost to two
  // simultaneous writes come back with the next sync.
  const { data, error } = await store.download(FILE);
  if (error && !/not found/i.test(error.message)) return fail("Không đọc được kho.", 502);
  const text = data ? await new Response(data).text() : "{}";
  let kept: RecallProgress | null = null;
  try {
    kept = parseProgress(JSON.parse(text));
  } catch {
    // unreadable: refused below rather than overwritten
  }
  if (!kept) return fail("Bản lưu trong kho bị hỏng.", 502);

  const merged = JSON.stringify(mergeProgress(kept, mine));
  if (merged !== text) {
    const saved = await store.upload(FILE, merged, { contentType: "application/json", upsert: true, cacheControl: "0" });
    if (saved.error) {
      console.error("atlas recall upload", saved.error);
      return fail("Không lưu được kết quả ôn.", 502);
    }
  }
  return new Response(merged, { headers: { ...PRIVATE_HEADERS, "Content-Type": "application/json" } });
}
