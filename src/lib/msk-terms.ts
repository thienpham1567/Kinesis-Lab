import { ATLAS_MUSCULAR_NAMES_VI } from "@/lib/clinical/atlas-muscular-names.vi";

/**
 * English → Vietnamese terms for anatomy, movement and rehab speech. Used as the glossary in the
 * server prompt and as locked terms for the on-device translator. Ambiguous everyday words
 * (core, load, strain, depression) are left to context.
 */
export const MSK_TERMS: readonly (readonly [en: string, vi: string])[] = [
  ["rotator cuff", "nhóm cơ chóp xoay"],
  ["glutes", "cơ mông"],
  ["glute", "cơ mông"],
  ["quads", "cơ tứ đầu đùi"],
  ["quadriceps", "cơ tứ đầu đùi"],
  ["hamstrings", "nhóm cơ đùi sau"],
  ["hamstring", "cơ đùi sau"],
  ["lats", "cơ lưng rộng"],
  ["traps", "cơ thang"],
  ["delts", "cơ delta"],
  ["pecs", "cơ ngực lớn"],
  ["calves", "cơ bắp chân"],
  ["serratus posterior", "cơ răng sau"],
  ["flexion", "gập"],
  ["extension", "duỗi"],
  ["abduction", "dạng"],
  ["adduction", "khép"],
  ["internal rotation", "xoay trong"],
  ["external rotation", "xoay ngoài"],
  ["pronation", "sấp"],
  ["supination", "ngửa"],
  ["dorsiflexion", "gập mu"],
  ["plantar flexion", "gập lòng"],
  ["plantarflexion", "gập lòng"],
  ["protraction", "đưa ra trước"],
  ["protracting", "đưa ra trước"],
  ["retraction", "kéo ra sau"],
  ["retracting", "kéo ra sau"],
  ["concentric", "hướng tâm"],
  ["eccentric", "ly tâm"],
  ["isometric", "đẳng trường"],
  ["range of motion", "tầm vận động"],
  ["mobility", "độ linh động"],
  ["motor control", "kiểm soát vận động"],
  ["progressive overload", "tăng tải dần"],
  ["hip hinge", "gập hông (hip hinge)"],
  ["patellar tendinopathy", "bệnh lý gân bánh chè"],
  ["achilles tendinopathy", "bệnh lý gân gót"],
  ["tendinopathy", "bệnh lý gân"],
  ["impingement", "chèn ép"],
  ["sprain", "bong gân"],
  ["referred pain", "đau quy chiếu"],
  ["red flags", "dấu hiệu cờ đỏ"],
  ["red flag", "dấu hiệu cờ đỏ"],
  ["anterior cruciate ligament", "dây chằng chéo trước"],
  ["ACL", "dây chằng chéo trước (ACL)"],
  ["ROM", "tầm vận động (ROM)"],
  ["scapula", "xương bả vai"],
  ["scapulae", "xương bả vai"],
  ["patella", "xương bánh chè"],
  ["femur", "xương đùi"],
  ["tibia", "xương chày"],
  ["fibula", "xương mác"],
  ["humerus", "xương cánh tay"],
  ["pelvic floor", "sàn chậu"],
  ["lumbar spine", "cột sống thắt lưng"],
  ["thoracic spine", "cột sống ngực"],
  ["cervical spine", "cột sống cổ"],
  ["vertebrae", "đốt sống"],
  ["intervertebral disc", "đĩa đệm"],
  ["disc herniation", "thoát vị đĩa đệm"],
  ["intra-abdominal pressure", "áp lực ổ bụng"],
  ["viscera", "tạng"],
];

// Atlas names are source-compared; the spoken form drops "muscle" and the "· part" suffix stays.
const ALL: readonly (readonly [string, string])[] = [
  ...MSK_TERMS,
  ...Object.entries(ATLAS_MUSCULAR_NAMES_VI).map(([en, vi]) => [en.replace(/ muscle$/i, ""), vi.charAt(0).toLowerCase() + vi.slice(1)] as const),
];
const VI = new Map(ALL.map(([en, vi]) => [en.toLowerCase(), vi]));
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Longest first, so "external rotation" wins over "rotation" and "serratus anterior" over a shorter name.
const PATTERN = new RegExp(
  `\\b(${[...VI.keys()].sort((a, b) => b.length - a.length).map(escape).join("|")})\\b`,
  "gi",
);
const ACRONYMS = new Set(MSK_TERMS.filter(([en]) => en === en.toUpperCase()).map(([en]) => en));

/** The atlas/glossary terms a text mentions, for the server prompt. */
export function termsIn(text: string): Record<string, string> {
  return Object.fromEntries([...text.matchAll(PATTERN)].filter(([m]) => !ACRONYMS.has(m.toUpperCase()) || m === m.toUpperCase()).map(([m]) => [m.toLowerCase(), VI.get(m.toLowerCase())!]));
}

/**
 * Swaps known terms for ZQ0, ZQ1… placeholders, which Chrome's translator carries through unchanged,
 * and restores them as the Vietnamese terms afterwards.
 */
export function protectTerms(text: string) {
  const found: string[] = [];
  const protectedText = text.replace(PATTERN, (match) => {
    // "rom" or "acl" inside ordinary speech is not the acronym.
    if (ACRONYMS.has(match.toUpperCase()) && match !== match.toUpperCase()) return match;
    const vi = VI.get(match.toLowerCase())!;
    const index = found.indexOf(vi);
    return `ZQ${index >= 0 ? index : found.push(vi) - 1}`;
  });
  return { text: protectedText, restore: (translated: string) => translated.replace(/ZQ(\d+)/gi, (m, n) => found[Number(n)] ?? m) };
}
