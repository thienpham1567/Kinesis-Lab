"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon, PageHeading } from "@/components/WorkspaceUI";
import { LoadingIndicator } from "@/components/LoadingIndicator";
import { readNdjson } from "@/lib/ai/stream-events";
import { keepTermsWhole, protectTerms } from "@/lib/msk-terms";
import { VIDEO_LIBRARY } from "@/lib/video-library";
import { endAtSentence, mergeCues, parseStartTime, parseTranscript, type Cue } from "@/lib/youtube-subs";

/** vi: undefined while its block is being translated, null when that block failed. */
type Line = Cue & { vi?: string | null };
type Session = {
  videoId: string;
  title: string;
  language: string;
  generated: boolean;
  truncated: boolean;
  start: number;
  lines: Line[];
  batches: number;
  received: number;
  failed: number;
  finished: boolean;
  /** gemini: translated on the server; browser: on this device with Chrome's built-in Translator. */
  translator: "gemini" | "browser";
  reason?: "quota" | "unsupported" | "needs-click";
  /** On-device model download progress, 0–1, while it is fetched the first time. */
  download?: number;
};
type StreamEvent =
  | ({ type: "captions" } & Omit<Session, "start" | "received" | "failed" | "finished">)
  | { type: "batch"; from: number; vi: (string | null)[] }
  | { type: "done"; failed: number; reason?: "quota" };

type OnDeviceTranslator = { translate(text: string): Promise<string>; destroy(): void };
type TranslatorApi = {
  availability(langs: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(options: {
    sourceLanguage: string;
    targetLanguage: string;
    signal?: AbortSignal;
    monitor?: (m: EventTarget) => void;
  }): Promise<OnDeviceTranslator>;
};

type YTPlayer = { getCurrentTime(): number; seekTo(seconds: number, allowSeekAhead: boolean): void; playVideo(): void; destroy(): void };
type YTApi = { Player: new (el: HTMLElement, opts: object) => YTPlayer };

declare global {
  interface Window {
    YT?: YTApi;
    onYouTubeIframeAPIReady?: () => void;
    Translator?: TranslatorApi;
  }
}

/** Chrome's translator sometimes stops partway through a long unpunctuated line; its halves come out whole. */
async function translateWhole(translator: OnDeviceTranslator, text: string): Promise<string> {
  const vi = await translator.translate(text);
  if (text.length < 60 || vi.length >= text.length * 0.6) return vi;
  const middle = text.indexOf(" ", text.length / 2);
  if (middle < 0) return vi;
  const halves = `${await translateWhole(translator, text.slice(0, middle))} ${await translateWhole(translator, text.slice(middle + 1))}`;
  return halves.length > vi.length ? halves : vi;
}

const translatedCount = (lines: Line[]) => lines.filter((line) => line.vi !== undefined).length;

/**
 * Chrome's on-device Translator (138+): free and private. Its general model mistranslates anatomy
 * ("abduction" → "bắt cóc"), so glossary and atlas terms are locked first and restored after.
 * Starts at the viewer's position, then wraps to the beginning.
 */
async function translateOnDevice(start: Session, update: (s: Session) => void, signal: AbortSignal): Promise<Session> {
  let s: Session = { ...start, batches: start.lines.length, received: translatedCount(start.lines), failed: 0, reason: undefined, finished: false };
  const source = s.language.split("-")[0];
  const done = (patch: Partial<Session>) => {
    update((s = { ...s, ...patch, download: undefined, finished: !signal.aborted }));
    return s;
  };
  if (source === "vi") return done({ lines: s.lines.map((l) => ({ ...l, vi: l.text })), received: s.lines.length });
  const api = window.Translator;
  // Some Chromium builds expose the API without the model service, and availability() never settles.
  const availability = api
    ? await Promise.race([
        api.availability({ sourceLanguage: source, targetLanguage: "vi" }).catch(() => "unavailable"),
        new Promise<string>((resolve) => setTimeout(() => resolve("unavailable"), 8000)),
      ])
    : "unavailable";
  if (!api || availability === "unavailable") {
    return done({ failed: s.batches, reason: "unsupported" });
  }
  let translator: OnDeviceTranslator;
  try {
    translator = await api.create({
      sourceLanguage: source,
      targetLanguage: "vi",
      signal,
      monitor: (m) => m.addEventListener("downloadprogress", (e) => update((s = { ...s, download: (e as ProgressEvent).loaded }))),
    });
  } catch (error) {
    if (signal.aborted) throw error;
    // The first download needs a click on the page; a link opened from the address bar has none.
    return done({ failed: s.batches, reason: "needs-click" });
  }
  update((s = { ...s, download: undefined }));
  const lines = [...s.lines];
  const first = Math.max(0, lines.findLastIndex((l) => l.start <= s.start));
  let failed = 0;
  for (let n = 0; n < lines.length && !signal.aborted; n++) {
    const i = (first + n) % lines.length;
    if (lines[i].vi) continue;
    try {
      const locked = protectTerms(lines[i].text);
      lines[i] = { ...lines[i], vi: locked.restore(await translateWhole(translator, locked.text)) };
    } catch {
      if (signal.aborted) break;
      failed++;
      lines[i] = { ...lines[i], vi: null };
    }
    if (n === 0 || n % 6 === 5) update((s = { ...s, lines: [...lines], received: translatedCount(lines) }));
  }
  translator.destroy();
  return done({ lines, received: translatedCount(lines), failed });
}

function loadYouTubeApi(): Promise<YTApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return new Promise((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(window.YT!);
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      document.head.append(script);
    }
  });
}

