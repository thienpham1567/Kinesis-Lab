"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { LoadingIndicator } from "@/components/LoadingIndicator";
import { Icon } from "@/components/WorkspaceUI";
import { withLoadDeadline } from "../load-deadline";
import type { AtlasMotionProps, MotionTrack } from "../types";
import {
  atRest,
  changeOf,
  cycle,
  cycleTime,
  decodeJoint,
  JOINTS,
  motionsOf,
  restT,
  type Joint,
  type JointId,
  type JointMotion,
  type MotionDirection,
  type MotionRole,
} from "./joint-motion";

export type MotionTarget = { joint: JointId; side: "left" | "right" };

const lowerFirst = (text: string) => text[0].toLowerCase() + text.slice(1);
const CHANGE = {
  // Same colours as CHANGE_COLORS in tissue-materials.ts; always next to the words.
  shorter: { label: "Ngắn lại", swatch: "bg-[#d9772e]" },
  longer: { label: "Dài ra", swatch: "bg-[#3f7fbf]" },
};
const ROLES: MotionRole[] = ["flexor", "extensor"];
const bendLabel = (motion: JointMotion, [back, forth]: [string, string], t: number) => {
  const rest = restT(motion);
  // The elbow and the knee start straight, or as good as.
  if (rest > 0.2 && atRest(motion, t)) return "Tư thế gốc";
  if (rest <= 0.2 && t <= 0.1) return back;
  const [way, far] = rest <= 0.2 ? [forth, t] : t < rest ? [back, (rest - t) / rest] : [forth, (t - rest) / (1 - rest)];
  return `${way} ${far < 0.35 ? "ít" : far <= 0.65 ? "một nửa" : far < 0.98 ? "nhiều" : "hết phần minh hoạ"}`;
};
const link = "text-cobalt underline underline-offset-2";
const button = "button-secondary !min-h-11";

async function download(path: string, signal: AbortSignal) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response;
}

type Props = {
  target: MotionTarget;
  selectedId: string | null;
  /** Opened from a muscle's card: what it does is asked before it is shown. */
  askFirst: boolean;
  /** The model on screen would not take the motion. */
  refused: boolean;
  onShow: (motion: AtlasMotionProps | null) => void;
};

