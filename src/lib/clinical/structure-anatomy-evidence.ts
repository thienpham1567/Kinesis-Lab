/** Exact-ID educational anatomy. Source comparison does not validate source meshes. */
import { getAnatomyEvidence, GLUTEUS_MEDIUS_IDS } from "./anatomy-evidence.mjs";

export type StructureAnatomySource = {
  id: string;
  title: string;
  url: string;
  checkedAt: string;
  access: string;
  doi?: string;
};

export type StructureAnatomyClaim = {
  id: string;
  label: string;
  text: string;
  sourceIds: readonly string[];
};

export type StructureAnatomyEvidence = {
  id: string;
  structureIds: readonly string[];
  name: string;
  latin: string;
  claims: readonly StructureAnatomyClaim[];
  sources: readonly StructureAnatomySource[];
  literatureCheckedAt: string;
  reviewedBy: null;
  limitations: readonly string[];
  fiberMapping: { status: "unavailable"; reason: string };
  architectureNote?: string;
  architectureSources?: readonly string[];
};

const COMMON_LIMITATIONS = [
  "Nguồn hỗ trợ giải phẫu đại thể phục vụ học tập; không xác nhận tọa độ, hình dạng hay nhãn của từng mesh.",
  "Vùng bám nêu ở mức đại thể, không phải bản đồ điểm bám, hướng bó sợi hay số đo mô của cá nhân.",
  "Nội dung không xác định nguyên nhân đau, chẩn đoán tổn thương hoặc kế hoạch điều trị cá nhân.",
];
const FIBER_MAPPING = {
  status: "unavailable" as const,
  reason: "Chưa có bản đồ hướng sợi được kiểm chứng và ánh xạ lên mesh này.",
};

// Actual access scopes from docs/research/2026-10-28-atlas-individual-muscles.md.
const RECALL_CHECKED_AT = "2026-12-23";
// Loyola's one-muscle pages, by file name. Read in full; docs/research/2026-12-23-atlas-recall-muscles.md.
const LOYOLA_PAGES: Readonly<Record<string, string>> = {
  pcmj: "Pectoralis major",
  delt: "Deltoid",
  lat: "Latissimus dorsi",
  tmj: "Teres major",
  trap: "Trapezius",
  rhmn: "Rhomboid minor",
  rhmj: "Rhomboid major",
  ili: "Erector spinae · iliocostalis",
  long: "Erector spinae · longissimus",
  spin: "Erector spinae · spinalis",
  bb: "Biceps brachii",
  brac: "Brachialis",
  brds: "Brachioradialis",
  tric: "Triceps",
  reca: "Rectus abdominis",
  glmx: "Gluteus maximus",
  glmn: "Gluteus minimus",
  recf: "Rectus femoris",
  vasl: "Vastus lateralis",
  vasm: "Vastus medialis",
  vasi: "Vastus intermedius",
  adlg: "Adductor longus",
  adbr: "Adductor brevis",
  admg: "Adductor magnus",
  grac: "Gracilis",
  semt: "Semitendinosus",
  semm: "Semimembranosus",
  bfem: "Biceps femoris",
  gast: "Gastrocnemius",
  sole: "Soleus",
  tiba: "Tibialis anterior",
};

const SOURCES: Readonly<Record<string, StructureAnatomySource>> = {
  openstaxAbdomen: {
    id: "openstaxAbdomen",
    title: "OpenStax Anatomy and Physiology 2e §11.4",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-4-axial-muscles-of-the-abdominal-wall-and-thorax",
    checkedAt: "2026-10-28",
    access: "Public HTML: “Muscles of the Abdomen,” Figure 11.16 caption and adjacent prose, plus Table 11.6 for comparison. Use layer relationships; exclude disputed abbreviated attachment entries.",
  },
  openstaxShoulder: {
    id: "openstaxShoulder",
    title: "OpenStax Anatomy and Physiology 2e §11.5",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
    checkedAt: "2026-10-28",
    access: "Public HTML: “Muscles That Move the Humerus,” running text, Figure 11.23 caption, Figure 11.24 alternative text for comparison. Exclude inconsistent alternative-text claims.",
  },
  loyolaExternal: {
    id: "loyolaExternal",
    title: "Loyola LUMEN · External abdominal oblique",
    url: "https://www.meddean.luc.edu/lumen/meded/grossanatomy/dissector/mml/exab.htm",
    checkedAt: "2026-10-28",
    access: "Full public short entry: origin, insertion, action and nerve.",
  },
  loyolaInternal: {
    id: "loyolaInternal",
    title: "Loyola LUMEN · Internal abdominal oblique",
    url: "https://www.meddean.luc.edu/lumen/meded/grossanatomy/dissector/mml/inab.htm",
    checkedAt: "2026-10-28",
    access: "Full public short entry: origin, insertion, action and nerve.",
  },
  loyolaTransversus: {
    id: "loyolaTransversus",
    title: "Loyola LUMEN · Transversus abdominis",
    url: "https://www.meddean.luc.edu/lumen/meded/grossanatomy/dissector/mml/trab.htm",
    checkedAt: "2026-10-28",
    access: "Full public short entry: origin, insertion, action and nerve.",
  },
  loyolaAbdomenTable: {
    id: "loyolaAbdomenTable",
    title: "Loyola · Abdomen Muscle Table",
    url: "https://www.stritch.luc.edu/lumen/meded/grossanatomy/homepage/muscletables/abdomenmuscletable.pdf",
    checkedAt: "2026-10-28",
    access: "Full public one-page PDF, Robert Frysztak, PhD; printed date 2015-07-16. External-oblique, internal-oblique and transversus rows read.",
  },
  loyolaSupraspinatus: {
    id: "loyolaSupraspinatus",
    title: "Loyola LUMEN · Supraspinatus",
    url: "https://www.lumen.luc.edu/lumen/meded/grossanatomy/dissector/muscles/sups.htm",
    checkedAt: "2026-10-28",
    access: "Full public short entry: origin, insertion, action and nerve.",
  },
  loyolaInfraspinatus: {
    id: "loyolaInfraspinatus",
    title: "Loyola LUMEN · Infraspinatus",
    url: "https://www.lumen.luc.edu/lumen/meded/grossanatomy/dissector/muscles/infs.htm",
    checkedAt: "2026-10-28",
    access: "Full public short entry: origin, insertion, action and nerve.",
  },
  loyolaSubscapularis: {
    id: "loyolaSubscapularis",
    title: "Loyola LUMEN · Subscapularis",
    url: "https://www.meddean.luc.edu/lumen/meded/grossanatomy/dissector/mml/subs.htm",
    checkedAt: "2026-10-28",
    access: "Full public short entry: origin, insertion, action and nerve.",
  },
  loyolaTeresMinor: {
    id: "loyolaTeresMinor",
    title: "Loyola LUMEN · Teres minor",
    url: "https://www.lumen.luc.edu/lumen/meded/grossanatomy/dissector/muscles/tmn.htm",
    checkedAt: "2026-10-28",
    access: "Full public short entry: origin, insertion, action and nerve.",
  },
  ttuhscMuscles: {
    id: "ttuhscMuscles",
    title: "TTUHSC · Medical Gross Anatomy muscle tables",
    url: "https://anatomy.ttuhscep.edu/anatomytables/muscles_alpha.html",
    checkedAt: "2026-10-28",
    access: "Public HTML: all seven relevant muscle rows and associated notes. University teaching table, not a peer-reviewed clinical study or source-to-mesh validation.",
  },
  ttuhscRecall: {
    id: "ttuhscRecall",
    title: "TTUHSC · Medical Gross Anatomy muscle tables",
    url: "https://anatomy.ttuhscep.edu/anatomytables/muscles_alpha.html",
    checkedAt: RECALL_CHECKED_AT,
    access: "Public HTML: origin, insertion, action, innervation and notes in this muscle's rows. University teaching table, not a peer-reviewed clinical study or source-to-mesh validation.",
  },
  openstaxBack: {
    id: "openstaxBack",
    title: "OpenStax Anatomy and Physiology 2e §11.3",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-3-axial-muscles-of-the-head-neck-and-back",
    checkedAt: RECALL_CHECKED_AT,
    access: "Public HTML: running text on the erector spinae and its three columns. Tables and figures not used.",
  },
  openstaxAbdominalWall: {
    id: "openstaxAbdominalWall",
    title: "OpenStax Anatomy and Physiology 2e §11.4",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-4-axial-muscles-of-the-abdominal-wall-and-thorax",
    checkedAt: RECALL_CHECKED_AT,
    access: "Public HTML: running text on the rectus sheath, linea alba and rectus abdominis, and the Figure 11.16 caption. Position only.",
  },
  openstaxUpperLimb: {
    id: "openstaxUpperLimb",
    title: "OpenStax Anatomy and Physiology 2e §11.5",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs",
    checkedAt: RECALL_CHECKED_AT,
    access: "Public HTML: running text on the pectoral girdle, humerus and forearm muscles. Position only; tables and figures not used.",
  },
  openstaxLowerLimb: {
    id: "openstaxLowerLimb",
    title: "OpenStax Anatomy and Physiology 2e §11.6",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
    checkedAt: RECALL_CHECKED_AT,
    access: "Public HTML: running text on the gluteal group and the thigh and leg compartments. Position only; tables and figures not used.",
  },
  ...Object.fromEntries(Object.entries(LOYOLA_PAGES).map(([page, title]) => [`loyola:${page}`, {
    id: `loyola:${page}`,
    title: `Loyola LUMEN · ${title}`,
    url: `https://www.meddean.luc.edu/lumen/meded/grossanatomy/dissector/mml/${page}.htm`,
    checkedAt: RECALL_CHECKED_AT,
    access: "Full public short entry: origin, insertion, action and nerve.",
  }])),
};