const clock = (s: number) => {
  const t = Math.floor(s);
  const h = Math.floor(t / 3600);
  const mm = String(Math.floor((t % 3600) / 60)).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(t % 60).padStart(2, "0")}`;
};

const cacheKey = (id: string) => `yt-subs:v4:${id}`;
const CACHE_EVENT = "yt-subs-cached";
const LIBRARY = VIDEO_LIBRARY.flatMap((g) => g.videos);
const subscribeCache = (onChange: () => void) => {
  window.addEventListener(CACHE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CACHE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
};
/** Library ids already translated on this device, as one string so the snapshot compares by value. */
const cachedLibraryIds = () => LIBRARY.filter((v) => localStorage.getItem(cacheKey(v.id))).map((v) => v.id).join(" ");
/** The owner's code for the private store that carries translations between their devices. */
const CODE_KEY = "vietsub-code";
async function vault(code: string, path = "", body?: Session): Promise<Response> {
  return fetch(`/api/vietsub${path}`, {
    method: body ? "PUT" : "GET",
    headers: { "x-vietsub-code": encodeURIComponent(code), ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body),
  });
}
const vaultError = async (res: Response) =>
  new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Không kết nối được kho Vietsub.");
const storeLocally = (s: Session) => {
  try {
    localStorage.setItem(cacheKey(s.videoId), JSON.stringify(s));
    window.dispatchEvent(new Event(CACHE_EVENT));
  } catch {
    // storage full: the translation still shows, it just is not kept
  }
};
const keep = (s: Session) => {
  if (!s.lines.length) return;
  storeLocally(s);
  const code = localStorage.getItem(CODE_KEY);
  // A failed upload is retried on the next visit, when the page sends whatever the store lacks.
  if (code) void vault(code, "", s).catch(() => {});
};
/** The stored translation, or null when there is no code, no copy or no connection. */
async function fromVault(id: string, at: number): Promise<Session | null> {
  const code = localStorage.getItem(CODE_KEY);
  if (!code) return null;
  try {
    const res = await vault(code, `?id=${id}`);
    if (!res.ok) return null;
    const saved = (await res.json()) as Session;
    return { ...saved, start: at, batches: saved.lines.length, received: saved.lines.length, failed: 0, finished: true };
  } catch {
    return null;
  }
}
/** Captions from our API, then the translation: streamed from Gemini, or made on this device. */
async function fetchSession(id: string, at: number, update: (s: Session) => void, signal: AbortSignal): Promise<Session> {
  const res = await fetch("/api/youtube-subs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: id }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Không lấy được phụ đề.");
  let latest = null as Session | null;
  const set = (next: Session) => update((latest = next));
  for await (const event of readNdjson<StreamEvent>(res.body)) {
    if (event.type === "captions") {
      set({ ...event, start: at, received: 0, failed: 0, finished: false });
    } else if (latest && event.type === "batch") {
      const { from, vi } = event;
      set({
        ...latest,
        received: latest.received + 1,
        lines: latest.lines.map((line, i) => (i >= from && i < from + vi.length ? { ...line, vi: vi[i - from] } : line)),
      });
    } else if (latest && event.type === "done") {
      set({ ...latest, failed: event.failed, reason: event.reason, finished: true });
    }
  }
  if (!latest) throw new Error("Không lấy được phụ đề.");
  if (latest.translator === "browser") return translateOnDevice(latest, set, signal);
  // The connection dropped before `done`: whatever has not arrived counts as failed.
  if (!latest.finished) set({ ...latest, failed: latest.batches - latest.received, finished: true });
  return latest;
}

const REASONS: Record<NonNullable<Session["reason"]>, string> = {
  quota: "Hết lượt dịch miễn phí của Gemini lúc này. Thử lại sau ít phút.",
  unsupported: "Trình duyệt này chưa có bộ dịch tích hợp. Mở trang bằng Chrome trên máy tính (bản 138 trở lên).",
  "needs-click": "Lần đầu cần tải bộ dịch tiếng Việt về máy (miễn phí, một lần).",
};
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

export default function SubtitlesPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  /** Library video whose captions could not be fetched; the viewer can paste its transcript instead. */
  const [pasteFor, setPasteFor] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [now, setNow] = useState(0);
  const [follow, setFollow] = useState(true);
  const playerHost = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const pane = useRef<HTMLOListElement>(null);
  const request = useRef<AbortController | null>(null);
  const [prep, setPrep] = useState<{ done: number; total: number; title: string; error?: string } | null>(null);
  const prepRequest = useRef<AbortController | null>(null);
  const readyIds = useSyncExternalStore(subscribeCache, cachedLibraryIds, () => "");
  /** null: this device has no working code. */
  const [stored, setStored] = useState<string[] | null>(null);
  const [sync, setSync] = useState<{ busy?: boolean; note?: string; error?: string }>({});
  const ready = new Set([...readyIds.split(" ").filter(Boolean), ...(stored ?? [])]);

  const videoId = session?.videoId;
  const start = session?.start ?? 0;
  const lines = session?.lines ?? [];
  const active = lines.findLastIndex((line) => line.start <= now + 0.15);
  const current = lines[active];

  async function open(id: string, { fresh = false, at = 0 } = {}) {
    // Opened from deep in the library: bring the player (or the error) into view.
    document.querySelector("[data-workspace-scroll]")?.scrollTo({ top: 0 });
    setError("");
    setPasteFor(null);
    setFollow(true);
    window.history.replaceState(null, "", `?v=${id}${at ? `&t=${at}` : ""}`);

    const cached = fresh ? null : localStorage.getItem(cacheKey(id));
    if (cached) {
      try {
        return setSession({ ...(JSON.parse(cached) as Session), start: at });
      } catch {
        localStorage.removeItem(cacheKey(id));
      }
    }

    request.current?.abort();
    const controller = (request.current = new AbortController());
    let latest = null as Session | null;
    const update = (next: Session) => {
      setSession((latest = next));
      setLoading(false);
    };
    setSession(null);
    setLoading(true);
    try {
      const saved = fresh ? null : await fromVault(id, at);
      if (controller.signal.aborted) return;
      if (saved) {
        storeLocally(saved);
        return update(saved);
      }
      const final = await fetchSession(id, at, update, controller.signal);
      if (final.finished && !final.failed) keep(final);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (latest) update({ ...latest, failed: latest.batches - latest.received, finished: true });
      else {
        setError(err instanceof Error && !(err instanceof TypeError) ? err.message : "Mất kết nối tới máy chủ. Kiểm tra mạng rồi thử lại.");
        setPasteFor(id);
      }
    } finally {
      if (request.current === controller) setLoading(false);
    }
  }

  // Open the library video named in the address (?v=…&t=…) so a reload or a shared link lands on it.
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("v");
    if (!v || !LIBRARY.some((video) => video.id === v)) return;
    const at = parseStartTime(window.location.href);
    // Start on the next task so arrival does not cascade a render inside this effect.
    const timer = window.setTimeout(() => void open(v, { at }));
    return () => {
      window.clearTimeout(timer);
      request.current?.abort();
    };
  }, []);

  /** Checks the code, then sends the translations only this device has. */
  async function connect(code: string) {
    setSync({ busy: true, note: "Đang kết nối…" });
    try {
      const res = await vault(code);
      if (!res.ok) {
        if (res.status === 401) localStorage.removeItem(CODE_KEY);
        throw await vaultError(res);
      }
      localStorage.setItem(CODE_KEY, code);
      const ids = new Set(((await res.json()) as { ids: string[] }).ids);
      setStored([...ids]);
      const local = cachedLibraryIds().split(" ").filter((id) => id && !ids.has(id));
      for (const [done, id] of local.entries()) {
        setSync({ busy: true, note: `Đang lưu ${done + 1}/${local.length} bản dịch…` });
        const put = await vault(code, "", JSON.parse(localStorage.getItem(cacheKey(id))!) as Session);
        if (!put.ok) throw await vaultError(put);
        ids.add(id);
        setStored([...ids]);
      }
      setSync({});
    } catch (err) {
      setSync({ error: err instanceof Error && !(err instanceof TypeError) ? err.message : "Mất kết nối tới máy chủ." });
    }
  }

  useEffect(() => {
    const code = localStorage.getItem(CODE_KEY);
    if (!code) return;
    const timer = window.setTimeout(() => void connect(code));
    return () => window.clearTimeout(timer);
  }, []);

  // The IFrame API swaps its target for an iframe, so give it a node React does not own.
  useEffect(() => {
    const host = playerHost.current;
    if (!videoId || !host) return;
    let cancelled = false;
    let timer = 0;
    const target = document.createElement("div");
    host.replaceChildren(target);
    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      setNow(start);
      player.current = new YT.Player(target, {
        videoId,
        width: "100%",
        height: "100%",
        playerVars: { rel: 0, playsinline: 1, cc_load_policy: 0, start: Math.floor(start) },
      });
      timer = window.setInterval(() => {
        const t = player.current?.getCurrentTime?.();
        if (typeof t === "number") setNow(t);
      }, 250);
    });
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      player.current?.destroy();
      player.current = null;
    };
  }, [videoId, start]);

  useEffect(() => {
    const list = pane.current;
    const item = list?.children[active] as HTMLElement | undefined;
    if (!follow || !list || !item) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollTo({ top: item.offsetTop - list.clientHeight / 3, behavior: smooth ? "smooth" : "auto" });
  }, [active, follow]);

  async function translateHere(from: Session) {
    request.current?.abort();
    const controller = (request.current = new AbortController());
    setSession(from);
    try {
      const final = await translateOnDevice(from, setSession, controller.signal);
      if (final.finished && !final.failed) keep(final);
    } catch {
      // aborted by a newer request
    }
  }

  async function retranslate() {
    if (!session) return;
    if (session.translator !== "browser") return open(session.videoId, { fresh: true });
    return translateHere({ ...session, finished: false, lines: session.lines.map((l) => (l.vi === null ? { ...l, vi: undefined } : l)) });
  }

  function pasteTranscript(id: string, copied: string) {
    const cues = keepTermsWhole(endAtSentence(mergeCues(parseTranscript(copied))));
    if (!cues.length) return setError("Chưa thấy bản chép lời trong phần vừa dán. Mở bảng “Bản chép lời” trên YouTube rồi sao chép lại.");
    const video = LIBRARY.find((v) => v.id === id);
    setError("");
    setPasteFor(null);
    void translateHere({
      videoId: id,
      title: video?.title ?? "",
      language: "en",
      generated: video?.captions !== "manual",
      truncated: false,
      start: parseStartTime(window.location.href),
      lines: cues,
      batches: cues.length,
      received: 0,
      failed: 0,
      finished: false,
      translator: "browser",
    });
  }

  function closeVideo() {
    request.current?.abort();
    setSession(null);
    setLoading(false);
    setError("");
    setPasteFor(null);
    window.history.replaceState(null, "", window.location.pathname);
  }

  /** Translates every library video not yet on this device, one at a time, and keeps each. */
  async function prepareAll() {
    if (prep && !prep.error) {
      prepRequest.current?.abort();
      return setPrep(null);
    }
    const todo = LIBRARY.filter((v) => !ready.has(v.id));
    const controller = (prepRequest.current = new AbortController());
    for (const [done, video] of todo.entries()) {
      const step = { done, total: todo.length, title: video.titleVi };
      setPrep(step);
      // YouTube blocks caption downloads for a while after a burst (about 38 in a minute), so go slowly.
      if (done > 0) await new Promise((resolve) => setTimeout(resolve, 8000));
      if (controller.signal.aborted) return;
      try {
        const result = await fetchSession(video.id, 0, () => {}, controller.signal);
        if (result.finished && !result.failed) keep(result);
        else if (result.reason) return setPrep({ ...step, error: REASONS[result.reason] });
      } catch (err) {
        if (controller.signal.aborted) return;
        return setPrep({ ...step, error: err instanceof Error && !(err instanceof TypeError) ? err.message : "Mất kết nối tới máy chủ." });
      }
    }
    setPrep(null);
  }

  const seek = (seconds: number) => {
    player.current?.seekTo(seconds, true);
    player.current?.playVideo();
    setNow(seconds);
    setFollow(true);
  };

  const translating = session && !session.finished;
  const allFailed = session?.finished && session.failed > 0 && session.failed === session.batches;

  return (
    <div className="space-y-6">
      <PageHeading
        title="Video Vietsub"
        description="Chọn một video để xem kèm phụ đề tiếng Việt chạy theo từng câu."
      >
        {(session || loading) && (
          <button type="button" className="button-secondary" onClick={closeVideo}>
            <Icon name="arrow-left" className="size-4" />
            Thư viện video
          </button>
        )}
      </PageHeading>

      {error && (
        <p role="alert" className="flex items-start gap-2 text-sm leading-6 text-crimson">
          <Icon name="alert" className="mt-1 size-4" />
          {error}
        </p>
      )}

      {pasteFor && (
        <section aria-labelledby="paste-heading" className="panel space-y-3 p-4 sm:p-5">
          <h2 id="paste-heading" className="text-base font-semibold text-pretty text-ink">
            Dán phụ đề của “{LIBRARY.find((v) => v.id === pasteFor)?.titleVi}”
          </h2>
          <ol className="max-w-[68ch] list-decimal space-y-1 pl-5 text-sm leading-6 text-ink">
            <li>
              <a href={`https://www.youtube.com/watch?v=${pasteFor}`} target="_blank" rel="noreferrer" className="font-semibold text-cobalt underline underline-offset-2">
                Mở video trên YouTube
              </a>
              , bấm “…thêm” dưới video rồi “Hiện bản chép lời”.
            </li>
            <li>Khi các câu tiếng Anh đã hiện, chọn cả trang (Cmd+A hoặc Ctrl+A) rồi sao chép (Cmd+C hoặc Ctrl+C).</li>
            <li>Dán vào ô dưới đây. Trang tự lọc lấy phụ đề và dịch ngay.</li>
          </ol>
          <textarea
            aria-labelledby="paste-heading"
            rows={3}
            className="w-full px-3 py-2 text-sm"
            placeholder="Dán vào đây"
            value=""
            onChange={() => {}}
            onPaste={(event) => {
              event.preventDefault();
              pasteTranscript(pasteFor, event.clipboardData.getData("text/plain"));
            }}
          />
        </section>
      )}

      {session ? (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)]">
          <div className="min-w-0 space-y-4">
            {/* Phones keep the video in view while the list scrolls; the highlighted line stands in for the caption panel. */}
            <div className="max-lg:sticky max-lg:top-0 max-lg:z-10 max-lg:-mx-1 max-lg:bg-canvas max-lg:px-1 max-lg:py-2">
              <div ref={playerHost} className="aspect-video w-full overflow-hidden rounded-lg bg-black [&>*]:size-full" />
            </div>
            <section aria-label="Đoạn đang phát" className="panel min-h-32 p-4 max-lg:hidden sm:p-5">
              {current ? (
                <>
                  <p className="text-lg leading-8 font-semibold text-pretty text-ink sm:text-xl sm:leading-9">
                    {current.vi ?? current.text}
                  </p>
                  {current.vi && current.vi !== current.text && (
                    <p className="mt-2 text-sm leading-6 text-slate">{current.text}</p>
                  )}
                  {current.vi === undefined && <p className="mt-2 text-xs text-slate">Đoạn này đang được dịch…</p>}
                </>
              ) : (
                <p className="text-sm leading-6 text-slate">Phát video: bản dịch của đoạn đang nói hiện ở đây, câu gốc ngay bên dưới.</p>
              )}
            </section>
            {session.title && <h2 className="text-base font-semibold text-pretty text-ink max-lg:hidden">{session.title}</h2>}
          </div>

          <section
            aria-label="Bản dịch theo thời gian"
            className="panel flex h-[calc(100dvh-56vw-9.5rem)] min-h-72 flex-col overflow-hidden lg:sticky lg:top-4 lg:h-[min(calc(100dvh-9rem),780px)]"
          >
            <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-rule px-4 py-2 text-xs text-slate">
              <span role="status" className="flex items-center gap-2">
                {translating ? (
                  <>
                    <Icon name="spinner" className="size-3.5 animate-spin text-cobalt" />
                    {session.download !== undefined
                      ? `Đang tải bộ dịch tiếng Việt về máy · ${Math.round(session.download * 100)}%`
                      : `Đang dịch · ${Math.round((session.received / Math.max(1, session.batches)) * 100)}%`}
                  </>
                ) : session.failed > 0 ? (
                  <>
                    <Icon name="alert" className="size-3.5 shrink-0 text-caution" />
                    {session.reason ? REASONS[session.reason] : allFailed ? "Chưa dịch được." : `${session.failed}/${session.batches} phần chưa dịch được.`}
                  </>
                ) : (
                  <>
                    <Icon name="check" className="size-3.5 text-cleared" />
                    {session.language.split("-")[0].toUpperCase()} → VI ·{" "}
                    {session.translator === "browser" ? "dịch trên máy" : "Gemini, theo thuật ngữ chuyên ngành"}
                    {session.generated && " · từ phụ đề tự động"}
                  </>
                )}
                {session.truncated && " · chỉ 3 giờ đầu"}
              </span>
              <span className="flex items-center gap-1">
                {session.finished && session.failed > 0 && session.reason !== "unsupported" && (
                  <button type="button" className="button-secondary min-h-9 px-3 text-xs" onClick={() => void retranslate()}>
                    <Icon name={session.reason === "needs-click" ? "upload" : "refresh"} className="size-3.5" />
                    {session.reason === "needs-click" ? "Tải bộ dịch" : "Dịch lại"}
                  </button>
                )}
                {!follow && active >= 0 && (
                  <button type="button" className="button-secondary min-h-9 px-3 text-xs" onClick={() => setFollow(true)}>
                    <Icon name="target" className="size-3.5" />
                    Về đoạn đang phát
                  </button>
                )}
              </span>
            </div>
            <ol
              ref={pane}
              className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
              onWheel={() => setFollow(false)}
              onTouchMove={() => setFollow(false)}
              onKeyDown={(event) => SCROLL_KEYS.has(event.key) && event.target === event.currentTarget && setFollow(false)}
            >
              {lines.map((line, i) => {
                const isActive = i === active;
                return (
                  <li key={`${line.start}-${i}`}>
                    <button
                      type="button"
                      onClick={() => seek(line.start)}
                      aria-current={isActive ? "true" : undefined}
                      className={`grid w-full grid-cols-[3.5rem_minmax(0,1fr)] gap-2 rounded-md px-2 py-2.5 text-left transition-colors ${
                        isActive ? "bg-cobalt-soft" : "hover:bg-surface"
                      }`}
                    >
                      <span className={`pt-0.5 font-mono text-[11px] tabular-nums ${isActive ? "font-semibold text-cobalt" : "text-slate"}`}>
                        {clock(line.start)}
                      </span>
                      <span className="min-w-0">
                        {line.vi ? (
                          <>
                            <span className={`block text-sm leading-6 text-ink ${isActive ? "font-semibold" : ""}`}>{line.vi}</span>
                            {line.vi !== line.text && <span className="mt-0.5 block text-xs leading-5 text-slate">{line.text}</span>}
                          </>
                        ) : (
                          <>
                            <span className="block text-sm leading-6 text-slate">{line.text}</span>
                            {line.vi === null && !allFailed && <span className="mt-0.5 block text-xs text-caution">Chưa dịch được đoạn này</span>}
                          </>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <p className="border-t border-rule px-4 py-2 text-[11px] leading-5 text-slate">
              {session.translator === "browser"
                ? "Bản dịch máy chạy trên thiết bị; thuật ngữ cơ–xương–khớp lấy từ bảng thuật ngữ và tên cơ của Atlas. Câu gốc nằm dưới mỗi đoạn để đối chiếu."
                : "Bản dịch máy theo thuật ngữ cơ–xương–khớp và phục hồi chức năng; câu gốc nằm dưới mỗi đoạn để đối chiếu."}
            </p>
          </section>
        </div>
      ) : loading ? (
        <div role="status" className="loading-state">
          <LoadingIndicator>Đang lấy phụ đề từ YouTube…</LoadingIndicator>
        </div>
      ) : (
        <section aria-labelledby="library-heading" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 id="library-heading" className="text-base font-semibold text-ink">
                Thư viện video chọn lọc
              </h2>
              <p className="mt-1 max-w-[68ch] text-sm leading-6 text-slate">
                {LIBRARY.length} video tiếng Anh từ giảng viên giải phẫu, nhà nghiên cứu và nhà vật lý trị liệu. Bấm một video để xem kèm bản dịch; video đã dịch sẵn mở ngay.
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                className="button-secondary"
                disabled={ready.size === LIBRARY.length}
                onClick={() => void prepareAll()}
              >
                <Icon name={prep && !prep.error ? "spinner" : "check"} className={`size-4 ${prep && !prep.error ? "animate-spin" : ""}`} />
                {ready.size === LIBRARY.length
                  ? "Đã dịch sẵn cả thư viện"
                  : prep && !prep.error
                    ? `Dừng · ${prep.done}/${prep.total}`
                    : `Dịch sẵn tất cả (${ready.size}/${LIBRARY.length})`}
              </button>
              <p role="status" className="max-w-xs text-right text-xs leading-5 text-slate">
                {prep?.error ? (
                  <span className="text-caution">Dừng ở “{prep.title}”: {prep.error}</span>
                ) : prep ? (
                  `Đang dịch “${prep.title}” trên máy…`
                ) : null}
              </p>
            </div>
          </div>
          {stored ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate">
              <p role="status">
                {sync.error ? (
                  <span className="text-caution">Đồng bộ bị dừng: {sync.error}</span>
                ) : (
                  (sync.note ?? `Kho riêng của bạn có ${stored.length}/${LIBRARY.length} bản dịch, mở được trên mọi máy đã nhập mã.`)
                )}
              </p>
              <button
                type="button"
                className="button-secondary min-h-9 px-3 text-xs"
                disabled={sync.busy}
                onClick={() => {
                  localStorage.removeItem(CODE_KEY);
                  setStored(null);
                  setSync({});
                }}
              >
                Quên mã trên máy này
              </button>
            </div>
          ) : (
            <details className="text-sm text-slate">
              <summary className="w-fit cursor-pointer py-1 font-semibold text-ink">Có mã riêng? Mở bản dịch đã lưu</summary>
              <form
                className="mt-2 flex flex-wrap items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
                  if (code) void connect(code);
                }}
              >
                <label className="field-label w-full max-w-xs">
                  Mã Vietsub
                  <input name="code" type="password" autoComplete="current-password" required />
                </label>
                <button type="submit" className="button-secondary" disabled={sync.busy}>
                  {sync.busy ? "Đang kết nối…" : "Mở"}
                </button>
              </form>
              {sync.error && (
                <p role="alert" className="mt-2 text-crimson">
                  {sync.error}
                </p>
              )}
            </details>
          )}
          <nav aria-label="Nhóm video" className="flex flex-wrap gap-2">
            {VIDEO_LIBRARY.map((group) => (
              <a key={group.id} href={`#${group.id}`} className="rounded-full border border-rule px-3 py-1 text-xs text-slate transition-colors hover:bg-surface hover:text-ink">
                {group.group} · {group.videos.length}
              </a>
            ))}
          </nav>
          {VIDEO_LIBRARY.map((group) => (
            <div key={group.id} id={group.id} className="scroll-mt-4">
              <h3 className="text-sm font-semibold text-ink">{group.group}</h3>
              <ul className="mt-2 grid gap-x-8 border-t border-rule xl:grid-cols-2">
                {group.videos.map((video) => (
                  <li key={video.id} className="border-b border-rule">
                    <button
                      type="button"
                      onClick={() => void open(video.id)}
                      className="grid w-full grid-cols-[112px_minmax(0,1fr)] items-start gap-3 rounded-md px-1 py-3 text-left transition-colors hover:bg-surface sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-4"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own thumbnail; next/image would proxy it for no gain */}
                      <img
                        src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`}
                        alt=""
                        width={320}
                        height={180}
                        loading="lazy"
                        className="aspect-video w-full rounded-md bg-surface object-cover"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm leading-6 font-semibold text-pretty text-ink">{video.titleVi}</span>
                        <span className="block text-xs leading-5 text-slate">{video.title}</span>
                        <span className="mt-1.5 block text-sm leading-6 text-pretty text-ink max-sm:hidden">{video.summary}</span>
                        <span className="mt-1 block text-xs leading-5 text-slate max-sm:hidden">{video.source}</span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-slate">
                          <span className="font-semibold text-ink">{video.kind === "anatomy" ? "Giải phẫu" : "Đau và phục hồi"}</span>
                          <span aria-hidden="true">·</span>
                          <span>{video.channel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{video.minutes} phút</span>
                          <span aria-hidden="true">·</span>
                          <span>{video.captions === "manual" ? "phụ đề gốc" : "phụ đề tự động"}</span>
                          {ready.has(video.id) && (
                            <span className="inline-flex items-center gap-1 font-semibold text-cleared">
                              <Icon name="check" className="size-3.5" />
                              Đã dịch sẵn
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="text-xs leading-5 text-slate">
            Danh sách kiểm tra ngày 18/12/2026: video còn xem được, đúng kênh và có phụ đề tiếng Anh. Tóm tắt viết dựa trên tiêu đề và mô tả của từng video, chưa qua thẩm định chuyên môn.
          </p>
        </section>
      )}
    </div>
  );
}
