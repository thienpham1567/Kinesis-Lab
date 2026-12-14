import type { Client } from "../types.ts";
import { pubmedQuery } from "../tools/pubmed.ts";
import { PARQ_GROUPS, PARQ_ITEMS, safetyNotes, screeningLevel } from "./safety.ts";

const client: Client = {
  id: "1",
  name: "Test",
  age: 48,
  sex: "nam",
  goals: "giảm đau lưng",
  training_level: "trung cấp",
  medical_conditions: [{ name: "thoát vị đĩa đệm L4-L5" }],
  medications: [{ name: "bisoprolol 5mg" }],
  orthopedic_issues: [{ region: "thắt lưng", painTriggers: "flexion có tải" }],
  red_flags: { parq: { chest: false, red_night: false } },
  notes: null,
  created_at: "",
  updated_at: "",
};

const notes = safetyNotes(client);
if (!notes.includes("Beta-blocker")) throw new Error("missing beta-blocker note");
if (!notes.includes("Cột sống")) throw new Error("missing disc note");

const q = pubmedQuery("học viên thoát vị đĩa đệm có deadlift được không");
if (!q.includes("intervertebral disc herniation")) throw new Error("pubmed query miss");

console.log("ok");

const medicationNote = (name: string) => safetyNotes({ ...client, medical_conditions: [], medications: [{name}] });
if (/nguy cơ hạ đường/.test(medicationNote("metformin"))) throw new Error("metformin alone misclassified");
if (!medicationNote("insulin").includes("hạ đường")) throw new Error("missing insulin hypoglycemia risk");
if (!medicationNote("aspirin").includes("kháng tiểu cầu")) throw new Error("antiplatelet misclassified");
if (notes.includes("McGill Big 3")) throw new Error("keyword must not prescribe universal rehab");
if (medicationNote("nitroglycerin").includes("nếu không đỡ")) throw new Error("emergency escalation must not wait");
if (!medicationNote("amlodipine 5mg").includes("hạ huyết áp tư thế")) throw new Error("missing antihypertensive postural hypotension note");

const conditionNote = (name: string, notes?: string) => safetyNotes({ ...client, medications: [], medical_conditions: [{ name, notes }] });
if (conditionNote("Hạ huyết áp tư thế").includes("Tăng huyết áp")) throw new Error("hypotension must not get the hypertension note");
if (!conditionNote("Tăng huyết áp").includes("Tăng huyết áp:")) throw new Error("missing hypertension note");
const disc = conditionNote("thoát vị đĩa đệm L5", "sụt cân 5kg, sốt về chiều");
if (!disc.includes("Cột sống") || !disc.includes("Triệu chứng hệ thống")) throw new Error("all matching condition notes must show");
if (!disc.includes("sụt cân 5kg")) throw new Error("client condition notes must stay visible");
if (!/bất kỳ dấu hiệu/.test(disc) || !/cả hai chân/.test(disc)) throw new Error("cauda equina note must fire on any single sign");
if (!conditionNote("Mang thai 20 tuần").includes("Thai kỳ")) throw new Error("missing pregnancy note");
const parqNote = (parq: Record<string, boolean>) => safetyNotes({ ...client, medications: [], medical_conditions: [], red_flags: { parq } });
if (!parqNote({ breath: true }).includes("ngừng tập")) throw new Error("ACSM symptom must ask for clearance");
if (!parqNote({ heart: true, inactive: true }).includes("chưa tập đều")) throw new Error("known disease + inactive needs clearance note");
if (screeningLevel({ ...client, red_flags: { parq: { cardio_signs: true } } }).level !== "referral") throw new Error("cardio signs must refer");

import { CLINICAL_PT_SYSTEM } from "../ai/prompts/clinical-pt-system.ts";
if (!/BẤT KỲ một dấu hiệu/.test(CLINICAL_PT_SYSTEM)) throw new Error("cauda equina rule must fire on any single sign");
if (!/kể cả khi không khó thở/.test(CLINICAL_PT_SYSTEM) || !/115/.test(CLINICAL_PT_SYSTEM)) throw new Error("chest pain alone must be an emergency");
const grouped = PARQ_GROUPS.flatMap((g) => g.ids);
if (grouped.length !== PARQ_ITEMS.length || PARQ_ITEMS.some((q) => grouped.filter((id) => id === q.id).length !== 1))
  throw new Error("every screening item must sit in exactly one group");
if (!parqNote({ cardio_signs: true }).includes("Phù cổ chân")) throw new Error("sub-questions must reach the notes");
console.log("ok safety triage");
