import type { Client } from "../types.ts";

// ACSM pre-participation logic (Riebe 2015): signs/symptoms of cardiovascular,
// metabolic or renal disease, or known disease without regular exercise, mean
// medical clearance before training. `referral` marks those answers.
export interface ParqItem {
  id: string;
  label: string;
  /** Read aloud one by one; a Yes to any of them is a Yes to the item. */
  parts?: string[];
  referral?: true;
}

export const PARQ_ITEMS: ParqItem[] = [
  {
    id: "chest",
    label: "Đau, tức hoặc khó chịu ở ngực, cổ, hàm hoặc cánh tay khi gắng sức hoặc khi nghỉ?",
    referral: true,
  },
  {
    id: "breath",
    label: "Có khó thở trong bất kỳ lúc nào sau đây?",
    parts: ["Khi nghỉ", "Khi gắng sức nhẹ", "Khi nằm", "Thức giấc ban đêm vì khó thở"],
    referral: true,
  },
  {
    id: "dizzy",
    label: "Chóng mặt, mất thăng bằng hoặc ngất khi vận động?",
    referral: true,
  },
  {
    id: "cardio_signs",
    label: "Có dấu hiệu nào sau đây?",
    parts: [
      "Hồi hộp, tim đập nhanh hoặc không đều bất thường",
      "Phù cổ chân",
      "Đau bắp chân khi đi bộ, đỡ khi nghỉ",
      "Mệt hoặc khó thở bất thường khi làm việc quen thuộc",
      "Từng được báo có tiếng thổi ở tim",
    ],
    referral: true,
  },
  {
    id: "red_night",
    label: "Có dấu hiệu nào sau đây?",
    parts: ["Đau ban đêm không liên quan tư thế", "Sụt cân", "Sốt", "Tê bì tiến triển"],
    referral: true,
  },
  {
    id: "heart",
    label: "Bác sĩ từng nói có bệnh tim, tăng huyết áp không kiểm soát, hoặc rối loạn nhịp?",
  },
  {
    id: "metabolic_renal",
    label: "Bác sĩ từng chẩn đoán đái tháo đường (type 1 hoặc 2) hoặc bệnh thận?",
  },
  {
    id: "inactive",
    label: "Chưa tập thể dục đều đặn (có kế hoạch, ≥30 phút cường độ vừa, ≥3 ngày/tuần) trong ít nhất 3 tháng gần đây?",
  },
  {
    id: "meds",
    label: "Đang dùng thuốc cho huyết áp, tim, tiểu đường, hoặc đông máu?",
  },
  {
    id: "pregnancy",
    label: "Đang mang thai, có thể đang mang thai, hoặc mới sinh con?",
  },
  {
    id: "joint",
    label: "Đau khớp, xương hoặc cơ đang hạn chế vận động hằng ngày?",
  },
  {
    id: "other",
    label: "Có lý do khác khiến vận động có thể không an toàn?",
  },
];

export const PARQ_GROUPS: { title: string; ids: string[] }[] = [
  { title: "Triệu chứng hiện tại", ids: ["chest", "breath", "dizzy", "cardio_signs", "red_night"] },
  { title: "Bệnh đã chẩn đoán, thuốc và mức vận động", ids: ["heart", "metabolic_renal", "inactive", "meds"] },
  { title: "Tình trạng khác", ids: ["pregnancy", "joint", "other"] },
];

/** One line per item, sub-questions included, for notes and the assistant's context. */
export const parqText = (q: ParqItem) =>
  q.parts ? `${q.label.replace(/\?$/, "")}: ${q.parts.join(", ")}` : q.label;

const ACSM_REF = "[ACSM/Riebe 2015: https://doi.org/10.1249/MSS.0000000000000664]";
const SYMPTOM_NOTE = `Có dấu hiệu/triệu chứng gợi ý bệnh tim mạch, chuyển hóa hoặc thận: ngừng tập và cần bác sĩ cho phép trước khi tập tiếp. Không soạn giáo án mới trước khi có ý kiến y tế. ${ACSM_REF}`;
const KNOWN_DISEASE_NOTE = `Có bệnh tim mạch/chuyển hóa/thận đã biết và chưa tập đều: nên có ý kiến bác sĩ trước khi bắt đầu chương trình tập. ${ACSM_REF}`;
const PREGNANCY_NOTE = "Thai kỳ/mới sinh: trao đổi với bác sĩ sản khoa hoặc nữ hộ sinh về hoạt động phù hợp trước khi tăng vận động. Không bắt đầu môn cường độ cao mới (vd chạy) khi mang thai; tránh môn có nguy cơ ngã hoặc va chạm bụng; dừng khi khó chịu, quá nóng hoặc mệt bất thường. [PAR-Q+ 2025: https://southlake.ca/wp-content/uploads/2025/02/PARQPlus2025-Form-fillable.pdf; NHS: https://www.nhs.uk/pregnancy/keeping-well/exercise/]";

type Parq = Record<string, boolean | null | undefined>;
const knownDiseaseInactive = (parq: Parq) =>
  parq.inactive === true && (parq.heart === true || parq.metabolic_renal === true);