function createRecord(input: {
  id: string;
  structureIds: readonly string[];
  name: string;
  latin: string;
  claims: readonly StructureAnatomyClaim[];
  sourceDifferences: readonly string[];
  comparisonSourceIds?: readonly string[];
  checkedAt?: string;
}): StructureAnatomyEvidence {
  const { sourceDifferences, comparisonSourceIds = [], checkedAt = "2026-10-28", ...record } = input;
  const sourceIds = [...new Set([...record.claims.flatMap((claim) => claim.sourceIds), ...comparisonSourceIds])];
  return {
    ...record,
    sources: sourceIds.map((id) => SOURCES[id]),
    literatureCheckedAt: checkedAt,
    reviewedBy: null,
    limitations: [...COMMON_LIMITATIONS, ...sourceDifferences],
    fiberMapping: FIBER_MAPPING,
  };
}

type SourcedText = readonly [text: string, ...sourceIds: string[]];
const CLAIM_LABELS = [
  ["position", "Vị trí và lớp"], ["origin", "Nguyên ủy"], ["insertion", "Bám tận"],
  ["innervation", "Thần kinh"], ["action", "Chức năng chính"],
] as const;

/** A family for the Atlas questions: the claims in CLAIM_LABELS order, compared across the sources each one names. */
const muscle = (
  id: string,
  name: string,
  latin: string,
  structureIds: readonly string[],
  claims: readonly [SourcedText, SourcedText, SourcedText, SourcedText, SourcedText],
  sourceDifferences: readonly string[],
) => createRecord({
  id, name, latin, structureIds, sourceDifferences,
  checkedAt: RECALL_CHECKED_AT,
  claims: claims.map(([text, ...sourceIds], index) => ({ id: CLAIM_LABELS[index][0], label: CLAIM_LABELS[index][1], text, sourceIds })),
});

