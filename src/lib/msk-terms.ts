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
  // The atlas names these muscles only by their parts, or videos say them differently.
  ["rotator cuffs", "nhóm cơ chóp xoay"],
  ["cuff muscles", "các cơ chóp xoay"],
  ["the cuff", "chóp xoay"],
  ["trapezius", "cơ thang"],
  ["rhomboids", "các cơ trám"],
  ["pectoralis major", "cơ ngực lớn"],
  ["pec major", "cơ ngực lớn"],
  ["pec minor", "cơ ngực bé"],
  ["deltoid", "cơ delta"],
  ["deltoids", "cơ delta"],
  ["biceps brachii", "cơ nhị đầu cánh tay"],
  ["biceps femoris", "cơ nhị đầu đùi"],
  ["biceps", "cơ nhị đầu"],
  ["triceps brachii", "cơ tam đầu cánh tay"],
  ["triceps", "cơ tam đầu"],
  ["pronator teres", "cơ sấp tròn"],
  ["flexor carpi ulnaris", "cơ gấp cổ tay trụ"],
  ["extensor carpi ulnaris", "cơ duỗi cổ tay trụ"],
  ["flexor digitorum superficialis", "cơ gấp các ngón nông"],
  ["flexor pollicis brevis", "cơ gấp ngắn ngón cái bàn tay"],
  ["flexor hallucis brevis", "cơ gấp ngắn ngón cái bàn chân"],
  ["abductor digiti minimi", "cơ dạng ngón út"],
  ["opponens digiti minimi", "cơ đối ngón út"],
  ["adductor pollicis", "cơ khép ngón cái bàn tay"],
  ["adductor hallucis", "cơ khép ngón cái bàn chân"],
  ["lumbricals", "các cơ giun"],
  ["interossei", "các cơ gian cốt"],
  ["palmar interossei", "các cơ gian cốt gan tay"],
  ["dorsal interossei", "các cơ gian cốt mu"],
  ["thenar eminence", "mô cái"],
  ["hypothenar eminence", "mô út"],
  ["erector spinae", "cơ dựng sống"],
  ["iliocostalis", "cơ chậu–sườn"],
  ["longissimus", "cơ dài lưng"],
  ["multifidus", "cơ nhiều chân"],
  ["semispinalis", "cơ bán gai"],
  ["splenius cervicis", "cơ gối cổ"],
  ["anterior scalene", "cơ bậc thang trước"],
  ["middle scalene", "cơ bậc thang giữa"],
  ["posterior scalene", "cơ bậc thang sau"],
  ["scalenes", "các cơ bậc thang"],
  ["scalene muscles", "các cơ bậc thang"],
  ["external oblique", "cơ chéo bụng ngoài"],
  ["internal oblique", "cơ chéo bụng trong"],
  ["psoas", "cơ thắt lưng"],
  ["iliopsoas", "cơ thắt lưng–chậu"],
  ["levator ani", "cơ nâng hậu môn"],
  ["puborectalis", "cơ mu–trực tràng"],
  ["gastrocnemius", "cơ bụng chân"],
  ["peroneus longus", "cơ mác dài"],
  ["peroneus brevis", "cơ mác ngắn"],
  ["abduct", "dạng"],
  ["abducts", "dạng"],
  ["abducting", "dạng"],
  ["adduct", "khép"],
  ["adducts", "khép"],
  ["adducting", "khép"],
  ["lateral flexion", "nghiêng bên"],
  ["lateral rotation", "xoay ngoài"],
  ["medial rotation", "xoay trong"],
  ["laterally rotates", "xoay ngoài"],
  ["medially rotates", "xoay trong"],
  ["internally rotates", "xoay trong"],
  ["externally rotates", "xoay ngoài"],
  ["laterally", "về phía ngoài"],
  ["medially", "về phía trong"],
  ["inserts onto", "bám tận vào"],
  ["inserts into", "bám tận vào"],
  ["inserts on", "bám tận vào"],
  ["insert onto", "bám tận vào"],
  ["insert into", "bám tận vào"],
  ["insertion", "điểm bám tận"],
  ["insertions", "điểm bám tận"],
  ["origin", "nguyên ủy"],
  ["origins", "nguyên ủy"],
  ["innervation", "thần kinh chi phối"],
  ["innervated by", "được chi phối bởi"],
  ["innervates", "chi phối"],
  ["compartment", "khoang"],
  ["compartments", "các khoang"],
  ["acromion", "mỏm cùng vai"],
  ["acromion process", "mỏm cùng vai"],
  ["coracoid process", "mỏm quạ"],
  ["coracoid", "mỏm quạ"],
  ["coronoid process", "mỏm vẹt"],
  ["spinous process", "mỏm gai"],
  ["spinous processes", "mỏm gai"],
  ["transverse process", "mỏm ngang"],
  ["transverse processes", "mỏm ngang"],
  ["styloid process", "mỏm trâm"],
  ["mastoid process", "mỏm chũm"],
  ["olecranon", "mỏm khuỷu"],
  ["olecranon process", "mỏm khuỷu"],
  ["glenoid", "ổ chảo"],
  ["glenoid cavity", "ổ chảo"],
  ["glenoid fossa", "ổ chảo"],
  ["labrum", "sụn viền"],
  ["medial epicondyle", "mỏm trên lồi cầu trong"],
  ["lateral epicondyle", "mỏm trên lồi cầu ngoài"],
  ["epicondyle", "mỏm trên lồi cầu"],
  ["capitulum", "chỏm con"],
  ["greater tubercle", "củ lớn"],
  ["lesser tubercle", "củ bé"],
  ["greater trochanter", "mấu chuyển lớn"],
  ["lesser trochanter", "mấu chuyển bé"],
  ["trochanter", "mấu chuyển"],
  ["ischial tuberosity", "ụ ngồi"],
  ["tibial tuberosity", "lồi củ chày"],
  ["iliac crest", "mào chậu"],
  ["linea aspera", "đường ráp"],
  ["acetabulum", "ổ cối"],
  ["femoral head", "chỏm xương đùi"],
  ["meniscus", "sụn chêm"],
  ["menisci", "sụn chêm"],
  ["cubital fossa", "hố khuỷu"],
  ["popliteal fossa", "hố khoeo"],
  ["interosseous membrane", "màng gian cốt"],
  ["clavicle", "xương đòn"],
  ["sternum", "xương ức"],
  ["sacrum", "xương cùng"],
  ["coccyx", "xương cụt"],
  ["ischium", "xương ngồi"],
  ["pubis", "xương mu"],
  ["hyoid", "xương móng"],
  ["ulna", "xương trụ"],
  ["radius", "xương quay"],
  ["hamate", "xương móc"],
  ["pisiform", "xương đậu"],
  ["scaphoid", "xương thuyền"],
  ["lunate", "xương nguyệt"],
  ["triquetrum", "xương tháp"],
  ["capitate", "xương cả"],
  ["metacarpal", "xương đốt bàn tay"],
  ["metacarpals", "các xương đốt bàn tay"],
  ["metatarsal", "xương đốt bàn chân"],
  ["metatarsals", "các xương đốt bàn chân"],
  ["metacarpophalangeal joint", "khớp bàn–ngón tay"],
  ["metacarpophalangeal joints", "các khớp bàn–ngón tay"],
  ["phalanx", "xương đốt ngón"],
  ["phalanges", "các xương đốt ngón"],
  ["talus", "xương sên"],
  ["calcaneus", "xương gót"],
  ["navicular", "xương ghe"],
  ["cuboid", "xương hộp"],
  ["aponeurosis", "cân"],
  ["fascia", "mạc"],
  ["thoracolumbar fascia", "mạc ngực thắt lưng"],
  ["plantar fascia", "cân gan chân"],
  ["plantar fasciitis", "viêm cân gan chân"],
  ["bursa", "túi hoạt dịch"],
  ["bursae", "túi hoạt dịch"],
  ["bursitis", "viêm túi hoạt dịch"],
  ["ulnar nerve", "thần kinh trụ"],
  ["radial nerve", "thần kinh quay"],
  ["median nerve", "thần kinh giữa"],
  ["musculocutaneous nerve", "thần kinh cơ bì"],
  ["axillary nerve", "thần kinh nách"],
  ["phrenic nerve", "thần kinh hoành"],
  ["sciatic nerve", "thần kinh ngồi"],
  ["femoral nerve", "thần kinh đùi"],
  ["obturator nerve", "thần kinh bịt"],
  ["tibial nerve", "thần kinh chày"],
  ["medial collateral ligament", "dây chằng bên trong"],
  ["lateral collateral ligament", "dây chằng bên ngoài"],
  ["posterior cruciate ligament", "dây chằng chéo sau"],
  ["patellar tendon", "gân bánh chè"],
  ["patellar ligament", "dây chằng bánh chè"],
  ["achilles tendon", "gân gót (Achilles)"],
  ["achilles", "gân gót (Achilles)"],
  ["osteoarthritis", "thoái hoá khớp"],
  ["frozen shoulder", "đông cứng khớp vai"],
  ["tennis elbow", "đau khuỷu ngoài (tennis elbow)"],
  ["lying prone", "nằm sấp"],
  ["supine", "nằm ngửa"],
  ["PCL", "dây chằng chéo sau (PCL)"],
  ["MCL", "dây chằng bên trong (MCL)"],
  ["LCL", "dây chằng bên ngoài (LCL)"],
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
  // Glossary terms are lowercase; one that opens a sentence takes the capital the English had.
  const opensUpper = /^[^\p{L}]*\p{Lu}/u.test(text);
  const restore = (translated: string) =>
    translated.replace(/ZQ(\d+)/gi, (m, n, at: number) => {
      const vi = found[Number(n)];
      if (!vi) return m;
      const upper = at === 0 ? opensUpper : /[.!?]\s+$/.test(translated.slice(0, at));
      return upper ? vi[0].toUpperCase() + vi.slice(1) : vi;
    });
  return { text: protectedText, restore };
}

/**
 * Auto captions break lines anywhere, so "rotator | cuff" loses its term on both sides.
 * Moves the rest of a split term back to the line where it starts.
 */
export function keepTermsWhole<T extends { text: string }>(cues: readonly T[]): T[] {
  const out = cues.map((cue) => ({ ...cue }));
  for (let i = 0; i + 1 < out.length; i++) {
    const cut = out[i].text.length;
    const joined = `${out[i].text} ${out[i + 1].text}`;
    const split = [...joined.matchAll(PATTERN)].find((m) => m.index < cut && m.index + m[0].length > cut);
    const end = split ? split.index + split[0].length : 0;
    const rest = joined.slice(end).trim();
    if (!split || !/\p{L}/u.test(rest)) continue;
    out[i].text = joined.slice(0, end);
    out[i + 1].text = rest;
  }
  return out;
}
