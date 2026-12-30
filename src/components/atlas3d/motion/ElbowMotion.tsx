"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { LoadingIndicator } from "@/components/LoadingIndicator";
import { useTheme } from "@/components/ThemeProvider";
import { Icon } from "@/components/WorkspaceUI";
import { withLoadDeadline } from "../load-deadline";
import {
  changeOf,
  cycle,
  cycleTime,
  decodeMotion,
  motionMuscle,
  structureFor,
  type MotionDirection,
  type MotionRole,
} from "./elbow-motion";
import type { MotionStage } from "./motion-stage";

const FILE = "/anatomy/3d/motion/elbow-left";
const lowerFirst = (text: string) => text[0].toLowerCase() + text.slice(1);
const CHANGE = {
  // Same colours as CHANGE_COLORS in motion-stage.ts; always next to the words.
  shorter: { label: "Ngắn lại", swatch: "bg-[#d9772e]" },
  longer: { label: "Dài ra", swatch: "bg-[#3f7fbf]" },
};
const GROUPS: { role: MotionRole; names: string }[] = [
  { role: "flexor", names: "cơ nhị đầu cánh tay, cơ cánh tay, cơ cánh tay quay" },
  { role: "extensor", names: "cơ tam đầu cánh tay, cơ khuỷu" },
];
const bendLabel = (t: number) =>
  t <= 0.02 ? "Duỗi" : t < 0.35 ? "Gập ít" : t <= 0.65 ? "Gập một nửa" : t < 0.98 ? "Gập nhiều" : "Gập hết phần minh hoạ";
const link = "text-cobalt underline underline-offset-2";

async function download(path: string, signal: AbortSignal) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response;
}