/** Exact bilateral families only; this does not upgrade catalog geometry evidence. */
export const STRUCTURE_ANATOMY_EVIDENCE: readonly StructureAnatomyEvidence[] = [
  createRecord({
    id: "internal-oblique",
    structureIds: ["za-6ac590756567", "za-11e8ab43abc3"],
    name: "Cơ chéo bụng trong",
    latin: "Musculus obliquus internus abdominis",
    claims: [
      {
        id: "position",
        label: "Vị trí và lớp",
        text: "Lớp giữa của ba cơ dẹt thành bụng trước bên, nằm sâu hơn cơ chéo bụng ngoài và nông hơn cơ ngang bụng.",
        sourceIds: ["openstaxAbdomen"],
      },
      {
        id: "origin",
        label: "Nguyên ủy",
        text: "Mạc ngực–thắt lưng, phần trước mào chậu và phần ngoài dây chằng bẹn.",
        sourceIds: ["loyolaInternal", "loyolaAbdomenTable"],
      },
      {
        id: "insertion",
        label: "Bám tận",
        text: "Bờ dưới các xương sườn 10–12 và đường trắng; phần dưới góp vào gân kết hợp bám xương mu.",
        sourceIds: ["loyolaAbdomenTable"],
      },
      {
        id: "innervation",
        label: "Thần kinh",
        text: "Các nhánh trước thần kinh ngực dưới và thần kinh thắt lưng thứ nhất, tương ứng T7–L1.",
        sourceIds: ["loyolaAbdomenTable"],
      },
      {
        id: "action",
        label: "Chức năng chính",
        text: "Ép và nâng đỡ tạng bụng; góp phần gấp và xoay thân.",
        sourceIds: ["loyolaAbdomenTable"],
      },
    ],
    comparisonSourceIds: ["ttuhscMuscles"],
    sourceDifferences: [
      "Nguồn khác nhau về phần dây chằng bẹn bám nguyên ủy; mô tả giữ vị trí chung, không gán một tỷ lệ duy nhất. Bám sườn 10–12 theo bảng PDF Loyola; TTUHSC mô tả ba hoặc bốn xương sườn dưới.",
      "Nguồn đã đọc chưa phân biệt rõ chiều xoay cùng bên và đối bên; không gán chiều xoay một bên.",
      "OpenStax §11.4 chỉ hỗ trợ vị trí lớp; không dùng các hàng bám cơ rút gọn trong Bảng 11.6 vì khác các nguồn đại học.",
    ],
  }),
  createRecord({
    id: "external-oblique",
    structureIds: ["za-a37e0a05a2d2", "za-a0399c244657"],
    name: "Cơ chéo bụng ngoài",
    latin: "Musculus obliquus externus abdominis",
    claims: [
      {
        id: "position",
        label: "Vị trí và lớp",
        text: "Lớp nông nhất trong ba cơ dẹt của thành bụng trước bên.",
        sourceIds: ["openstaxAbdomen"],
      },
      {
        id: "origin",
        label: "Nguyên ủy",
        text: "Mặt ngoài các xương sườn 5–12.",
        sourceIds: ["loyolaAbdomenTable"],
      },
      {
        id: "insertion",
        label: "Bám tận",
        text: "Đường trắng, củ mu và nửa trước mào chậu; cân cơ góp phần tạo dây chằng bẹn.",
        sourceIds: ["loyolaAbdomenTable", "ttuhscMuscles"],
      },
      {
        id: "innervation",
        label: "Thần kinh",
        text: "Các nhánh trước thần kinh ngực T7–T12.",
        sourceIds: ["loyolaExternal"],
      },
      {
        id: "action",
        label: "Chức năng chính",
        text: "Nâng đỡ thành bụng, góp phần tăng áp lực trong ổ bụng và hỗ trợ thở ra gắng sức.",
        sourceIds: ["loyolaExternal"],
      },
    ],
    sourceDifferences: [
      "TTUHSC nêu thêm thần kinh chậu–hạ vị và chậu–bẹn; mô tả T7–T12 theo mục riêng và bảng PDF Loyola, không khẳng định đã giải quyết khác biệt này.",
      "Nguồn đã đọc chưa phân biệt rõ chiều xoay cùng bên và đối bên; không gán chiều xoay một bên.",
      "OpenStax §11.4 chỉ hỗ trợ vị trí lớp; không dùng các hàng bám cơ rút gọn trong Bảng 11.6 vì khác các nguồn đại học.",
    ],
  }),
  createRecord({
    id: "transversus-abdominis",
    structureIds: ["za-0f462c8829a0", "za-67d5878d84fa"],
    name: "Cơ ngang bụng",
    latin: "Musculus transversus abdominis",
    claims: [
      {
        id: "position",
        label: "Vị trí và lớp",
        text: "Lớp sâu nhất trong ba cơ dẹt của thành bụng trước bên.",
        sourceIds: ["openstaxAbdomen"],
      },
      {
        id: "origin",
        label: "Nguyên ủy",
        text: "Mặt trong các sụn sườn 7–12, mạc ngực–thắt lưng, mào chậu và phần ngoài dây chằng bẹn.",
        sourceIds: ["loyolaAbdomenTable"],
      },
      {
        id: "insertion",
        label: "Bám tận",
        text: "Qua cân cơ vào bao cơ thẳng bụng; gân kết hợp bám mào mu và lược xương mu.",
        sourceIds: ["loyolaTransversus"],
      },
      {
        id: "innervation",
        label: "Thần kinh",
        text: "Các nhánh trước T7–T12 và thành phần L1.",
        sourceIds: ["loyolaTransversus", "loyolaAbdomenTable"],
      },
      {
        id: "action",
        label: "Chức năng chính",
        text: "Nâng đỡ thành bụng, hỗ trợ thở ra gắng sức và tăng áp lực trong ổ bụng.",
        sourceIds: ["loyolaTransversus"],
      },
    ],
    comparisonSourceIds: ["ttuhscMuscles"],
    sourceDifferences: [
      "Loyola và TTUHSC khác nhau về tỷ lệ mào chậu và dây chằng bẹn; mô tả chỉ giữ các vùng bám chung.",
      "Chức năng theo Loyola; không đưa gấp hoặc nghiêng thân được nêu trong TTUHSC vào mô tả cốt lõi.",
      "OpenStax §11.4 chỉ hỗ trợ vị trí lớp; không dùng các hàng bám cơ rút gọn trong Bảng 11.6 vì khác các nguồn đại học.",
    ],
  }),
  createRecord({
    id: "supraspinatus",
    structureIds: ["za-0425424460a5", "za-01cb75938da6"],
    name: "Cơ trên gai",
    latin: "Musculus supraspinatus",
    claims: [
      {
        id: "position",
        label: "Vị trí và lớp",
        text: "Cơ sâu vùng vai, nằm phía trên gai xương vai và thuộc nhóm chóp xoay.",
        sourceIds: ["openstaxShoulder"],
      },
      {
        id: "origin",
        label: "Nguyên ủy",
        text: "Hố trên gai xương vai.",
        sourceIds: ["loyolaSupraspinatus", "ttuhscMuscles"],
      },
      {
        id: "insertion",
        label: "Bám tận",
        text: "Diện trên của củ lớn xương cánh tay và bao khớp vai.",
        sourceIds: ["loyolaSupraspinatus"],
      },
      {
        id: "innervation",
        label: "Thần kinh",
        text: "Thần kinh trên vai, C5–C6.",
        sourceIds: ["loyolaSupraspinatus"],
      },
      {
        id: "action",
        label: "Chức năng chính",
        text: "Dạng cánh tay và góp phần giữ vững khớp vai.",
        sourceIds: ["loyolaSupraspinatus"],
      },
    ],
    sourceDifferences: [
      "Không dùng mô tả xoay khuỷu trong văn bản thay thế Hình 11.24 OpenStax làm bằng chứng chức năng; dạng cánh tay theo Loyola.",
    ],
  }),
  createRecord({
    id: "infraspinatus",
    structureIds: ["za-87ff24e3a85d", "za-3eade513dbf4"],
    name: "Cơ dưới gai",
    latin: "Musculus infraspinatus",
    claims: [
      {
        id: "position",
        label: "Vị trí và lớp",
        text: "Cơ sâu vùng vai, nằm phía dưới gai xương vai và thuộc nhóm chóp xoay.",
        sourceIds: ["openstaxShoulder"],
      },
      {
        id: "origin",
        label: "Nguyên ủy",
        text: "Hố dưới gai xương vai và các vách sợi giữa cơ.",
        sourceIds: ["loyolaInfraspinatus"],
      },
      {
        id: "insertion",
        label: "Bám tận",
        text: "Diện giữa của củ lớn xương cánh tay và bao khớp vai.",
        sourceIds: ["loyolaInfraspinatus"],
      },
      {
        id: "innervation",
        label: "Thần kinh",
        text: "Thần kinh trên vai, C5–C6.",
        sourceIds: ["loyolaInfraspinatus"],
      },
      {
        id: "action",
        label: "Chức năng chính",
        text: "Xoay ngoài cánh tay và góp phần giữ vững khớp vai.",
        sourceIds: ["loyolaInfraspinatus"],
      },
    ],
    sourceDifferences: [
      "Không dùng mô tả vùng bám không nhất quán trong chú thích Hình 11.23 OpenStax; vùng bám theo mục riêng Loyola.",
    ],
  }),
  createRecord({
    id: "subscapularis",
    structureIds: ["za-84c7d3654da9", "za-bb19dc35992b"],
    name: "Cơ dưới vai",
    latin: "Musculus subscapularis",
    claims: [
      {
        id: "position",
        label: "Vị trí và lớp",
        text: "Cơ sâu ở mặt trước xương vai, thuộc nhóm chóp xoay.",
        sourceIds: ["openstaxShoulder"],
      },
      {
        id: "origin",
        label: "Nguyên ủy",
        text: "Hai phần ba trong của hố dưới vai.",
        sourceIds: ["loyolaSubscapularis"],
      },
      {
        id: "insertion",
        label: "Bám tận",
        text: "Củ bé xương cánh tay và bao khớp vai.",
        sourceIds: ["loyolaSubscapularis"],
      },
      {
        id: "innervation",
        label: "Thần kinh",
        text: "Thần kinh dưới vai trên và dưới, C5–C6.",
        sourceIds: ["loyolaSubscapularis"],
      },
      {
        id: "action",
        label: "Chức năng chính",
        text: "Xoay trong cánh tay và góp phần giữ vững khớp vai.",
        sourceIds: ["loyolaSubscapularis"],
      },
    ],
    comparisonSourceIds: ["ttuhscMuscles"],
    sourceDifferences: [
      "Không đưa động tác duỗi phụ trợ do TTUHSC nêu vào mô tả cốt lõi.",
    ],
  }),
  createRecord({
    id: "teres-minor",
    structureIds: ["za-a9f9cad10f26", "za-fd5c02294b47"],
    name: "Cơ tròn bé",
    latin: "Musculus teres minor",
    claims: [
      {
        id: "position",
        label: "Vị trí và lớp",
        text: "Cơ sâu thuộc nhóm chóp xoay, ở vùng bờ ngoài xương vai, phía trên cơ tròn lớn.",
        sourceIds: ["openstaxShoulder", "loyolaTeresMinor"],
      },
      {
        id: "origin",
        label: "Nguyên ủy",
        text: "Phần giữa bờ ngoài xương vai.",
        sourceIds: ["loyolaTeresMinor"],
      },
      {
        id: "insertion",
        label: "Bám tận",
        text: "Diện dưới của củ lớn xương cánh tay và bao khớp vai.",
        sourceIds: ["loyolaTeresMinor"],
      },
      {
        id: "innervation",
        label: "Thần kinh",
        text: "Thần kinh nách, C5–C6.",
        sourceIds: ["loyolaTeresMinor"],
      },
      {
        id: "action",
        label: "Chức năng chính",
        text: "Xoay ngoài cánh tay và góp phần giữ vững khớp vai.",
        sourceIds: ["loyolaTeresMinor"],
      },
    ],
    sourceDifferences: [
      "Không đưa động tác duỗi phụ trợ do OpenStax nêu vào mô tả cốt lõi.",
    ],
  }),
  muscle("pectoralis-major", "Cơ ngực lớn", "Musculus pectoralis major", [
    "za-3c0a9b09661f", "za-9ac365e0905b", // Clavicular head of pectoralis major muscle
    "za-ef066e3635be", "za-33f3d0951bf3", // Sternocostal head of pectoralis major muscle
    "za-2b3e1cd7bf55", "za-5b6bc3c090d7", // Abdominal part of pectoralis major muscle
  ], [
    ["Cơ dày hình quạt, phủ phần lớn vùng trước trên của lồng ngực.", "openstaxUpperLimb"],
    ["Nửa trong xương đòn; cán và thân xương ức cùng các sụn sườn trên; phần thấp có thể nhận thêm sợi từ cân thành bụng trước.", "loyola:pcmj", "ttuhscRecall"],
    ["Mép ngoài rãnh gian củ (mào củ lớn) xương cánh tay.", "loyola:pcmj", "ttuhscRecall"],
    ["Thần kinh ngực trong và thần kinh ngực ngoài.", "loyola:pcmj", "ttuhscRecall"],
    ["Khép và xoay trong cánh tay; phần đòn còn góp phần gấp cánh tay.", "loyola:pcmj", "ttuhscRecall"],
  ], [
    "Loyola nêu sáu sụn sườn trên, TTUHSC nêu sụn sườn 2–6; mô tả chỉ ghi các sụn sườn trên.",
    "Hai nguồn khác nhau về rễ thần kinh (C6–C8 và C5–T1); mô tả chỉ nêu tên thần kinh.",
  ]),
  muscle("deltoid", "Cơ delta", "Musculus deltoideus", [
    "za-50e681ac8f51", "za-bc88f0f42d61", // Clavicular part of deltoid muscle
    "za-b74d57488ced", "za-dfbfb9194982", // Acromial part of deltoid muscle
    "za-0378b861a51b", "za-3d3652cd3db0", // Scapular spinal part of deltoid muscle
  ], [
    ["Cơ dày tạo đường cong tròn của vai.", "openstaxUpperLimb"],
    ["Phần ba ngoài xương đòn, mỏm cùng vai và gai xương vai.", "loyola:delt", "ttuhscRecall"],
    ["Lồi củ delta, ở khoảng giữa mặt ngoài thân xương cánh tay.", "loyola:delt", "ttuhscRecall"],
    ["Thần kinh nách, C5–C6.", "loyola:delt", "ttuhscRecall"],
    ["Dạng cánh tay; các sợi trước gấp và xoay trong, các sợi sau duỗi và xoay ngoài cánh tay.", "loyola:delt", "ttuhscRecall"],
  ], [
    "TTUHSC ghi chú cơ này không tự khởi đầu động tác dạng; mô tả không đưa nhận định đó vào vì các nguồn khác đã đọc không nêu.",
  ]),
  muscle("latissimus-dorsi", "Cơ lưng rộng", "Musculus latissimus dorsi", [
    "za-9f9ffda6d5ea", "za-bc7dbad5f968", // Latissimus dorsi muscle
  ], [
    ["Cơ rộng hình tam giác ở phần dưới của lưng.", "openstaxUpperLimb"],
    ["Mỏm gai từ T7 tới xương cùng, phần ba sau mào chậu và ba hoặc bốn xương sườn dưới; có thể có thêm sợi từ góc dưới xương vai.", "loyola:lat", "ttuhscRecall"],
    ["Đáy rãnh gian củ xương cánh tay.", "loyola:lat", "ttuhscRecall"],
    ["Thần kinh ngực lưng.", "loyola:lat", "ttuhscRecall"],
    ["Duỗi, khép và xoay trong cánh tay.", "loyola:lat"],
  ], [
    "TTUHSC nêu duỗi và xoay trong; động tác khép theo Loyola.",
    "Hai nguồn khác nhau về rễ thần kinh (C6–C8 và C7–C8); mô tả chỉ nêu tên thần kinh.",
    "OpenStax §11.5 viết cơ bám vào một cân; mô tả bám tận theo hai nguồn đại học.",
  ]),
  muscle("teres-major", "Cơ tròn lớn", "Musculus teres major", [
    "za-15bfc90dc2bd", "za-74df36823559", // Teres major muscle
  ], [
    ["Cơ dày và dẹt, nằm phía dưới cơ tròn bé.", "openstaxUpperLimb"],
    ["Mặt sau góc dưới xương vai.", "loyola:tmj", "ttuhscRecall"],
    ["Mép trong rãnh gian củ (mào củ bé) xương cánh tay.", "loyola:tmj", "ttuhscRecall"],
    ["Thần kinh dưới vai dưới, C5–C6.", "loyola:tmj", "ttuhscRecall"],
    ["Khép và xoay trong cánh tay; hỗ trợ duỗi cánh tay.", "ttuhscRecall"],
  ], [
    "Loyola nêu khép, xoay trong và giữ vững khớp vai, không nêu duỗi; vai trò hỗ trợ duỗi theo TTUHSC.",
  ]),
  muscle("trapezius", "Cơ thang", "Musculus trapezius", [
    "za-6b8257bf0a5d", "za-2ba0b1feac68", // Descending part of trapezius muscle
    "za-053d1ef6d803", "za-a8729a66ef53", // Transverse part of trapezius muscle
    "za-03d11aa52a6f", "za-70cdd4466a0d", // Ascending part of trapezius muscle
  ], [
    ["Cơ ở phía sau lồng ngực, thuộc nhóm định vị đai vai.", "openstaxUpperLimb"],
    ["Phần ba trong đường gáy trên, dây chằng gáy và mỏm gai từ C7 tới T12.", "loyola:trap", "ttuhscRecall"],
    ["Phần ba ngoài xương đòn, bờ trong mỏm cùng vai và gai xương vai.", "loyola:trap", "ttuhscRecall"],
    ["Vận động: thần kinh phụ (XI); cảm giác bản thể: C3–C4.", "loyola:trap", "ttuhscRecall"],
    ["Kéo xương vai về phía cột sống và xoay xương vai lên trên; tùy phần cơ co mà nâng hoặc hạ xương vai.", "ttuhscRecall"],
  ], [
    "Loyola gọi động tác xoay lên là xoay ngoài xương vai và không nêu hạ xương vai; phần nâng hoặc hạ theo TTUHSC.",
  ]),
  muscle("rhomboids", "Cơ trám", "Musculi rhomboidei", [
    "za-9279372acee2", "za-8d4c18e9bb50", // Rhomboid major muscle
    "za-52dfd085df84", "za-2dc23802e8ed", // Rhomboid minor muscle
  ], [
    ["Cơ trám lớn và cơ trám bé ở phía sau lồng ngực, thuộc nhóm định vị đai vai.", "openstaxUpperLimb"],
    ["Cơ trám bé: phần dưới dây chằng gáy và mỏm gai C7–T1. Cơ trám lớn: mỏm gai T2–T5.", "loyola:rhmn", "loyola:rhmj", "ttuhscRecall"],
    ["Bờ trong xương vai: cơ trám bé ở ngang gai xương vai, cơ trám lớn ở phía dưới gai.", "loyola:rhmn", "loyola:rhmj", "ttuhscRecall"],
    ["Thần kinh lưng vai, C5.", "loyola:rhmn", "loyola:rhmj", "ttuhscRecall"],
    ["Kéo xương vai về phía cột sống; góp phần nâng và xoay xương vai xuống dưới.", "ttuhscRecall"],
  ], [
    "Loyola mô tả động tác xoay là đưa xương vai về vị trí nghỉ và không nêu nâng xương vai; chiều xoay xuống và động tác nâng theo TTUHSC.",
  ]),
  muscle("erector-spinae", "Cơ dựng sống", "Musculus erector spinae", [
    "za-aaf2d09625d4", "za-25db3825fa42", // Iliocostalis lumborum muscle
    "za-324ebc574d79", "za-b4bec7145684", // Iliocostalis thoracis muscle
    "za-ad4d8464ab41", "za-07e8fccea637", // Iliocostalis colli muscle
    "za-b57bdaf59076", "za-f08db2401b5a", // Longissimus thoracis muscle
    "za-75e184db2f93", "za-aa2dad20c9fe", // Longissimus colli muscle
    "za-03f22370733b", "za-c26669712867", // Longissimus capitis muscle
    "za-99f2d3d83068", "za-f209b2bc0b38", // Spinalis thoracis muscle
    "za-82c25d53b10b", "za-a113e29caa5a", // Spinalis colli muscle
    "za-ad194d5f032c", "za-1bb56769e28e", // Spinalis capitis muscle
  ], [
    ["Khối cơ lưng gồm ba cột: cơ chậu–sườn ở ngoài, cơ dài ở giữa và cơ gai ở trong.", "openstaxBack", "ttuhscRecall"],
    ["Mào chậu, xương cùng, mỏm ngang và mỏm gai các đốt sống; khác nhau theo từng cột cơ.", "ttuhscRecall"],
    ["Góc sườn, mỏm ngang và mỏm gai các đốt sống phía trên, phần trên cùng tới mặt sau hộp sọ; khác nhau theo từng cột cơ.", "ttuhscRecall"],
    ["Các nhánh sau của thần kinh sống, theo từng đoạn.", "loyola:ili", "loyola:long", "loyola:spin", "ttuhscRecall"],
    ["Duỗi và nghiêng cột sống.", "openstaxBack", "ttuhscRecall"],
  ], [
    "Loyola viết riêng cho từng cột và không thống nhất về động tác nghiêng; mô tả giữ chức năng của cả nhóm theo OpenStax và TTUHSC.",
    "Đây là mô tả cả nhóm, không phải nơi bám riêng của từng bó trên mô hình.",
  ]),
  muscle("biceps-brachii", "Cơ nhị đầu cánh tay", "Musculus biceps brachii", [
    "za-e51b14c43b3f", "za-9c0235353a40", // Long head of biceps brachii
    "za-9324b86ccce8", "za-b13d4b0e56fa", // Short head of biceps brachii
  ], [
    ["Cơ hai đầu ở khoang trước cánh tay, đi qua cả khớp vai và khớp khuỷu.", "openstaxUpperLimb"],
    ["Đầu dài: củ trên ổ chảo xương vai. Đầu ngắn: mỏm quạ xương vai.", "loyola:bb", "ttuhscRecall"],
    ["Lồi củ xương quay; một phần qua cân cơ nhị đầu vào mạc cẳng tay.", "loyola:bb"],
    ["Thần kinh cơ bì, C5–C6.", "loyola:bb", "ttuhscRecall"],
    ["Gấp khuỷu và quay ngửa cẳng tay; góp phần gấp cánh tay tại khớp vai.", "loyola:bb", "ttuhscRecall"],
  ], [
    "TTUHSC chỉ nêu lồi củ xương quay; phần cân cơ nhị đầu theo Loyola.",
  ]),
  muscle("brachialis", "Cơ cánh tay", "Musculus brachialis", [
    "za-51cf66ea75e4", "za-96ab3ac3accf", // Brachialis muscle
  ], [
    ["Nằm sâu hơn cơ nhị đầu cánh tay, ở khoang trước cánh tay.", "openstaxUpperLimb"],
    ["Nửa dưới mặt trước xương cánh tay và các vách gian cơ.", "loyola:brac", "ttuhscRecall"],
    ["Mỏm vẹt và lồi củ xương trụ.", "loyola:brac"],
    ["Thần kinh cơ bì, C5–C6.", "loyola:brac", "ttuhscRecall"],
    ["Gấp khuỷu.", "loyola:brac", "ttuhscRecall"],
  ], [
    "TTUHSC chỉ nêu mỏm vẹt; phần lồi củ xương trụ theo Loyola.",
    "Loyola nêu thêm một nhánh nhỏ từ thần kinh quay (C7); mô tả giữ thần kinh chính mà hai nguồn cùng nêu.",
  ]),
  muscle("brachioradialis", "Cơ cánh tay quay", "Musculus brachioradialis", [
    "za-507137502558", "za-2d3c7dfd5f1b", // Brachioradialis muscle
  ], [
    ["Cơ gấp cẳng tay, chạy từ phần dưới xương cánh tay tới đầu dưới xương quay.", "openstaxUpperLimb", "loyola:brds"],
    ["Hai phần ba trên của gờ trên lồi cầu ngoài xương cánh tay.", "loyola:brds", "ttuhscRecall"],
    ["Nền mỏm trâm xương quay.", "loyola:brds", "ttuhscRecall"],
    ["Thần kinh quay.", "loyola:brds", "ttuhscRecall"],
    ["Gấp khuỷu và đưa cẳng tay về tư thế trung gian giữa sấp và ngửa.", "loyola:brds", "ttuhscRecall"],
  ], [
    "Loyola nêu rễ C5–C6, TTUHSC không nêu rễ; mô tả chỉ nêu tên thần kinh.",
  ]),
  muscle("triceps-brachii", "Cơ tam đầu cánh tay", "Musculus triceps brachii", [
    "za-13175c41cad9", "za-2b9227516bdc", // Long head of triceps brachii
    "za-71505881f936", "za-8969933cb597", // Lateral head of triceps brachii
    "za-f0a2b9e97a61", "za-57697192a9ea", // Medial head of triceps brachii
  ], [
    ["Cơ ba đầu ở mặt sau cánh tay, thuộc nhóm duỗi cẳng tay.", "openstaxUpperLimb", "loyola:tric"],
    ["Đầu dài: củ dưới ổ chảo xương vai. Đầu ngoài: phần trên mặt sau xương cánh tay. Đầu trong: nửa dưới mặt sau xương cánh tay.", "loyola:tric", "ttuhscRecall"],
    ["Mỏm khuỷu xương trụ.", "loyola:tric", "ttuhscRecall"],
    ["Thần kinh quay.", "loyola:tric", "ttuhscRecall"],
    ["Duỗi khuỷu; đầu dài còn tác động lên khớp vai.", "loyola:tric", "ttuhscRecall"],
  ], [
    "Vai trò của đầu dài tại khớp vai khác nhau: Loyola nêu giữ vững khớp, TTUHSC nêu duỗi và khép cánh tay; mô tả chỉ ghi phần chung.",
  ]),
  muscle("rectus-abdominis", "Cơ thẳng bụng", "Musculus rectus abdominis", [
    "za-a45e813cd366", "za-f8e80e0f249b", // Rectus abdominis muscle
  ], [
    ["Cặp cơ dài ở phần giữa thành bụng trước, nằm trong bao cơ thẳng bụng, hai bên đường trắng.", "openstaxAbdominalWall"],
    ["Mào mu và khớp mu.", "loyola:reca", "ttuhscRecall"],
    ["Mỏm mũi kiếm xương ức và sụn sườn 5–7.", "loyola:reca", "ttuhscRecall"],
    ["Các nhánh trước thần kinh ngực T7–T12.", "loyola:reca", "ttuhscRecall"],
    ["Gấp thân; hỗ trợ thở ra gắng sức và tăng áp lực trong ổ bụng.", "loyola:reca"],
  ], [
    "TTUHSC chỉ nêu gấp thân; vai trò thở ra và áp lực ổ bụng theo Loyola.",
    "OpenStax §11.4 chỉ hỗ trợ vị trí; không dùng các hàng bám cơ rút gọn trong Bảng 11.6.",
  ]),
  muscle("gluteus-maximus", "Cơ mông lớn", "Musculus gluteus maximus", [
    "za-db4c9d48439b", "za-98e8733790d1", // Gluteus maximus muscle
  ], [
    ["Cơ lớn nhất của nhóm mông, nằm nông hơn cơ mông nhỡ.", "openstaxLowerLimb"],
    ["Vùng xương chậu phía sau đường mông sau, mặt sau xương cùng và xương cụt, dây chằng cùng–củ.", "loyola:glmx", "ttuhscRecall"],
    ["Phần lớn cơ đi vào dải chậu–chày; phần dưới và sâu bám lồi củ cơ mông xương đùi.", "loyola:glmx", "ttuhscRecall"],
    ["Thần kinh mông dưới.", "loyola:glmx", "ttuhscRecall"],
    ["Duỗi và xoay ngoài đùi tại khớp háng.", "loyola:glmx", "ttuhscRecall"],
  ], [
    "Loyola ước khoảng ba phần tư cơ vào dải chậu–chày; mô tả không dùng tỷ lệ này như số đo cá nhân.",
    "Vai trò giữ gối duỗi qua dải chậu–chày chỉ thấy ở Loyola nên không đưa vào mô tả cốt lõi.",
  ]),
  muscle("gluteus-minimus", "Cơ mông bé", "Musculus gluteus minimus", [
    "za-021b26190ea6", "za-5b406d40c187", // Gluteus minimus muscle
  ], [
    ["Cơ nhỏ nhất trong ba cơ mông, nằm sâu hơn cơ mông nhỡ.", "openstaxLowerLimb"],
    ["Mặt ngoài cánh chậu, giữa đường mông trước và đường mông dưới.", "loyola:glmn", "ttuhscRecall"],
    ["Mặt trước mấu chuyển lớn xương đùi.", "loyola:glmn"],
    ["Thần kinh mông trên.", "loyola:glmn", "ttuhscRecall"],
    ["Dạng và xoay trong đùi tại khớp háng.", "loyola:glmn", "ttuhscRecall"],
  ], [
    "Loyola gọi đường mông trước là đường mông giữa.",
    "TTUHSC chỉ nêu mấu chuyển lớn; phần mặt trước theo Loyola.",
  ]),
  muscle("rectus-femoris", "Cơ thẳng đùi", "Musculus rectus femoris", [
    "za-1ad68c891597", "za-fc1ad71e9ef5", // Rectus femoris muscle
  ], [
    ["Cơ ở mặt trước đùi, thuộc nhóm cơ tứ đầu đùi, nằm nông hơn cơ rộng giữa.", "openstaxLowerLimb"],
    ["Đầu thẳng: gai chậu trước dưới. Đầu quặt: xương chậu ngay phía trên ổ cối.", "loyola:recf", "ttuhscRecall"],
    ["Xương bánh chè qua gân cơ tứ đầu, tiếp nối bằng dây chằng bánh chè tới lồi củ chày.", "loyola:recf", "ttuhscRecall"],
    ["Thần kinh đùi.", "loyola:recf", "ttuhscRecall"],
    ["Duỗi gối và gấp đùi tại khớp háng.", "loyola:recf", "ttuhscRecall"],
  ], [
    "Chỉ Loyola nêu rễ L3–L4; mô tả chỉ nêu tên thần kinh.",
  ]),
  muscle("vasti", "Nhóm cơ rộng của cơ tứ đầu đùi", "Musculi vasti", [
    "za-02106c69e942", "za-5657d251c018", // Vastus lateralis muscle
    "za-29c1c959ded6", "za-8459e75e32bc", // Vastus intermedius muscle
    "za-5af4352e248a", "za-c1d5b9fd34ee", // Vastus medialis muscle
  ], [
    ["Cơ rộng ngoài ở mặt ngoài đùi, cơ rộng trong ở mặt trong, cơ rộng giữa nằm giữa hai cơ này và sâu hơn cơ thẳng đùi.", "openstaxLowerLimb"],
    ["Cơ rộng ngoài: phía ngoài đường ráp xương đùi. Cơ rộng trong: phía trong đường ráp. Cơ rộng giữa: mặt trước và mặt ngoài thân xương đùi.", "loyola:vasl", "loyola:vasm", "loyola:vasi", "ttuhscRecall"],
    ["Xương bánh chè qua gân cơ tứ đầu, tiếp nối bằng dây chằng bánh chè tới lồi củ chày.", "loyola:vasl", "loyola:vasm", "loyola:vasi"],
    ["Thần kinh đùi.", "loyola:vasl", "loyola:vasm", "loyola:vasi", "ttuhscRecall"],
    ["Duỗi gối.", "loyola:vasl", "loyola:vasm", "loyola:vasi", "ttuhscRecall"],
  ], [
    "TTUHSC chỉ nêu bám tận tới xương bánh chè và mạc giữ; phần tiếp nối tới lồi củ chày theo Loyola và OpenStax §11.6.",
    "Hàng cơ rộng ngoài của TTUHSC ghi mạc giữ bánh chè phía trong; mô tả không dùng chi tiết này.",
  ]),
  muscle("hip-adductors", "Cơ khép dài, khép ngắn và khép lớn", "Musculi adductores longus, brevis et magnus", [
    "za-0f672365ac7a", "za-ec80bdf0e3a9", // Adductor longus
    "za-712c14ff27e7", "za-aedcebca63c8", // Adductor brevis
    "za-9b14ad7808bb", "za-4f5ac4fa86d6", // Adductor magnus
  ], [
    ["Nhóm cơ ở khoang trong của đùi.", "openstaxLowerLimb"],
    ["Cơ khép dài và khép ngắn: xương mu. Cơ khép lớn: ngành ngồi–mu và ụ ngồi.", "loyola:adlg", "loyola:adbr", "loyola:admg", "ttuhscRecall"],
    ["Đường ráp xương đùi; phần hamstrings của cơ khép lớn bám củ cơ khép xương đùi.", "loyola:adlg", "loyola:adbr", "loyola:admg", "ttuhscRecall"],
    ["Thần kinh bịt; phần hamstrings của cơ khép lớn do phần chày của thần kinh ngồi.", "loyola:adlg", "loyola:adbr", "loyola:admg", "ttuhscRecall"],
    ["Khép đùi tại khớp háng; phần hamstrings của cơ khép lớn còn duỗi đùi.", "loyola:adlg", "loyola:adbr", "loyola:admg", "ttuhscRecall"],
  ], [
    "Các nguồn khác nhau về chiều xoay đùi, OpenStax nêu chiều xoay tùy vị trí bàn chân; mô tả không gán một chiều xoay.",
    "Động tác gấp đùi chỉ thấy ở TTUHSC và một phần ở OpenStax nên không đưa vào mô tả cốt lõi.",
  ]),
  muscle("gracilis", "Cơ thon", "Musculus gracilis", [
    "za-a88fde0fa128", "za-5c744deccf6d", // Gracilis muscle
  ], [
    ["Cơ dài hình dải ở khoang trong của đùi.", "openstaxLowerLimb"],
    ["Ngành dưới xương mu và vùng ngành ngồi–mu kế cận.", "loyola:grac", "ttuhscRecall"],
    ["Phần trên mặt trong thân xương chày, trong nhóm gân chân ngỗng.", "loyola:grac", "ttuhscRecall"],
    ["Nhánh trước thần kinh bịt.", "loyola:grac", "ttuhscRecall"],
    ["Khép đùi, gấp gối và xoay trong cẳng chân khi gối gấp.", "loyola:grac"],
  ], [
    "TTUHSC nêu gấp và xoay trong đùi; động tác xoay trong khi gối gấp theo Loyola.",
    "Loyola nêu ngành ngồi–mu, TTUHSC nêu khớp mu và ngành dưới xương mu; mô tả giữ vùng chung.",
  ]),
  muscle("medial-hamstrings", "Cơ bán gân và cơ bán màng", "Musculus semitendinosus et musculus semimembranosus", [
    "za-bf84fa47e064", "za-f75c91427175", // Semitendinosus muscle
    "za-f3b2f018a174", "za-5e4bf6073f87", // Semimembranosus muscle
  ], [
    ["Hai cơ của nhóm cơ đùi sau (hamstrings) ở khoang sau của đùi.", "openstaxLowerLimb"],
    ["Ụ ngồi.", "loyola:semt", "loyola:semm", "ttuhscRecall"],
    ["Cơ bán gân: phần trên mặt trong thân xương chày. Cơ bán màng: lồi cầu trong xương chày.", "loyola:semt", "loyola:semm", "ttuhscRecall"],
    ["Phần chày của thần kinh ngồi.", "loyola:semt", "loyola:semm", "ttuhscRecall"],
    ["Gấp gối và duỗi đùi tại khớp háng; xoay trong cẳng chân.", "loyola:semt", "loyola:semm"],
  ], [
    "Hai nguồn mô tả khác nhau về góc bám trên ụ ngồi; mô tả chỉ ghi ụ ngồi.",
    "TTUHSC không nêu xoay trong; động tác này theo Loyola.",
  ]),
  muscle("biceps-femoris", "Cơ nhị đầu đùi", "Musculus biceps femoris", [
    "za-4c03c18e26d3", "za-abed6255478a", // Long head of biceps femoris
    "za-8545551153bb", "za-584140037c07", // Short head of biceps femoris
  ], [
    ["Cơ của nhóm cơ đùi sau (hamstrings) ở khoang sau của đùi.", "openstaxLowerLimb"],
    ["Đầu dài: ụ ngồi. Đầu ngắn: đường ráp xương đùi.", "loyola:bfem", "ttuhscRecall"],
    ["Chỏm xương mác, một phần tới lồi cầu ngoài xương chày.", "loyola:bfem", "ttuhscRecall"],
    ["Đầu dài: phần chày của thần kinh ngồi. Đầu ngắn: phần mác chung của thần kinh ngồi.", "loyola:bfem", "ttuhscRecall"],
    ["Gấp gối và xoay ngoài cẳng chân; đầu dài còn duỗi đùi tại khớp háng.", "loyola:bfem"],
  ], [
    "TTUHSC không nêu xoay ngoài và không tách vai trò duỗi đùi cho đầu dài; hai chi tiết này theo Loyola.",
  ]),
  muscle("gastrocnemius", "Cơ bụng chân", "Musculus gastrocnemius", [
    "za-653a39515c39", "za-086ab68959e8", // Lateral head of gastrocnemius
    "za-a5d8eb10a862", "za-870e0dfdb503", // Medial head of gastrocnemius
  ], [
    ["Cơ nông nhất ở khoang sau cẳng chân.", "openstaxLowerLimb"],
    ["Mặt sau đầu dưới xương đùi, ở vùng lồi cầu ngoài và lồi cầu trong.", "loyola:gast", "ttuhscRecall"],
    ["Mặt sau xương gót qua gân gót (gân Achilles).", "loyola:gast", "ttuhscRecall"],
    ["Thần kinh chày.", "loyola:gast", "ttuhscRecall"],
    ["Gấp gan chân và góp phần gấp gối.", "loyola:gast", "ttuhscRecall"],
  ], [
    "Chỉ Loyola nêu rễ S1–S2; mô tả chỉ nêu tên thần kinh.",
  ]),
  muscle("soleus", "Cơ dép", "Musculus soleus", [
    "za-d82b0f2604b2", "za-b922e9cb9d40", // Soleus muscle
  ], [
    ["Cơ rộng và dẹt, nằm sâu hơn cơ bụng chân.", "openstaxLowerLimb"],
    ["Đường cơ dép ở mặt sau xương chày và phần trên mặt sau xương mác.", "loyola:sole", "ttuhscRecall"],
    ["Mặt sau xương gót qua gân gót (gân Achilles).", "loyola:sole", "ttuhscRecall"],
    ["Thần kinh chày.", "loyola:sole", "ttuhscRecall"],
    ["Gấp gan chân.", "loyola:sole", "ttuhscRecall"],
  ], [
    "Chỉ Loyola nêu rễ S1–S2; mô tả chỉ nêu tên thần kinh.",
  ]),
  muscle("tibialis-anterior", "Cơ chày trước", "Musculus tibialis anterior", [
    "za-46efa603e87c", "za-60d4548da007", // Tibialis anterior muscle
  ], [
    ["Cơ dài và dày ở khoang trước cẳng chân, nằm dọc mặt ngoài xương chày.", "openstaxLowerLimb"],
    ["Nửa trên mặt ngoài xương chày.", "loyola:tiba", "ttuhscRecall"],
    ["Xương chêm trong và nền xương đốt bàn chân I.", "loyola:tiba", "ttuhscRecall"],
    ["Thần kinh mác sâu.", "loyola:tiba", "ttuhscRecall"],
    ["Gấp mu chân và nghiêng trong bàn chân.", "loyola:tiba", "ttuhscRecall"],
  ], [
    "Loyola gọi động tác nâng bàn chân là duỗi, TTUHSC gọi là gấp mu; mô tả dùng gấp mu chân.",
    "Loyola nêu thêm màng gian cốt, TTUHSC nêu thêm lồi cầu ngoài xương chày; mô tả giữ vùng chung.",
  ]),
];