export type ScreeningLevel = "referral" | "caution" | "incomplete" | "standard";

/** Screening triage shared by the client UI and the server (AI plan gate). */
export function screeningLevel(client: Client): { level: ScreeningLevel; screeningComplete: boolean } {
  const parq: Parq = client.red_flags?.parq ?? {};
  const screeningComplete = PARQ_ITEMS.every((q) => typeof parq[q.id] === "boolean");
  const referral =
    PARQ_ITEMS.some((q) => q.referral && parq[q.id] === true) || knownDiseaseInactive(parq);
  const caution =
    (client.medical_conditions?.length ?? 0) > 0 ||
    (client.medications?.length ?? 0) > 0 ||
    (client.orthopedic_issues?.length ?? 0) > 0 ||
    PARQ_ITEMS.some((q) => parq[q.id] === true);
  const level = referral ? "referral" : caution ? "caution" : screeningComplete ? "standard" : "incomplete";
  return { level, screeningComplete };
}

// Text matches are reminders, not diagnosis, clearance or medication reconciliation.
const DRUG_NOTES: [RegExp, string][] = [
  [/beta.?block|bisoprolol|atenolol|metoprolol|propranolol|chẹn beta/i, "Beta-blocker: nhịp tim đáp ứng gắng sức có thể giảm. Dùng mức gắng sức cảm nhận/talk test hoặc mục tiêu nhịp tim do bác sĩ cá thể hóa; không tự đổi thuốc. [AHA: https://www.heart.org/en/health-topics/consumer-healthcare/medication-information/how-do-beta-blocker-drugs-affect-exercise]"],
  [/insulin|sulfonyl|glimepiride|gliclazide|glipizide|glyburide|glibenclamide|repaglinide|nateglinide/i, "Insulin/thuốc kích thích tiết insulin: có nguy cơ hạ đường huyết khi hoặc sau tập; cần kế hoạch theo dõi glucose và xử trí do nhóm điều trị hướng dẫn. Không tự chỉnh liều. [ADA: https://doi.org/10.2337/dc16-1728]"],
  [/metformin|empagliflozin|dapagliflozin|canagliflozin|sglt/i, "Metformin/SGLT2 dùng đơn độc không có cùng nguy cơ hạ glucose do tập như insulin; kiểm tra thuốc phối hợp và kế hoạch bệnh đái tháo đường của bác sĩ. Không tự đổi thuốc. [ADA: https://doi.org/10.2337/dc16-1728]"],
  [/warfarin|rivaroxaban|apixaban|dabigatran|edoxaban/i, "Thuốc chống đông: tăng nguy cơ chảy máu; thảo luận hoạt động có va chạm/nguy cơ chấn thương và chỉ định cá nhân với nhóm điều trị. [NHS: https://www.nhs.uk/medicines/anticoagulants/]"],
  [/aspirin|clopidogrel/i, "Thuốc kháng tiểu cầu: có thể tăng chảy máu; cần xác nhận chỉ định và kế hoạch hoạt động với nhóm điều trị. Đây là nhóm thuốc khác thuốc chống đông. [NHS: https://www.nhs.uk/medicines/clopidogrel/]"],
  [/statin|atorvastatin|rosuvastatin/i, "Statin: báo bác sĩ khi đau/yếu cơ bất thường không giải thích được; triệu chứng nặng cần đánh giá sớm. Không tự kết luận là DOMS hoặc tự ngừng thuốc. [NHS: https://www.nhs.uk/medicines/statins/]"],
  [/amlodipine|nifedipine|felodipine|losartan|valsartan|telmisartan|irbesartan|candesartan|perindopril|lisinopril|enalapril|ramipril|captopril|hydrochlorothiazide|indapamide|thuốc huyết áp|thuốc hạ áp/i, "Thuốc hạ huyết áp (CCB/ACEi/ARB/lợi tiểu): có thể liên quan choáng/hạ huyết áp tư thế khi đứng dậy nhanh hoặc đổi tư thế đột ngột; chuyển tư thế từ từ, hạ nhiệt (cool-down) từ tốn và đủ nước theo hướng dẫn y tế. Không tự đổi hoặc ngừng thuốc. [NHS: https://www.nhs.uk/conditions/low-blood-pressure-hypotension/]"],
  [/nitroglycerin|isosorbide/i, "Nitrate: xác nhận kế hoạch đau thắt ngực do bác sĩ cung cấp. Đau ngực mới, kéo dài, lan tay/hàm hoặc kèm khó thở, vã mồ hôi, choáng: dừng và gọi cấp cứu địa phương ngay. [NHS: https://www.nhs.uk/symptoms/chest-pain/]"],
];

