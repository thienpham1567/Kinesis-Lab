import { keepTermsWhole, MSK_TERMS, termsIn } from "@/lib/msk-terms";
import { fetchCaptions, parseVideoId, type Cue } from "@/lib/youtube-subs";

export const runtime = "nodejs";
export const maxDuration = 300;

// Vietnamese output takes ~2x the tokens of English input; these keep a block well inside maxTokens.
const BATCH_LINES = 25;
const BATCH_CHARS = 3500;
const PARALLEL = 3;
const MAX_LINES = 1500; // about three hours of speech

const SYSTEM = `Bạn là biên dịch viên y khoa, chuyên giải phẫu cơ–xương–khớp, vận động học, vật lý trị liệu/phục hồi chức năng và huấn luyện sức mạnh. Dịch phụ đề video sang tiếng Việt cho huấn luyện viên cá nhân.

Nguyên tắc:
- Chuẩn nghĩa trước, tự nhiên sau. Không thêm, bớt hay diễn giải ý; giữ nguyên số liệu, đơn vị, góc độ, số lần, số hiệp, tên riêng, tên thương hiệu.
- Tên cấu trúc giải phẫu dùng thuật ngữ tiếng Việt chuẩn trong giáo trình giải phẫu, kèm tên gốc trong ngoặc ở lần đầu xuất hiện trong lượt dịch, ví dụ "cơ mông nhỡ (gluteus medius)". Nếu "terms" có mục khớp, dùng đúng tên tiếng Việt đó (bỏ phần sau dấu "·" khi người nói chỉ nhắc cả cơ).
- Viết tắt lâm sàng giữ nguyên và giải nghĩa lần đầu: "dây chằng chéo trước (ACL)", "tầm vận động (ROM)".
- Bảng thuật ngữ bắt buộc: ${MSK_TERMS.map(([en, vi]) => `${en} → ${vi}`).join("; ")}.
- Phụ đề tự động có thể nhận sai thuật ngữ. Chỉ sửa khi ngữ cảnh cho thấy rõ thuật ngữ đúng; nếu không chắc, dịch sát chữ gốc.
- Mỗi phần tử là một đoạn lời nói liên tiếp; câu có thể kéo sang đoạn sau. Dịch để các đoạn nối lại liền mạch, nhưng ý của đoạn nào nằm ở đoạn đó. "context_before" chỉ để hiểu ngữ cảnh, không dịch.

Trả về JSON {"t": [...]} với đúng số phần tử và đúng thứ tự của "lines".`;

/** Gemini's OpenAI-compatible endpoint; the free tier of a Google AI Studio key is enough. */
async function translateBatch(cues: Cue[], before: Cue[], title: string, signal: AbortSignal): Promise<(string | null)[]> {
  const lines = cues.map((c) => c.text);
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GEMINI_API_KEY}`, "Content-Type": "application/json" },
    signal: AbortSignal.any([signal, AbortSignal.timeout(90_000)]),
    body: JSON.stringify({
      model: process.env.GEMINI_MODEL || "gemini-flash-latest",
      temperature: 0.1,
      max_tokens: 8192,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content: JSON.stringify({ video: title, terms: termsIn(lines.join(" ")), context_before: before.map((c) => c.text), lines }),
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const content = ((await res.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? "";
  const t = (JSON.parse(content) as { t?: unknown }).t;
  if (!Array.isArray(t) || t.length !== cues.length) throw new Error(`Translation returned ${Array.isArray(t) ? t.length : "no"} lines for ${cues.length}`);
  return t.map((s) => (typeof s === "string" && s.trim() ? s.trim() : null));
}

/**
 * NDJSON: a `captions` event first so the video can start at once, a `batch` event per
 * translated block (vi is null where a block failed), then `done` with the failed count.
 * With no GEMINI_API_KEY the captions event says `translator: "browser"` and the page translates on-device.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { url?: unknown };
  const videoId = typeof body.url === "string" ? parseVideoId(body.url) : null;
  if (!videoId) return Response.json({ error: "Link YouTube không hợp lệ." }, { status: 400 });

  let captions: Awaited<ReturnType<typeof fetchCaptions>>;
  try {
    captions = await fetchCaptions(videoId, req.signal);
  } catch (error) {
    if (req.signal.aborted) return new Response(null, { status: 499 });
    console.error("youtube-subs captions", error);
    return Response.json({ error: "Không lấy được phụ đề từ YouTube. Thử lại sau." }, { status: 502 });
  }
  if ("error" in captions) return Response.json({ error: captions.error }, { status: "retry" in captions ? 503 : 404 });

  const { title, language, generated } = captions;
  const cues = keepTermsWhole(captions.cues.slice(0, MAX_LINES));
  const batches: { from: number; cues: Cue[] }[] = [];
  let size = 0;
  cues.forEach((cue, i) => {
    const last = batches.at(-1);
    if (!last || last.cues.length >= BATCH_LINES || size + cue.text.length > BATCH_CHARS) {
      batches.push({ from: i, cues: [cue] });
      size = cue.text.length;
    } else {
      last.cues.push(cue);
      size += cue.text.length;
    }
  });
  const encoder = new TextEncoder();
  const translator = process.env.GEMINI_API_KEY ? "gemini" : "browser";

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) => {
        if (!req.signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      send({ type: "captions", videoId, title, language, generated, truncated: captions.cues.length > MAX_LINES, translator, batches: batches.length, lines: cues });

      let failed = 0;
      let quota = false;
      if (translator === "browser") {
        if (!req.signal.aborted) controller.close();
        return;
      }
      if (language.startsWith("vi")) {
        send({ type: "batch", from: 0, vi: cues.map((c) => c.text) });
      } else {
        let next = 0;
        await Promise.all(
          Array.from({ length: PARALLEL }, async () => {
            while (next < batches.length && !req.signal.aborted) {
              const { from, cues: block } = batches[next++];
              const run = () => translateBatch(block, cues.slice(Math.max(0, from - 3), from), title, req.signal);
              // One retry covers a cut-off or malformed reply; a used-up quota will not recover by retrying.
              const vi = await run()
                .catch((error: Error) => (req.signal.aborted || error.message.startsWith("Gemini 429") ? Promise.reject(error) : run()))
                .catch((error: Error) => {
                  failed++;
                  if (error.message.startsWith("Gemini 429")) quota = true;
                  if (!req.signal.aborted) console.error("youtube-subs translate", error);
                  return block.map(() => null);
                });
              send({ type: "batch", from, vi });
            }
          }),
        );
      }
      send({ type: "done", failed, batches: batches.length, ...(quota ? { reason: "quota" } : {}) });
      if (!req.signal.aborted) controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
