import { createHash, timingSafeEqual } from "node:crypto";
import { hasSupabase } from "@/lib/supabase/server";

/** Routes to the owner's private store, shared between their devices: every request needs the owner's code. */
const MIN_CODE = 12;
export const PRIVATE_BUCKET = "vietsub";
export const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };
export const fail = (error: string, status: number) => Response.json({ error }, { status, headers: PRIVATE_HEADERS });
const digest = (value: string) => createHash("sha256").update(value).digest();

/** Null when the caller may go on. */
export async function refuse(req: Request): Promise<Response | null> {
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