// Adapt, rather than copy, the existing record so its source scopes and dates stay authoritative.
const originalGluteusMedius = getAnatomyEvidence(GLUTEUS_MEDIUS_IDS[0]);
const gluteusMedius: StructureAnatomyEvidence | null = originalGluteusMedius ? {
  id: "gluteus-medius",
  structureIds: GLUTEUS_MEDIUS_IDS,
  name: originalGluteusMedius.name,
  latin: originalGluteusMedius.latin,
  claims: originalGluteusMedius.facts.map(({ sources, ...claim }) => ({ ...claim, sourceIds: sources })),
  sources: Object.entries(originalGluteusMedius.sources).map(([id, { label, ...source }]) => ({ id, title: label, ...source })),
  literatureCheckedAt: originalGluteusMedius.review.literatureCheckedAt,
  reviewedBy: null,
  limitations: COMMON_LIMITATIONS,
  fiberMapping: { status: "unavailable", reason: originalGluteusMedius.fiberMapping.reason },
  architectureNote: originalGluteusMedius.architectureNote,
  architectureSources: originalGluteusMedius.architectureSources,
} : null;

const byStructureId = new Map<string, StructureAnatomyEvidence>();
/** One educational record per family, including the preserved original adapter. */
export const STRUCTURE_ANATOMY_FAMILIES: readonly StructureAnatomyEvidence[] = [
  ...STRUCTURE_ANATOMY_EVIDENCE,
  ...(gluteusMedius ? [gluteusMedius] : []),
];
for (const record of STRUCTURE_ANATOMY_FAMILIES) {
  for (const id of record.structureIds) byStructureId.set(id, record);
}

/** Unknown, regional and other muscle IDs never inherit a family record. */
export function getStructureAnatomyEvidence(id: string | null | undefined): StructureAnatomyEvidence | null {
  return id ? byStructureId.get(id) ?? null : null;
}
