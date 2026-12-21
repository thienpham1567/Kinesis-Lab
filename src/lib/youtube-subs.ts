export type Cue = { start: number; dur: number; text: string };
export type TranslatedCue = Cue & { vi: string | null };

/** Accepts watch, youtu.be, shorts, embed and live links, or a bare 11-character id. */
export function parseVideoId(input: string): string | null {
  const raw = input.trim();
  if (/^[\w-]{11}$/.test(raw)) return raw;
  let url: URL;
  try {
    url = new URL(raw.includes("://") ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (!/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(url.hostname)) return null;
  const id = url.hostname.endsWith("youtu.be")
    ? url.pathname.slice(1)
    : (url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/)?.[1]);
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

/** Reads t=804s, t=13m24s, t=1h2m3s, t=45 or start=90 from a link; 0 when absent. */
export function parseStartTime(input: string): number {
  const value = input.match(/[?&#](?:t|start)=([\dhms]+)/)?.[1];
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value);
  const [, h = 0, m = 0, sec = 0] = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/) ?? [];
  return Number(h) * 3600 + Number(m) * 60 + Number(sec);
}

function decodeEntities(s: string) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** YouTube's timedtext XML escapes entities twice (&amp;#39;), so decode twice. */
export function parseTimedText(xml: string): Cue[] {
  return [...xml.matchAll(/<text start="([\d.]+)"(?: dur="([\d.]+)")?[^>]*>([\s\S]*?)<\/text>/g)]
    .map(([, start, dur, body]) => ({
      start: Number(start),
      dur: Number(dur ?? 0),
      text: decodeEntities(decodeEntities(body)).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(),
    }))
    .filter((cue) => cue.text);
}

/**
 * Caption cues break mid-sentence; join them into whole sentences so each line translates on its own.
 * ponytail: punctuation heuristic; auto-generated tracks without punctuation fall back to the 15 s cap.
 */
export function mergeCues(cues: Cue[], maxSpan = 15, maxGap = 2): Cue[] {
  const out: Cue[] = [];
  let cur: Cue | null = null;
  for (const cue of cues) {
    const end: number = cur ? cur.start + cur.dur : 0;
    if (cur && (cue.start - end > maxGap || cue.start + cue.dur - cur.start > maxSpan || /[.?!…。？！]["')\]]?$/.test(cur.text))) {
      out.push(cur);
      cur = null;
    }
    cur = cur
      ? { start: cur.start, dur: Math.max(cur.dur, cue.start + cue.dur - cur.start), text: `${cur.text} ${cue.text}` }
      : { ...cue };
  }
  if (cur) out.push(cur);
  return out;
}

/** The read-aloud time YouTube puts after each stamp ("1:06" + "1 phút, 6 giây"), Vietnamese or English. */
function spokenTime(start: number): RegExp {
  const units: [number, string, string][] = [
    [Math.floor(start / 3600), "giờ|tiếng", "hour"],
    [Math.floor((start % 3600) / 60), "phút", "minute"],
    [start % 60, "giây", "second"],
  ];
  const part = ([n, vi, en]: (typeof units)[number]) => `${n}\\s*(?:${vi}|${en}${n === 1 ? "" : "s"}),?\\s*`;
  return new RegExp(`^${units.map((u) => (u[0] ? part(u) : `(?:${part(u)})?`)).join("")}`, "i");
}

/**
 * Reads a transcript copied from YouTube's own "Show transcript" panel. A copy of the whole page works too:
 * transcript rows carry the read-aloud time, which video lengths, chapter lists and comments do not.
 */
export function parseTranscript(copied: string): Cue[] {
  const input = copied.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const stamp = /^((?:\d+:)?\d{1,2}:\d{2})(?!\d*:)(.*)$/;
  const rows: { start: number; text: string; spoken: boolean }[] = [];
  input.forEach((line, i) => {
    const [, time, rest] = line.match(stamp) ?? [];
    if (!time) return;
    const start = time.split(":").reduce((total, part) => total * 60 + Number(part), 0);
    const pattern = spokenTime(start);
    let spoken = false;
    let text = rest.trim();
    // Time, read-aloud time and sentence arrive on one line or on up to three.
    for (let next = i + 1; ; next++) {
      const said = text.match(pattern)?.[0] ?? "";
      if (said && !spoken) {
        spoken = true;
        text = text.slice(said.length).trim();
      }
      if (text || next > i + 2 || !input[next] || stamp.test(input[next])) break;
      text = input[next];
    }
    if (text) rows.push({ start, text, spoken });
  });
  const cues = (rows.some((r) => r.spoken) ? rows.filter((r) => r.spoken) : rows).filter((r, i, all) => !i || r.start >= all[i - 1].start);
  return cues.map(({ start, text }, i) => ({ start, dur: (cues[i + 1]?.start ?? start + 5) - start, text }));
}

/**
 * A line cut by the time cap loses its sentence, and the translation of both halves suffers. Moves the unfinished
 * end to the next line: from the last full stop, or where speech without punctuation starts a new clause.
 */
export function endAtSentence(cues: Cue[]): Cue[] {
  const out = cues.map((cue) => ({ ...cue }));
  for (let i = 0; i + 1 < out.length; i++) {
    const [line, next] = [out[i], out[i + 1]];
    if (next.start - (line.start + line.dur) > 2 || /[.?!…]["')\]]*$/.test(line.text)) continue;
    const stop = [...line.text.matchAll(/[.?!…]["')\]]*\s+(?=\S)/g)].at(-1);
    const clause = (words: string) => [...line.text.matchAll(new RegExp(`\\s+(?=(?:${words})\\b)`, "gi"))].filter((m) => m.index > line.text.length * 0.5).at(-1);
    const cut =
      stop ??
      (/[.?!]/.test(next.text) && /,/.test(line.text) ? undefined : clause("but|so|because|which|when|if|while|now|okay|and (?:then|you|we|it|they|this|that|he|she|i|so|if|when)"));
    if (!cut) continue;
    const at = cut.index + cut[0].length;
    const moved = line.dur * (1 - at / line.text.length);
    next.text = `${line.text.slice(at)} ${next.text}`;
    next.dur = next.start + next.dur - (line.start + line.dur - moved);
    next.start = line.start + line.dur - moved;
    line.text = line.text.slice(0, at).trim();
    line.dur -= moved;
  }
  return out;
}

type Track = { baseUrl: string; languageCode: string; kind?: string };

/** Fetches the video's own-language captions, preferring a human-made track over auto-generated. */
export async function fetchCaptions(videoId: string, signal?: AbortSignal) {
  // ponytail: the Android InnerTube client returns caption URLs that need no PO token; bump clientVersion if YouTube rejects it.
  const res = await fetch("https://www.youtube.com/youtubei/v1/player", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({ context: { client: { clientName: "ANDROID", clientVersion: "20.10.38" } }, videoId }),
  });
  if (!res.ok) throw new Error(`YouTube ${res.status}`);
  const data = (await res.json()) as {
    playabilityStatus?: { status?: string; reason?: string };
    videoDetails?: { title?: string };
    captions?: {
      playerCaptionsTracklistRenderer?: {
        captionTracks?: Track[];
        defaultTranslationSourceTrackIndices?: number[];
        defaultAudioTrackIndex?: number;
        audioTracks?: { captionTrackIndices?: number[] }[];
      };
    };
  };
  if (data.playabilityStatus?.status && data.playabilityStatus.status !== "OK") {
    const reason = data.playabilityStatus.reason;
    return { error: `Không mở được video này${reason ? ` (YouTube: ${reason})` : ""}.` } as const;
  }
  const list = data.captions?.playerCaptionsTracklistRenderer;
  const tracks = list?.captionTracks ?? [];
  // Auto-dubbed videos list an auto track per dub language; YouTube's own translation source is the original speech.
  const source =
    tracks[list?.defaultTranslationSourceTrackIndices?.[0] ?? -1] ??
    tracks[list?.audioTracks?.[list.defaultAudioTrackIndex ?? 0]?.captionTrackIndices?.[0] ?? -1] ??
    tracks.find((t) => t.kind === "asr");
  const lang = (t: Track) => t.languageCode.split("-")[0];
  const track =
    (source && tracks.find((t) => t.kind !== "asr" && lang(t) === lang(source))) ??
    source ??
    tracks.find((t) => t.kind !== "asr");
  if (!track) return { error: "Video này không có phụ đề." } as const;
  const captionRes = await fetch(track.baseUrl.replace("&fmt=srv3", ""), { signal });
  const cues = captionRes.ok ? endAtSentence(mergeCues(parseTimedText(await captionRes.text()))) : [];
  // YouTube answers too many caption downloads from one address with 429 or an empty body.
  if (!cues.length) return { error: "YouTube đang tạm giới hạn tải phụ đề từ máy này. Thử lại sau ít phút.", retry: true } as const;
  return { title: data.videoDetails?.title ?? "", language: track.languageCode, generated: track.kind === "asr", cues } as const;
}