/** Bends a joint of the Atlas model above it. */
export default function JointMotionPanel({
  joints,
  onTarget,
  onClose,
  ...props
}: Props & {
  /** Joints the region on screen holds. */
  joints: Joint[];
  onTarget: (target: MotionTarget) => void;
  onClose: () => void;
}) {
  const { joint, side } = props.target;
  const root = useRef<HTMLElement>(null);
  const focus = () => root.current?.focus({ preventScroll: true });
  useEffect(() => {
    focus();
    // Opened from the card below the model on a phone: bring the limb and its controls into view together.
    const stage = document.getElementById("atlas-3d-stage");
    const top = stage?.getBoundingClientRect().top ?? 0, bottom = root.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || bottom > window.innerHeight - 160) stage?.scrollIntoView({ block: "start" });
  }, []);
  const choice = `${button} !px-3 max-sm:!px-2.5 aria-pressed:!border-cobalt aria-pressed:!text-cobalt`;
  return (
    <section
      ref={root}
      tabIndex={-1}
      aria-label={`Chuyển động ở khớp ${lowerFirst(JOINTS.find(({ id }) => id === joint)!.label)}`}
      className="border-t border-rule text-sm text-ink outline-none"
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b max-sm:gap-x-2 border-rule px-4 py-2">
        <div role="group" aria-label="Khớp" className="flex gap-1">
          {joints.map(({ id, label }) => (
            <button key={id} type="button" className={choice} aria-pressed={id === joint} onClick={() => id !== joint && onTarget({ joint: id, side })}>
              {label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Bên" className="flex gap-1">
          {(["left", "right"] as const).map((id) => (
            <button key={id} type="button" className={choice} aria-pressed={id === side} onClick={() => id !== side && onTarget({ joint, side: id })}>
              {id === "left" ? "Trái" : "Phải"}
            </button>
          ))}
        </div>
        <button type="button" className={`${button} ml-auto !px-3 max-sm:!px-2.5`} onClick={onClose}>
          Đóng
        </button>
      </header>
      <JointMotionControls key={`${joint}-${side}`} {...props} onReplied={focus} />
    </section>
  );
}

function JointMotionControls({ target, selectedId, askFirst, refused, onShow, onReplied }: Props & { onReplied: () => void }) {
  const joint = JOINTS.find(({ id }) => id === target.joint)!;
  const { file, ends, flexing } = joint;
  const { side } = target;
  const muscle = motionsOf(selectedId ?? "").find((own) => own.joint === target.joint && own.side === side) ?? null;
  const [track] = useState<MotionTrack>(() => ({ t: 0 }));
  const [data, setData] = useState<JointMotion | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [t, setT] = useState(0);
  const [direction, setDirection] = useState<MotionDirection>("flex");
  const [playing, setPlaying] = useState<"once" | "loop" | null>(null);
  const [speed, setSpeed] = useState<1 | 0.5>(1);
  /** What was said about which muscle; asked once per opening, and kept nowhere. */
  const [answer, setAnswer] = useState<{ name: string; said: "shorter" | "longer" | null } | null>(null);
  const status = failed || refused ? "error" : data ? "ready" : "loading";
  const asking = askFirst && !answer && muscle !== null;
  const shown = asking ? null : direction;

  function move(next: number) {
    setT(next);
    track.t = next;
    track.moved?.();
  }

  const loaded = useEffectEvent((motion: JointMotion) => {
    track.t = restT(motion);
    setT(track.t);
    setData(motion);
  });
  useEffect(() => {
    let closed = false;
    const loading = new AbortController();
    withLoadDeadline(
      Promise.all([
        download(`${file}.json`, loading.signal).then((response) => response.json()),
        download(`${file}.bin`, loading.signal).then((response) => response.arrayBuffer()),
      ]).then(([info, bin]) => {
        if (!loading.signal.aborted) loaded(decodeJoint(info, bin));
      }),
      30000,
      () => loading.abort(),
    ).catch(() => {
      // Leaving aborts the download and lands here too; that is not a failure to report.
      if (!closed) setFailed(true);
    });
    return () => {
      closed = true;
      loading.abort();
    };
  }, [file, retry]);

  const show = useEffectEvent(onShow);
  useEffect(() => {
    show(data && { data, side, track, direction: shown });
  }, [data, side, track, shown]);
  useEffect(() => () => show(null), []);

  const step = useEffectEvent((next: number) => move(next));
  const startTime = useEffectEvent(() => cycleTime(track.t, direction, speed));
  useEffect(() => {
    if (!playing || !data) return;
    const period = cycleTime(1, "flex", speed) * 2, rest = restT(data);
    let seconds = startTime();
    let last: number | null = null;
    let frame = requestAnimationFrame(function tick(now) {
      // A hidden tab gets no frames; on return the limb goes on from where it was.
      seconds += last === null ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      const next = cycle(seconds, speed), back = seconds % period >= period / 2;
      if (playing === "once" && (seconds >= period || (back && next <= rest))) {
        step(rest);
        setDirection("flex"); // what the answer above the legend is about
        setPlaying(null);
        return;
      }
      step(next);
      setDirection(back ? "extend" : "flex");
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, data]);

  function reply(said: "shorter" | "longer" | null) {
    if (!muscle) return;
    setAnswer({ name: muscle.name, said });
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying("once");
    // The buttons just pressed are gone.
    onReplied();
  }

  const truth = muscle && changeOf(muscle.role, "flex");
  return (
      <div className="space-y-3 px-4 py-3">
        {status === "loading" && (
          <p role="status" className="text-slate">
            <LoadingIndicator>Đang tải chuyển động…</LoadingIndicator>
          </p>
        )}
        {status === "error" && (
          <div role="alert" className="flex flex-wrap items-center gap-3">
            <p>Không mở được chuyển động. Mô hình vẫn đứng yên như cũ.</p>
            <button
              type="button"
              className={button}
              onClick={() => {
                setFailed(false);
                setData(null);
                setRetry((count) => count + 1);
              }}
            >
              Thử lại
            </button>
          </div>
        )}
        {/* Always there, so that a screen reader notices when it fills. */}
        <div role="status" className="empty:hidden">
          {truth && answer?.said && answer.name === muscle.name && (
            <p className="flex items-start gap-2 font-semibold">
              <Icon
                name={answer.said === truth ? "check" : "alert"}
                className={`mt-0.5 size-4 shrink-0 ${answer.said === truth ? "text-cleared" : "text-caution"}`}
              />
              {answer.said === truth ? "Đúng" : "Chưa đúng"}: {lowerFirst(muscle.name)} {CHANGE[truth].label.toLowerCase()} khi {flexing}.
            </p>
          )}
        </div>
        {asking ? (
          <div role="group" aria-labelledby="joint-motion-question" className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p id="joint-motion-question" className="min-w-0 grow basis-60 font-semibold">
              Khi {flexing}{joint.hint && ` (${joint.hint})`}, cơ này ngắn lại hay dài ra?
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => reply("shorter")}>Ngắn lại</button>
              <button type="button" className={button} onClick={() => reply("longer")}>Dài ra</button>
              <button type="button" className={button} onClick={() => reply(null)}>Xem luôn</button>
            </div>
          </div>
        ) : (
          status === "ready" && (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <button type="button" className={`${button} min-w-20 !px-3`} onClick={() => setPlaying(playing ? null : "loop")}>
                  {playing ? "Dừng" : "Chạy"}
                </button>
                <div className="flex min-w-0 grow basis-28 items-center gap-2 max-sm:order-first max-sm:basis-full">
                  <span aria-hidden="true" className="text-xs text-slate">{ends[0]}</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    aria-label={`Độ gập ${lowerFirst(joint.label)}`}
                    aria-valuetext={bendLabel(data!, ends, t) + (muscle ? `, ${lowerFirst(muscle.name)} ${CHANGE[changeOf(muscle.role, direction)].label.toLowerCase()}` : "")}
                    className="!min-h-11 min-w-0 flex-1 !border-0 !bg-transparent !p-0 accent-cobalt"
                    value={Math.round(t * 100)}
                    onPointerDown={() => setPlaying(null)}
                    onChange={(event) => {
                      const next = Number(event.target.value) / 100;
                      setPlaying(null);
                      if (next !== t) setDirection(next > t ? "flex" : "extend");
                      move(next);
                    }}
                  />
                  <span aria-hidden="true" className="text-xs text-slate">{ends[1]}</span>
                </div>
                <button type="button" className={button} aria-pressed={speed === 0.5} aria-label="Chạy chậm một nửa" onClick={() => setSpeed(speed === 1 ? 0.5 : 1)}>
                  0,5×
                </button>
              </div>
              <p className="text-xs text-slate">Khi {direction === "flex" ? flexing : joint.extending}:</p>
              <ul className="!mt-1 space-y-1 text-xs leading-5">
                {ROLES.map((role) => {
                  const { label, swatch } = CHANGE[changeOf(role, direction)];
                  return (
                    <li key={role} className="flex items-start gap-2">
                      <span aria-hidden="true" className={`mt-1 size-3 shrink-0 rounded-sm ${swatch}`} />
                      <span>
                        <span className="inline-block min-w-14 font-semibold">{label}:</span>{" "}
                        {joint.muscles.filter((entry) => entry.role === role).map(({ name }) => lowerFirst(name)).join(", ")}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )
        )}
        <p className="text-xs leading-5 text-slate">
          <span className="font-semibold text-ink">{joint.level}</span>: {joint.levelText}
        </p>
        <details className="text-xs leading-5 text-slate">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold text-cobalt">Nguồn và giới hạn</summary>
          <div className="space-y-2 pb-2">
            <p>
              Nơi bám theo mô hình Z-Anatomy. Chuyển động và độ phình là mô phỏng để minh hoạ, không phải số đo. Các khớp khác đứng
              yên. Minh hoạ dừng trước khi hết tầm của khớp.
            </p>
            {target.joint === "elbow" && <ElbowSources answered={!asking} />}
            {target.joint === "wrist" && <WristSources />}
            {target.joint === "knee" && <KneeSources />}
            {target.joint === "ankle" && <AnkleSources />}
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
  );
}

function Source({ href, children }: { href: string; children: string }) {
  return (
    <a className={link} href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

function ElbowSources({ answered }: { answered: boolean }) {
  return (
    <>
      <p className="font-semibold text-ink">Những chỗ còn chưa giống thật</p>
      <ul className="list-disc space-y-1 pl-4">
        <li>
          Cơ cánh tay quay còn nằm gần khuỷu hơn thực tế, đầu dài cơ nhị đầu cũng vậy nhưng ít hơn. Trên mẫu chi thật, đường kéo của
          hai cơ này nằm xa trục khuỷu hơn (<Source href="https://pubmed.ncbi.nlm.nih.gov/10828324/">Murray 2000</Source>, đọc phần tóm
          tắt 24/12/2026).
        </li>
        <li>Gân cơ tam đầu và phần gân đầu trên của cơ cánh tay giãn nhiều hơn mức cho phép của mô phỏng.</li>
        <li>Khi gập sâu, gân cơ cánh tay còn uốn khá gắt trong khuỷu, và mép dưới của cơ này bị kéo mỏng ở chỗ bám sát khuỷu.</li>
      </ul>
      {answered && (
        <p>
          Ngắn lại không đồng nghĩa với đang gắng sức: khi hạ tạ chậm có kiểm soát, cơ nhị đầu dài ra mà vẫn làm việc (
          <Source href="https://openstax.org/books/anatomy-and-physiology-2e/pages/10-4-nervous-system-control-of-muscle-tension">OpenStax §10.4</Source>
          , đọc 30/12/2026).
        </p>
      )}
    </>
  );
}

function KneeSources() {
  return (
    <>
      <p>
        Xương chày vừa gập vừa xoay vào trong; phía trong gối gần như không trượt, phía ngoài lăn ra sau. Cách chuyển động này đo trên sáu gối không chịu lực (<Source href="https://pubmed.ncbi.nlm.nih.gov/11132285/">Iwaki 2000</Source>). Khi có
        lực cơ, độ xoay giảm hoặc đổi khác (<Source href="https://pubmed.ncbi.nlm.nih.gov/19890990/">Victor 2010</Source>).
      </p>
      <p>
        Xương bánh chè được đặt sao cho gân bánh chè gần như giữ nguyên chiều dài. Ở người sống, gân này không đổi chiều dài rõ rệt khi gối gập sâu dần (
        <Source href="https://pubmed.ncbi.nlm.nih.gov/17070815/">DeFrate 2007</Source>). Các nguồn trên đọc phần tóm tắt 30/12/2026.
      </p>
      <p>
        Cơ thon và cơ may gập gối (
        <Source href="https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs">OpenStax §11.6</Source>
        ); cơ khoeo và cơ gan chân cũng góp phần gập gối (
        <Source href="https://rad.uw.edu/muscle-atlas/popliteus">UW Muscle Atlas</Source>), đọc 30/12/2026.
      </p>
      <p className="font-semibold text-ink">Những chỗ còn chưa giống thật</p>
      <ul className="list-disc space-y-1 pl-4">
        <li>Thanh trượt dừng sớm hơn tầm gập thật của gối: gập sâu hơn, mô phỏng này không còn đúng quanh xương bánh chè.</li>
        <li>Cơ may không được tô màu: nó gập gối, nhưng mô hình gốc vẽ nó hơi lệch ra trước nên ở đây nó gần như không ngắn lại.</li>
        <li>Độ nghiêng của xương bánh chè là ước lượng: chưa tìm được số đo dùng được.</li>
        <li>Các cơ cạnh nhau không tì lên nhau nên có chỗ lún vào nhau.</li>
        <li>Dây chằng, bao khớp và dải chậu chày chỉ đi theo xương; sụn chêm đi theo xương chày.</li>
      </ul>
    </>
  );
}

function WristSources() {
  return (
    <>
      <p>
        Trục nằm ở đầu xương cả; ở người sống tâm xoay cũng nằm vùng này nhưng không cố định một chỗ (<Source href="https://pubmed.ncbi.nlm.nih.gov/10627326/">Salvia 2000</Source>). Khi
        gập, xương thuyền góp 73% và xương nguyệt góp 46% độ xoay của xương cả; khi duỗi là 99% và 68% (<Source href="https://pubmed.ncbi.nlm.nih.gov/11040301/">Wolfe 2000</Source>,
        đo trên hai cổ tay của mười người). Đọc phần tóm tắt 31/12/2026.
      </p>
      <p>
        Vai trò của cơ: <Source href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5793998/">Garland 2018</Source> cho các cơ cổ tay; UW Muscle Atlas cho{" "}
        <Source href="https://rad.uw.edu/muscle-atlas/palmaris-longus">cơ gan tay dài</Source>,{" "}
        <Source href="https://rad.uw.edu/muscle-atlas/flexor-digitorum-superficialis">cơ gấp các ngón nông</Source> và{" "}
        <Source href="https://rad.uw.edu/muscle-atlas/extensor-digitorum">cơ duỗi các ngón tay</Source>. Đọc 31/12/2026.
      </p>
      <p className="font-semibold text-ink">Những chỗ còn chưa giống thật</p>
      <ul className="list-disc space-y-1 pl-4">
        <li>
          Các ngón tay đứng yên. Ở người thật, cổ tay gập hay duỗi đều kéo lên các gân dài của ngón tay (
          <Source href="https://pubmed.ncbi.nlm.nih.gov/19945330/">Revol 2010</Source>, đọc phần tóm tắt).
        </li>
        <li>Xương tháp đi cùng xương nguyệt, xương đậu xoay cùng bàn tay: độ trượt giữa các xương này là ước lượng.</li>
        <li>Cơ duỗi cổ tay trụ nằm xa trục hơn số đo, còn cơ gấp cổ tay trụ nằm gần trục hơn (so với Garland 2018).</li>
        <li>Cơ dạng ngón cái dài không được tô màu: trên mô hình này gân của nó đi gần như ngang trục cổ tay.</li>
        <li>Các cơ cạnh nhau không tì lên nhau nên có chỗ lún vào nhau. Dây chằng và mạc giữ gân chỉ đi theo xương.</li>
      </ul>
    </>
  );
}

function AnkleSources() {
  return (
    <>
      <p>
        Cổ chân xoay quanh một trục cố định (<Source href="https://pmc.ncbi.nlm.nih.gov/articles/PMC2912255/">Sheehan 2010</Source>, đọc toàn văn) đi qua hai đỉnh mắt cá. Đo ở người sống,
        trục thật đổi dần trong tầm vận động nhưng luôn đi gần điểm giữa hai đỉnh này (<Source href="https://pubmed.ncbi.nlm.nih.gov/2915016/">Lundberg 1989</Source>, đọc phần tóm tắt).
        Đọc 31/12/2026.
      </p>
      <p>
        Vai trò của cơ:{" "}
        <Source href="https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs">OpenStax §11.6</Source> cho nhóm trước cẳng
        chân; <Source href="https://pubmed.ncbi.nlm.nih.gov/8839014/">Klein 1996</Source> (phần tóm tắt) cho cơ tam đầu cẳng chân, hai cơ mác và cơ gấp ngón cái dài; UW Muscle Atlas cho{" "}
        <Source href="https://rad.uw.edu/muscle-atlas/tibialis-posterior">cơ chày sau</Source>,{" "}
        <Source href="https://rad.uw.edu/muscle-atlas/flexor-digitorum-longus">cơ gấp các ngón chân dài</Source>,{" "}
        <Source href="https://rad.uw.edu/muscle-atlas/plantaris">cơ gan chân</Source> và <Source href="https://rad.uw.edu/muscle-atlas/peroneus-tertius">cơ mác ba</Source>. Đọc 31/12/2026.
      </p>
      <p className="font-semibold text-ink">Những chỗ còn chưa giống thật</p>
      <ul className="list-disc space-y-1 pl-4">
        <li>
          Bàn chân ở đây đi thành một khối. Ở người thật, các khớp vòm chân góp 10–41% chuyển động khi đi từ gập gan 30° về giữa (
          <Source href="https://pubmed.ncbi.nlm.nih.gov/2731829/">Lundberg 1989</Source>, đọc phần tóm tắt), và khớp dưới sên cũng góp phần.
        </li>
        <li>
          Gân gót nằm gần trục hơn thực tế: khoảng 38 mm, trong khi đo trên 11 người là khoảng 48 mm (
          <Source href="https://pubmed.ncbi.nlm.nih.gov/29410839/">Wolfram 2018</Source>, đọc phần tóm tắt).
        </li>
        <li>Các ngón chân đứng yên so với bàn chân, dù gân của chúng bị kéo khi cổ chân cử động.</li>
        <li>Các cơ cạnh nhau không tì lên nhau nên có chỗ lún vào nhau. Mạc giữ gân chỉ đi theo xương nên bị kéo giãn khi gập gan sâu.</li>
      </ul>
    </>
  );
}
