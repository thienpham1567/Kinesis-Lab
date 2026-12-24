"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Icon } from "@/components/WorkspaceUI";
import type { AtlasStructure } from "@/lib/clinical/atlas-3d";
import { atlasShortEnglishName, atlasVietnameseName } from "@/lib/clinical/atlas-names";
import { teachingNotes } from "@/lib/clinical/atlas-recall";
import { VIDEO_LIBRARY } from "@/lib/video-library";
import { ClaimText } from "./AnatomyEvidenceCard";
import type { AtlasRecall } from "./useAtlasRecall";

const button = "button-secondary !min-h-11 !px-3.5 !py-1.5 text-sm";
const lowerFirst = (text: string) => text[0].toLowerCase() + text.slice(1);

/**
 * One question, or how it went, on the model itself: on a phone the panel below is out of sight.
 * At the top, because muscles insert below where they start.
 */
export function RecallPrompt({ recall, structures }: { recall: AtlasRecall; structures: readonly AtlasStructure[] }) {
  const { question } = recall;
  const asked = question && `${question.item.id} ${question.kind} ${question.mode}`;
  useEffect(() => {
    // Asked from the list or the review line, the model can be off screen, most of all on a phone.
    const stage = asked && document.getElementById("atlas-3d-stage");
    if (!stage) return;
    const { top } = stage.getBoundingClientRect();
    if (top < 60 || top > window.innerHeight * 0.45) stage.scrollIntoView({ block: "center" });
  }, [asked]);
  if (!question) return null;
  const { item, kind, phase, correct, mode } = question;
  const { name } = item.record;
  const picked = structures.find((structure) => structure.id === question.pickedId);
  const action = item.record.claims.find((claim) => claim.id === "action");

  let text: string;
  if (phase === "ask") {
    text = kind === "insertion"
      ? `${name} bám tận ở xương nào? Chạm vào xương đó.`
      : kind === "action"
        ? `${name} làm động tác gì? Nhớ lại rồi xem đáp án.`
        : `Đâu là ${lowerFirst(name)}? Chạm vào cơ đó.`;
  } else if (phase === "answer") text = action?.text ?? "";
  else if (correct === null) text = `Đang xem ${lowerFirst(name)}.`;
  else if (correct) text = kind === "insertion" ? `Đúng: ${item.answer}.` : kind === "find" ? `Đúng: ${lowerFirst(name)}.` : "Đã ghi: nhớ đúng.";
  else if (kind === "action") text = "Đã ghi: chưa đúng, mai gặp lại.";
  else {
    const chose = picked ? `Bạn chạm ${lowerFirst(atlasVietnameseName(picked) ?? atlasShortEnglishName(picked))}. ` : "";
    text = chose + (kind === "insertion" ? `Cơ này bám ở ${item.answer}.` : `${name} đang được chọn trên mô hình.`);
  }

  return (
    <section
      aria-label="Câu hỏi về cơ"
      className="absolute left-3 right-16 top-3 z-20 flex max-w-md flex-wrap items-center justify-end gap-x-3 gap-y-2 rounded-xl border border-rule bg-sheet px-3 py-2 shadow-lg"
    >
      <p role="status" className={`flex min-w-0 grow items-start gap-2 text-sm font-semibold leading-5 text-ink ${phase === "result" ? "basis-32" : "basis-48"}`}>
        {phase === "result" && correct !== null && (
          <Icon name={correct ? "check" : "alert"} className={`mt-0.5 size-4 shrink-0 ${correct ? "text-cleared" : "text-caution"}`} />
        )}
        <span className="min-w-0">{text}</span>
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        {phase === "ask" && kind === "action" && (
          <button type="button" className={button} onClick={() => recall.press(recall.reveal)}>Xem đáp án</button>
        )}
        {phase === "ask" && (
          <button type="button" className={button} onClick={() => recall.press(recall.skip)}>Xem luôn</button>
        )}
        {phase === "answer" && (
          <>
            <button type="button" className={button} onClick={() => recall.press(() => recall.grade(false))}>Chưa đúng</button>
            <button type="button" className={button} onClick={() => recall.press(() => recall.grade(true))}>Nhớ đúng</button>
          </>
        )}
        {phase === "result" && mode === "review" && recall.hasNext && (
          <>
            <button type="button" className={button} onClick={() => recall.press(recall.stop)}>Dừng</button>
            <button type="button" className={button} onClick={() => recall.press(recall.next)}>Tiếp</button>
          </>
        )}
        {phase === "result" && !(mode === "review" && recall.hasNext) && (
          <button type="button" className={button} onClick={() => recall.press(recall.cancel)}>Đóng</button>
        )}
      </div>
    </section>
  );
}

export function RecallDueBar({ recall }: { recall: AtlasRecall }) {
  if (!recall.due.length) return null;
  return (
    <section aria-label="Ôn lại hôm nay" className="panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <p className="min-w-0 text-sm leading-6 text-ink">
        <span className="font-semibold">Ôn lại hôm nay:</span> {recall.due.map((item) => item.record.name).join(" · ")}
      </p>
      <div className="flex gap-2">
        <button type="button" className={button} onClick={recall.startReview}>Ôn ngay</button>
        <button type="button" className={button} onClick={recall.postpone}>Để sau</button>
      </div>
    </section>
  );
}

const dayLabel = (due: Date) => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return due.toDateString() === tomorrow.toDateString()
    ? "ngày mai"
    : `${String(due.getDate()).padStart(2, "0")}/${String(due.getMonth() + 1).padStart(2, "0")}`;
};

/** What was asked with its sources, then what a PT can do with it. The full card follows underneath. */
export function RecallResult({ recall }: { recall: AtlasRecall }) {
  const { question, nextDue } = recall;
  if (question?.phase !== "result") return null;
  const { item, kind } = question;
  const claim = item.record.claims.find((entry) => entry.id === (kind === "insertion" ? "insertion" : "action"));
  const notes = teachingNotes(item);
  const video = VIDEO_LIBRARY.flatMap((group) => group.videos).find((entry) => entry.id === item.videoId);
  return (
    <section aria-label="Sau câu hỏi" className="space-y-3 border-b border-rule pb-4 text-xs leading-6">
      {claim && (
        <dl>
          <dt className="font-semibold text-ink">{claim.label}</dt>
          <dd className="text-slate"><ClaimText record={item.record} claim={claim} /></dd>
        </dl>
      )}
      {notes && (
        <div>
          <h4 className="font-semibold text-ink">Khi dạy (nội dung của cả nhóm {notes.groupName})</h4>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-slate">
            {notes.cues.map((cue) => <li key={cue}>{cue}</li>)}
            {notes.fixes.map((fix) => <li key={fix.symptom}>{fix.symptom}: {lowerFirst(fix.ptCorrection)}</li>)}
          </ul>
        </div>
      )}
      {video && (
        <Link href={`/subtitles?v=${video.id}`} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-cobalt underline underline-offset-2">
          Video: {video.titleVi}
        </Link>
      )}
      {nextDue && <p className="text-slate">Gặp lại: {dayLabel(nextDue)}</p>}
      {recall.needsCode && (
        <p className="text-slate">
          Muốn khớp với máy khác?{" "}
          <Link href="/subtitles" className="text-cobalt underline underline-offset-2">Nhập mã ở trang Vietsub.</Link>
        </p>
      )}
    </section>
  );
}