// Every matching note is shown; systemic red flags come first.
const CONDITION_NOTES: [RegExp, string][] = [
  [/ung thư|cancer|sốt|night sweat|sụt cân/i, "Triệu chứng hệ thống mới hoặc không giải thích được cần đánh giá y tế trước khi quyết định tải tập. Tiền sử ung thư không tự động cấm mọi vận động; tuân thủ kế hoạch điều trị. [NICE NG59: https://www.nice.org.uk/guidance/ng59/chapter/Recommendations]"],
  [/thoát vị|disc|herniation|\bL[45]\b|\bS1\b/i, "Cột sống: tên bệnh trong hồ sơ không xác định bài tập bị cấm. Cá thể hóa theo triệu chứng, chức năng và kế hoạch chuyên môn. Đau mới kèm bất kỳ dấu hiệu nào: rối loạn tiểu tiện/đại tiện, tê vùng yên ngựa hoặc sinh dục, rối loạn chức năng tình dục, đau/tê/yếu cả hai chân: cấp cứu. [NICE NG59: https://www.nice.org.uk/guidance/ng59/chapter/Recommendations; NHS: https://www.nhs.uk/conditions/back-pain/]"],
  [/mang thai|có thai|thai kỳ|sau sinh|pregnan|postpartum/i, PREGNANCY_NOTE],
  [/tăng huyết áp|cao huyết áp|hypertension/i, "Tăng huyết áp: xác nhận mức kiểm soát, thuốc và giới hạn gắng sức được bác sĩ hướng dẫn; đau ngực/khó thở bất thường cần dừng và đánh giá. Không cấp phép tập từ tên bệnh. [CSEP: https://csep.ca/2021/01/20/pre-screening-for-physical-activity/]"],
  [/tiểu đường|đái tháo|diabetes/i, "Đái tháo đường: kế hoạch vận động phụ thuộc loại bệnh, thuốc và biến chứng; đặc biệt xác nhận theo dõi glucose nếu dùng insulin/thuốc kích thích tiết insulin. [ADA: https://doi.org/10.2337/dc16-1728]"],
  [/gối|acl|meniscus|patell/i, "Gối: ghi đau, sưng, chức năng, giai đoạn chấn thương/phẫu thuật và giới hạn của nhóm điều trị; không tự chọn phác đồ từ từ khóa. [CSEP: https://csep.ca/2021/01/20/pre-screening-for-physical-activity/]"],
  [/vai|rotator|impingement|cuff/i, "Vai: điều chỉnh hoạt động theo đáp ứng và đánh giá chuyên môn; tên bệnh không xác định một kiểu grip hay bài thay thế bắt buộc. [CSEP: https://csep.ca/2021/01/20/pre-screening-for-physical-activity/]"],
];

export const NO_SAFETY_WARNINGS =
  "Chưa có cảnh báo tự động. Vẫn sàng lọc triệu chứng cấp trước khi lên bài.";

export function safetyNotes(client: Client) {
  const lines: string[] = [];
  const parq = client.red_flags?.parq ?? {};
  const yes = PARQ_ITEMS.filter((q) => parq[q.id] === true).map(parqText);
  if (yes.length) lines.push(`Bảng kiểm trước tập (tự xây dựng, chưa thẩm định) trả lời CÓ: ${yes.join("; ")}`);
  if (PARQ_ITEMS.some((q) => q.referral && parq[q.id] === true)) lines.push(SYMPTOM_NOTE);
  else if (knownDiseaseInactive(parq)) lines.push(KNOWN_DISEASE_NOTE);
  if (parq.pregnancy === true) lines.push(PREGNANCY_NOTE);

  for (const c of client.medical_conditions ?? []) {
    lines.push(`Bệnh nền: ${c.name}${c.notes ? ` — ${c.notes}` : ""}`);
    for (const [re, note] of CONDITION_NOTES)
      if (re.test(c.name + " " + (c.notes ?? ""))) lines.push(`${c.name}: ${note}`);
  }
  for (const m of client.medications ?? []) {
    const hit = DRUG_NOTES.find(([re]) => re.test(m.name + " " + (m.notes ?? "")));
    if (hit) lines.push(`${m.name}: ${hit[1]}`);
    else lines.push(`Thuốc: ${m.name}${m.dose ? ` (${m.dose})` : ""}`);
  }
  for (const o of client.orthopedic_issues ?? []) {
    const known = [
      o.painTriggers && `đau khi ${o.painTriggers}`,
      o.safeRom && `biên độ an toàn ${o.safeRom}`,
    ].filter(Boolean);
    lines.push(
      `Cơ xương khớp – ${o.region}: ${known.length ? known.join("; ") : "chưa ghi động tác gây đau hoặc biên độ an toàn"}`,
    );
  }
  if (!lines.length) lines.push(NO_SAFETY_WARNINGS);
  return lines.join("\n");
}

export function formatClient(client: Client) {
  return [
    `Tên: ${client.name}`,
    `Tuổi/giới: ${client.age ?? "?"} / ${client.sex ?? "?"}`,
    `Trình độ: ${client.training_level ?? "?"}`,
    `Mục tiêu: ${client.goals ?? "?"}`,
    `Bệnh nền: ${jsonList(client.medical_conditions)}`,
    `Thuốc: ${jsonList(client.medications)}`,
    `Cơ xương khớp: ${jsonList(client.orthopedic_issues)}`,
    `Ghi chú: ${client.notes ?? "—"}`,
  ].join("\n");
}

function jsonList(items: unknown[]) {
  if (!items?.length) return "không";
  return JSON.stringify(items);
}