export default function ElbowMotion({
  structureId,
  onSelect,
  onClose,
}: {
  structureId: string;
  onSelect: (structureId: string) => void;
  onClose: () => void;
}) {
  const { resolved: presentation } = useTheme();
  const muscle = motionMuscle(structureId)!;
  const { name, role, side } = muscle;
  const root = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<MotionStage | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0);
  const [t, setT] = useState(0);
  const [direction, setDirection] = useState<MotionDirection>("flex");
  const [playing, setPlaying] = useState<"once" | "loop" | null>(null);
  const [speed, setSpeed] = useState<1 | 0.5>(1);
  /** What was said about which muscle; asked once per opening, and kept nowhere. */
  const [answer, setAnswer] = useState<{ name: string; said: "shorter" | "longer" | null } | null>(null);

  useEffect(() => {
    const panel = root.current;
    if (!panel) return;
    panel.focus({ preventScroll: true });
    // Opened from the panel below the model on a phone: bring the arm and its controls into view together.
    const { top, bottom } = panel.getBoundingClientRect();
    if (top < 60 || bottom > window.innerHeight - 60) panel.scrollIntoView({ block: "start" });
  }, []);

  const pick = useEffectEvent((partId: string) => {
    const id = answer && structureFor(partId, side);
    if (id && id !== structureId) onSelect(id);
  });
  const dress = useEffectEvent(() => {
    stage.current?.setPresentation(presentation);
    stage.current?.paint(muscle.partIds, answer ? direction : null);
    stage.current?.seek(t);
  });
  useEffect(() => {
    let instance: MotionStage | null = null;
    let over = false, closed = false;
    const loading = new AbortController();
    const stop = () => {
      over = true;
      loading.abort();
      instance?.dispose();
      if (stage.current === instance) stage.current = null;
      instance = null;
    };
    withLoadDeadline(
      Promise.all([
        import("./motion-stage"),
        download(`${FILE}.json`, loading.signal).then((response) => response.json()),
        download(`${FILE}.bin`, loading.signal).then((response) => response.arrayBuffer()),
      ]).then(([{ MotionStage }, info, bin]) => {
        if (over || !host.current) return;
        const motion = decodeMotion(info, bin);
        instance = new MotionStage(host.current, { side, onPick: (partId) => pick(partId) });
        instance.show(motion);
        stage.current = instance;
        dress();
        setStatus("ready");
      }),
      30000,
      stop,
    ).catch(() => {
      // Leaving aborts the download and lands here too; that is not a failure to report.
      if (!closed) {
        stop();
        setStatus("error");
      }
    });
    return () => {
      closed = true;
      stop();
    };
  }, [side, retry]);

  useEffect(() => stage.current?.setPresentation(presentation), [presentation]);
  useEffect(() => stage.current?.seek(t), [t]);
  const shown = answer ? direction : null;
  useEffect(() => stage.current?.paint(motionMuscle(structureId)!.partIds, shown), [structureId, shown]);

  const startTime = useEffectEvent(() => cycleTime(t, direction, speed));
  useEffect(() => {
    if (!playing || status !== "ready") return;
    const period = cycleTime(1, "flex", speed) * 2;
    let seconds = startTime();
    let last: number | null = null;
    let frame = requestAnimationFrame(function tick(now) {
      // A hidden tab gets no frames; on return the arm goes on from where it was.
      seconds += last === null ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playing === "once" && seconds >= period) {
        setT(0);
        setDirection("flex"); // what the answer above the legend is about
        setPlaying(null);
        return;
      }
      setT(cycle(seconds, speed));
      setDirection(seconds % period < period / 2 ? "flex" : "extend");
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, status]);

  function reply(said: "shorter" | "longer" | null) {
    setAnswer({ name, said });
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying("once");
    // The buttons just pressed are gone.
    root.current?.focus({ preventScroll: true });
  }

  const truth = changeOf(role, "flex");
  const change = CHANGE[changeOf(role, direction)].label.toLowerCase();
  const button = "button-secondary !min-h-11";
  return (
    <section ref={root} tabIndex={-1} aria-label="Chuyển động ở khớp khuỷu" className="scroll-mt-2 outline-none">
      <header className="flex items-center gap-3 border-b border-rule px-4 py-2.5">
        <button type="button" className={`${button} shrink-0`} onClick={onClose}>
          <Icon name="arrow-left" className="size-4" /> Về Atlas
        </button>
        <h3 className="min-w-0 text-sm font-semibold text-ink">
          {name} <span className="font-normal text-slate">· {side === "left" ? "bên trái" : "bên phải"}</span>
        </h3>
      </header>
      <div className="relative h-[clamp(13rem,40svh,36rem)] bg-surface lg:h-[clamp(26rem,calc(100dvh-19rem),42rem)]">
        <div ref={host} className="absolute inset-0 overflow-hidden" />
        {status === "ready" && (
          <button
            type="button"
            className="icon-button absolute right-3 top-3 !min-h-11 !min-w-11 border border-rule bg-sheet/95"
            aria-label="Khung lại cánh tay"
            title="Khung lại cánh tay"
            onClick={() => stage.current?.reframe()}
          >
            <Icon name="target" className="size-4" />
          </button>
        )}
        {status === "loading" && (
          <p role="status" className="absolute inset-0 flex items-center justify-center text-sm text-slate">
            <LoadingIndicator>Đang tải chuyển động…</LoadingIndicator>
          </p>
        )}
        {status === "error" && (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center text-sm text-ink">
            <p>Không tải được chuyển động.</p>
            <button
              type="button"
              className={button}
              onClick={() => {
                setStatus("loading");
                setRetry((count) => count + 1);
              }}
            >
              Thử lại
            </button>
          </div>
        )}
      </div>
      <div className="space-y-3 border-t border-rule px-4 py-3 text-sm text-ink">
        {/* Always there, so that a screen reader notices when it fills. */}
        <div role="status" className="empty:hidden">
          {answer?.said && answer.name === name && (
            <p className="flex items-start gap-2 font-semibold">
              <Icon
                name={answer.said === truth ? "check" : "alert"}
                className={`mt-0.5 size-4 shrink-0 ${answer.said === truth ? "text-cleared" : "text-caution"}`}
              />
              {answer.said === truth ? "Đúng" : "Chưa đúng"}: {lowerFirst(name)} {CHANGE[truth].label.toLowerCase()} khi gập khuỷu.
            </p>
          )}
        </div>
        {!answer ? (
          <div role="group" aria-labelledby="elbow-motion-question" className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p id="elbow-motion-question" className="min-w-0 grow basis-60 font-semibold">
              Khi gập khuỷu, cơ này ngắn lại hay dài ra?
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => reply("shorter")}>Ngắn lại</button>
              <button type="button" className={button} onClick={() => reply("longer")}>Dài ra</button>
              <button type="button" className={button} onClick={() => reply(null)}>Xem luôn</button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-xs text-slate">Khi {direction === "flex" ? "gập" : "duỗi"} khuỷu:</p>
            <ul className="!mt-1 space-y-1 text-xs leading-5">
              {GROUPS.map((group) => {
                const { label, swatch } = CHANGE[changeOf(group.role, direction)];
                return (
                  <li key={group.role} className="flex items-start gap-2">
                    <span aria-hidden="true" className={`mt-1 size-3 shrink-0 rounded-sm ${swatch}`} />
                    <span>
                      <span className="inline-block min-w-14 font-semibold">{label}:</span> {group.names}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <button
                type="button"
                className={`${button} min-w-20 !px-3`}
                disabled={status !== "ready"}
                onClick={() => setPlaying(playing ? null : "loop")}
              >
                {playing ? "Dừng" : "Chạy"}
              </button>
              <div className="flex min-w-0 grow basis-28 items-center gap-2">
                <span aria-hidden="true" className="text-xs text-slate">Duỗi</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  aria-label="Độ gập khuỷu"
                  aria-valuetext={`${bendLabel(t)}, ${lowerFirst(name)} ${change}`}
                  className="!min-h-11 min-w-0 flex-1 !border-0 !bg-transparent !p-0 accent-cobalt"
                  value={Math.round(t * 100)}
                  onPointerDown={() => setPlaying(null)}
                  onChange={(event) => {
                    const next = Number(event.target.value) / 100;
                    setPlaying(null);
                    if (next !== t) setDirection(next > t ? "flex" : "extend");
                    setT(next);
                  }}
                />
                <span aria-hidden="true" className="text-xs text-slate">Gập</span>
              </div>
              <button
                type="button"
                className={button}
                aria-pressed={speed === 0.5}
                aria-label="Chạy chậm một nửa"
                onClick={() => setSpeed(speed === 1 ? 0.5 : 1)}
              >
                0,5×
              </button>
            </div>
          </>
        )}
        <details className="text-xs leading-5 text-slate">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold text-cobalt">Minh hoạ · Nguồn và giới hạn</summary>
          <div className="space-y-2 pb-2">
            <p>
              Nơi bám theo mô hình Z-Anatomy. Chuyển động và độ phình là mô phỏng để minh hoạ, không phải số đo. Vai đứng yên nên
              không thể hiện thay đổi do khớp vai. Minh hoạ dừng trước khi khuỷu gập hết cỡ.
            </p>
            <p className="font-semibold text-ink">Những chỗ còn chưa giống thật</p>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                Cơ cánh tay quay còn nằm gần khuỷu hơn thực tế, đầu dài cơ nhị đầu cũng vậy nhưng ít hơn. Trên mẫu chi thật, đường
                kéo của hai cơ này nằm xa trục khuỷu hơn (
                <a className={link} href="https://pubmed.ncbi.nlm.nih.gov/10828324/" target="_blank" rel="noreferrer">Murray 2000</a>, đọc
                phần tóm tắt 24/12/2026).
              </li>
              <li>Gân cơ tam đầu và phần gân đầu trên của cơ cánh tay giãn nhiều hơn mức cho phép của mô phỏng.</li>
              <li>Quãng giữa của động tác, cơ cánh tay quay trượt hơi nhanh. Khi gập sâu, vài chỗ trong nếp khuỷu còn nhăn hoặc xê dịch hơi gắt.</li>
            </ul>
            {answer && (
              <p>
                Ngắn lại không đồng nghĩa với đang gắng sức: khi hạ tạ chậm có kiểm soát, cơ nhị đầu dài ra mà vẫn làm việc (
                <a
                  className={link}
                  href="https://openstax.org/books/anatomy-and-physiology-2e/pages/10-4-nervous-system-control-of-muscle-tension"
                  target="_blank"
                  rel="noreferrer"
                >
                  OpenStax §10.4
                </a>
                , đọc 30/12/2026).
              </p>
            )}
            <p>
              Mô hình gốc:{" "}
              <a className={link} href="https://github.com/Z-Anatomy/Models-of-human-anatomy" target="_blank" rel="noreferrer">
                Z-Anatomy / BodyParts3D
              </a>
              . Bản chuyển động là bản phái sinh, giấy phép CC BY-SA 4.0.
            </p>
          </div>
        </details>
      </div>
    </section>
  );
}
