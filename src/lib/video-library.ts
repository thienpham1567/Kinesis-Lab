/**
 * Curated English videos for a PT's background knowledge, opened in the subtitle translator.
 * Each id was checked on 2026-12-18 against YouTube: playable, posted by the named channel, English captions present.
 * Summaries are written in our own words from each video's title and description, not from a full viewing;
 * credentials are limited to public roles stated in the video description or well documented elsewhere.
 * No professional review: reviewedBy stays null.
 */
export const VIDEO_LIBRARY_CHECKED_AT = "2026-12-18";
export const VIDEO_LIBRARY_REVIEWED_BY = null;

export type LibraryVideo = {
  id: string;
  title: string;
  titleVi: string;
  channel: string;
  minutes: number;
  /** Who speaks and why the source is worth a PT's time. */
  source: string;
  summary: string;
  /** auto: only YouTube's automatic captions exist, so expect some misheard terms. */
  captions: "manual" | "auto";
  kind: "anatomy" | "rehab";
};
/** One body region: anatomy first, then pain and rehab; multi-part series stay in order. */
export type LibraryGroup = { id: string; group: string; videos: readonly LibraryVideo[] };

const video = (kind: LibraryVideo["kind"]) => (
  id: string,
  minutes: number,
  captions: LibraryVideo["captions"],
  channel: string,
  title: string,
  titleVi: string,
  source: string,
  summary: string,
): LibraryVideo => ({ kind, id, minutes, captions, channel, title, titleVi, source, summary });
const anatomy = video("anatomy");
const rehab = video("rehab");

const AZ = "AnatomyZone: hướng dẫn giải phẫu bằng mô hình 3D, được dùng rộng rãi trong học y.";
const KENHUB = "Kenhub: nền tảng học giải phẫu có minh hoạ và câu hỏi ôn tập đi kèm.";
const WEBSTER = "Bài giảng của giảng viên giải phẫu Sam Webster.";
const PHYSIOTUTORS = "Physiotutors: kênh giáo dục vật lý trị liệu, tóm tắt hướng dẫn thực hành lâm sàng kèm bài báo gốc.";
const PHYSIOTUTORS_GUIDELINE = `${PHYSIOTUTORS} Chuỗi tóm tắt hướng dẫn lâm sàng.`;

export const VIDEO_LIBRARY: readonly LibraryGroup[] = [
  {
    id: "nen-tang",
    group: "Nền tảng",
    videos: [
      anatomy("lxCoCAcPmZM", 27, "auto", "Sam Webster", "Skeletal muscle anatomy introduction", "Nhập môn giải phẫu cơ vân",
        `${WEBSTER} Minh hoạ trên mô hình cơ thể.`,
        "Một vòng qua phần lớn các cơ vân chính: cơ thân mình và thành bụng, sàn chậu, nhóm cơ quanh xương bả vai rồi tới các chi."),
      rehab("gwd-wLdIHjs", 15, "manual", "TEDx Talks", "TEDxAdelaide - Lorimer Moseley - Why Things Hurt", "Vì sao chúng ta đau",
        "Lorimer Moseley, giáo sư khoa học thần kinh lâm sàng (University of South Australia), chuyên nghiên cứu về đau.",
        "Đau là cách cơ thể bảo vệ mô khỏi tổn thương thêm, không phải thước đo trực tiếp mức tổn thương; điều đó có ý nghĩa gì với người đau mạn tính."),
      rehab("ikUzvSph7Z4", 5, "manual", "Tame the Beast", "Tame The Beast — It's time to rethink persistent pain", "Thuần phục “con thú”: nghĩ lại về đau dai dẳng",
        "Phim ngắn giáo dục cộng đồng, GS Lorimer Moseley dẫn giải.",
        "Đau dai dẳng vận hành thế nào và vì sao cách ta hiểu về cơn đau có thể làm nó thay đổi; phù hợp để PT giải thích cho học viên."),
      rehab("uX_xqezC8YA", 8, "manual", "Physiotutors", "Screening for Red Flags in Physiotherapy", "Sàng lọc dấu hiệu cờ đỏ",
        PHYSIOTUTORS, "Khung sàng lọc bệnh lý nghiêm trọng theo dấu hiệu cờ đỏ và hỏi bệnh theo hệ cơ quan, bước đầu tiên khi gặp người mới."),
      rehab("H1rp_v4Dr3g", 5, "auto", "British Journal of Sports Medicine (BJSM)", "Load vs Capacity and Injuries", "Tải và sức chịu của mô",
        "Kênh của tạp chí British Journal of Sports Medicine; video của Kevin Maggs.",
        "Chấn thương thường xảy ra khi tải vượt sức chịu của mô; bảo vệ quá mức cũng làm sức chịu giảm theo."),
      rehab("-kKzoi8Zrik", 22, "auto", "sportfisioswiss", "Jill Cook - Current concepts in tendinopathy rehabilitation", "Quan niệm hiện nay về phục hồi bệnh lý gân",
        "Jill Cook, giáo sư, nhà nghiên cứu hàng đầu về gân (La Trobe University); bài trình bày tại hội nghị vật lý trị liệu thể thao Thuỵ Sĩ.",
        "Nguyên tắc phục hồi bệnh lý gân dựa trên tải: vì sao nghỉ hoàn toàn không đủ và cách tăng tải theo giai đoạn."),
    ],
  },
  {
    id: "co",
    group: "Cổ",
    videos: [
      anatomy("wISJSehgL-A", 11, "manual", "AnatomyZone", "Neck Muscles Anatomy - Posterior Triangle, Prevertebral and Lateral Muscles", "Cơ cổ: tam giác cổ sau, nhóm trước sống và nhóm bên",
        AZ, "Các cơ vùng tam giác cổ sau, nhóm cơ trước cột sống cổ và nhóm cơ bên như các cơ bậc thang."),
      rehab("66smt1VC9PU", 3, "auto", "Physiotutors", "Neck Pain Guideline: Prognosis & Course | Part 1/7", "Hướng dẫn đau cổ — 1: tiên lượng và diễn tiến",
        PHYSIOTUTORS_GUIDELINE, "Phần đầu của chuỗi 7 phần về hướng dẫn đau cổ: diễn tiến và tiên lượng."),
      rehab("p0PcmXJai2A", 5, "auto", "Physiotutors", "Neck Pain Exercises for aspecific Neck Pain | Deep Cervical Flexors & Extensors", "Bài tập cơ gập và cơ duỗi sâu vùng cổ",
        PHYSIOTUTORS, "Bài tập cho nhóm cơ gập và duỗi sâu của cổ, được dùng cho đau cổ không đặc hiệu."),
    ],
  },
  {
    id: "lung-than-minh",
    group: "Lưng và thân mình",
    videos: [
      anatomy("s8WfisaAY6Q", 8, "auto", "AnatomyZone", "Vertebral Column - Introduction | 3D Anatomy Tutorial", "Cột sống — nhập môn",
        AZ, "Tổng quan cột sống: các đoạn, đường cong sinh lý và cấu tạo cơ bản của đĩa đệm."),
      anatomy("cqr7UcXX1Fo", 7, "manual", "AnatomyZone", "Extrinsic muscles of the back - Anatomy Tutorial", "Cơ lưng lớp nông (nhóm ngoại lai)",
        AZ, "Nhóm cơ lưng nối thân với chi trên: cơ thang, cơ lưng rộng, cơ nâng vai và các cơ trám."),
      anatomy("-oxY2Duc-0c", 10, "manual", "AnatomyZone", "Intermediate and Deep Muscles of the Back - Anatomy Tutorial", "Cơ lưng lớp giữa và lớp sâu",
        AZ, "Các cơ răng sau, cơ gối và các cơ nội tại của lưng như cơ dựng sống và nhóm cơ ngang gai."),
      anatomy("ng5ToMRptT0", 16, "auto", "Sam Webster", "Erector spinae (back muscles)", "Cơ dựng sống",
        WEBSTER, "Đi qua từng lớp cơ lưng để tới nhóm cơ dựng sống: cấu tạo các cột cơ và chức năng giữ, duỗi cột sống."),
      anatomy("vZQTtRrDFmY", 23, "auto", "Sam Webster", "Abdominal wall muscles (anterolateral) anatomy", "Cơ thành bụng trước–bên",
        WEBSTER, "Các cơ thành bụng trước và bên phối hợp tạo một thành vững chắc mà vẫn vận động được; có bao cơ thẳng bụng, đường trắng và gân kết hợp."),
      anatomy("ovQYBAiv8cI", 8, "manual", "AnatomyZone", "Muscles of the Posterior Abdominal Wall - 3D Anatomy Tutorial", "Cơ thành bụng sau",
        AZ, "Các cơ thành bụng sau: cơ thắt lưng lớn, cơ chậu và cơ vuông thắt lưng, liên quan trực tiếp tới gập hông và vững thắt lưng."),
      anatomy("6IK-YHK1ToM", 5, "manual", "Kenhub", "Diaphragm - Definition, Function, Muscle & Anatomy", "Cơ hoành",
        KENHUB, "Cơ hô hấp chính: các phần của cơ hoành và vai trò trong hít vào, thở ra."),
      anatomy("P3BBAMWm2Eo", 10, "manual", "AnatomyZone", "Pelvic Floor Part 1 - The Pelvic Diaphragm - 3D Anatomy Tutorial", "Sàn chậu — hoành chậu",
        AZ, "Cấu trúc sàn chậu và hoành chậu: cơ nâng hậu môn và cơ cụt."),
      rehab("Sbc6CZbAfHc", 3, "manual", "Physiotutors", "Low Back Pain Guideline: Prognosis & Course (Part 1)", "Hướng dẫn đau thắt lưng — 1: tiên lượng và diễn tiến",
        PHYSIOTUTORS_GUIDELINE, "Đau thắt lưng thường diễn tiến thế nào và yếu tố nào ảnh hưởng tiên lượng."),
      rehab("QVBxB59Y4Y4", 5, "auto", "Physiotutors", "Low Back Pain Guideline: Screening & History-Taking (Part 2)", "Hướng dẫn đau thắt lưng — 2: sàng lọc và hỏi bệnh",
        PHYSIOTUTORS_GUIDELINE, "Sàng lọc và hỏi bệnh ở người đau thắt lưng."),
      rehab("WKsMmzICVQQ", 3, "auto", "Physiotutors", "Low Back Pain Guideline: Examination & Analysis (Part 3)", "Hướng dẫn đau thắt lưng — 3: khám và phân tích",
        PHYSIOTUTORS_GUIDELINE, "Thăm khám và phân tích ở người đau thắt lưng."),
      rehab("Tdj_GNWRDWE", 4, "auto", "Physiotutors", "Low Back Pain Guideline: Treatment (Part 4)", "Hướng dẫn đau thắt lưng — 4: điều trị",
        PHYSIOTUTORS_GUIDELINE, "Các khuyến nghị điều trị đau thắt lưng trong hướng dẫn."),
      rehab("ySJ5O2NnnuE", 14, "auto", "bodylogicphysio", "Cognitive Functional Therapy with Professor Peter O'Sullivan", "Liệu pháp chức năng–nhận thức (CFT)",
        "Peter O'Sullivan, giáo sư vật lý trị liệu cơ xương khớp (Curtin University), người phát triển phương pháp CFT.",
        "Cách tiếp cận CFT cho đau cột sống: kết hợp hiểu biết về đau, thay đổi cách vận động và thói quen sống."),
      rehab("IyGaKuSzD_M", 60, "auto", "IHMC", "Stuart McGill - No such thing as non-specific back pain", "Không có đau lưng “không đặc hiệu”",
        "Stuart McGill, giáo sư danh dự về sinh cơ học cột sống (University of Waterloo); bài giảng tối của IHMC.",
        "Quan điểm cho rằng đau lưng luôn có cơ chế gây đau cụ thể; các ngộ nhận thường gặp, cơ chế đau và bài kiểm tra giúp chọn can thiệp."),
    ],
  },
  {
    id: "vai",
    group: "Vai",
    videos: [
      anatomy("J7HfnAn_Rhc", 7, "auto", "AnatomyZone", "Clavicle and Scapula - Shoulder Girdle - Anatomy Tutorial", "Xương đòn và xương bả vai",
        AZ, "Các mốc giải phẫu quan trọng trên xương đòn và xương bả vai, nền tảng để hiểu đai vai."),
      anatomy("vG1XQkj3Yx0", 12, "manual", "AnatomyZone", "Shoulder Joint - Glenohumeral Joint - 3D Anatomy Tutorial", "Khớp vai (khớp ổ chảo–cánh tay)",
        AZ, "Đầu trên xương cánh tay, ổ chảo, sụn viền, bao khớp và các cơ quanh khớp vai."),
      anatomy("ITcd7YelCjI", 23, "auto", "Sam Webster", "Large shoulder muscles", "Các cơ lớn vùng vai",
        WEBSTER, "Vị trí và chức năng của các cơ lớn vùng vai, tập trung vào việc chúng làm gì thay vì chi tiết thần kinh hay điểm bám."),
      anatomy("9RB5GxIvmVc", 19, "manual", "Kenhub", "Serratus anterior muscle: All you need to know", "Cơ răng trước",
        KENHUB, "Cơ răng trước giữ xương bả vai áp vào thành ngực và giúp nâng tay qua đầu."),
      anatomy("RaIt79pPfgE", 10, "auto", "AnatomyZone", "Rotator Cuff | 3D Anatomy Tutorial", "Nhóm cơ chóp xoay",
        AZ, "Bốn cơ chóp xoay (trên gai, dưới gai, tròn bé, dưới vai): nguyên ủy, bám tận, thần kinh chi phối và vai trò giữ vững khớp vai."),
      rehab("7qclKHXElEE", 9, "auto", "Physiotutors", "Rotator Cuff Related Shoulder Pain | Physiotherapy Guideline Review", "Đau vai liên quan chóp xoay — điểm qua hướng dẫn",
        PHYSIOTUTORS, "Tóm tắt hướng dẫn điều trị đau vai do chóp xoay (bệnh lý gân có hoặc không vôi hoá, rách bán phần hay toàn phần)."),
      rehab("QVRTZm3pI3Y", 29, "auto", "sportfisioswiss", "Jeremy Lewis - Rotator Cuff Related Shoulder Pain & the athlete", "Đau vai liên quan chóp xoay ở vận động viên",
        "Jeremy Lewis, nhà vật lý trị liệu và nhà nghiên cứu nổi tiếng về đau vai; bài trình bày tại hội nghị vật lý trị liệu thể thao Thuỵ Sĩ.",
        "Gợi ý xử trí đau vai liên quan chóp xoay ở người chơi thể thao."),
      rehab("rRPqliK7jzs", 17, "auto", "Mike Reinold", "How to Progressively Load the Rotator Cuff", "Tăng tải dần cho nhóm cơ chóp xoay",
        "Mike Reinold, nhà vật lý trị liệu, từng là trưởng bộ phận y tế thể thao của Boston Red Sox.",
        "Vì sao bài xoay ngoài với dây hay tạ nhẹ sớm chững lại, và cách lập trình để tiếp tục tăng tải cho chóp xoay."),
      rehab("6dS0HBp_0d8", 9, "auto", "Physiotutors", "Frozen Shoulders | Management Guideline", "Đông cứng khớp vai — hướng dẫn xử trí",
        PHYSIOTUTORS, "Hướng dẫn thực hành lâm sàng cho tình trạng đông cứng khớp vai."),
    ],
  },
  {
    id: "canh-tay-khuyu-ban-tay",
    group: "Cánh tay, khuỷu và bàn tay",
    videos: [
      anatomy("Os2zuEuGCIw", 8, "manual", "AnatomyZone", "Muscles of the Upper Arm - Anatomy Tutorial", "Cơ cánh tay",
        AZ, "Các cơ khoang trước và khoang sau cánh tay, thần kinh chi phối và chức năng."),
      anatomy("S1Jo3Asc68g", 10, "manual", "AnatomyZone", "Elbow Joint - 3D Anatomy Tutorial", "Khớp khuỷu",
        AZ, "Các đặc điểm giải phẫu của khớp khuỷu trên mô hình 3D."),
      anatomy("BjIab-huqgU", 16, "manual", "AnatomyZone", "Forearm Muscles Part 1 - Anterior (Flexor) Compartment", "Cơ cẳng tay — khoang trước (nhóm gấp)",
        AZ, "Các cơ khoang trước cẳng tay; phần 2 nói về khoang sau."),
      anatomy("7F4dHDwwvhQ", 15, "manual", "AnatomyZone", "Forearm Muscles Part 2 - Posterior (Extensor) Compartment", "Cơ cẳng tay — khoang sau (nhóm duỗi)",
        AZ, "Các cơ khoang sau cẳng tay, nối tiếp phần 1 về khoang trước."),
      anatomy("Q6s1eHmsd5w", 14, "manual", "AnatomyZone", "Muscles of the Hand - Anatomy Tutorial", "Cơ nội tại bàn tay",
        AZ, "Nguyên ủy, bám tận và thần kinh chi phối của các cơ nội tại bàn tay."),
      rehab("zhKePeTfj2w", 68, "auto", "Physiotutors", "Beyond Tennis Elbow - A Deep Dive into Lateral Elbow Tendinopathy | Leanne Bisset", "Bệnh lý gân khuỷu ngoài (tennis elbow) chuyên sâu",
        "Podcast Physiotutors với Leanne Bisset, nhà vật lý trị liệu cơ xương khớp, phó giáo sư Griffith University.",
        "Giải phẫu, chẩn đoán và xử trí bệnh lý gân vùng khuỷu ngoài."),
    ],
  },
  {
    id: "hong-dui-goi",
    group: "Hông, đùi và gối",
    videos: [
      anatomy("ZWcdMj8wRos", 9, "manual", "AnatomyZone", "Hip Joint - 3D Anatomy Tutorial", "Khớp hông",
        AZ, "Giải phẫu khớp hông trên mô hình 3D, nền tảng để hiểu gập, dạng và xoay hông."),
      anatomy("g5QshZM-XOA", 17, "manual", "Kenhub", "Muscles of the Hip and Thigh - Human Anatomy | Kenhub", "Cơ vùng hông và đùi (tổng quan)",
        KENHUB, "Các nhóm cơ vùng hông và đùi giúp khớp hông vững và vận động ở nhiều hướng; có bài kiểm tra trên Kenhub để tự ôn."),
      anatomy("RHJwCzzWqhE", 7, "manual", "AnatomyZone", "Muscles of the Gluteal Region - Part 1", "Cơ vùng mông — phần 1",
        AZ, "Phần đầu về các cơ vùng mông; nên xem liền với phần 2."),
      anatomy("cF0zy4ub1V4", 14, "manual", "AnatomyZone", "Muscles of the Gluteal Region - Part 2", "Cơ vùng mông — phần 2",
        AZ, "Phần tiếp theo về các cơ vùng mông."),
      anatomy("8trLEtQYDGw", 9, "manual", "AnatomyZone", "Muscles of the Thigh Part 1 - Anterior Compartment", "Cơ đùi — khoang trước",
        AZ, "Các cơ khoang trước đùi: thần kinh chi phối, chức năng và một số điểm về nguyên ủy, bám tận."),
      anatomy("MjPAPTJdxa8", 11, "manual", "AnatomyZone", "Muscles of the Thigh Part 2 - Medial Compartment", "Cơ đùi — khoang trong (nhóm khép)",
        AZ, "Các cơ khoang trong đùi: thần kinh chi phối, chức năng và một số điểm về nguyên ủy, bám tận."),
      anatomy("PAMWumkerRA", 7, "manual", "AnatomyZone", "Muscles of the Thigh Part 3 - Posterior Compartment", "Cơ đùi — khoang sau (nhóm cơ đùi sau)",
        AZ, "Các cơ khoang sau đùi: thần kinh chi phối, chức năng và một số điểm về nguyên ủy, bám tận."),
      anatomy("ve448qTT_-4", 7, "manual", "AnatomyZone", "Knee Joint - Part 1 - 3D Anatomy Tutorial", "Khớp gối — phần 1",
        AZ, "Phần mở đầu của chuỗi hai phần về khớp gối trên mô hình 3D."),
      anatomy("58g4nWqbHAc", 10, "manual", "AnatomyZone", "Knee Joint - Part 2 - 3D Anatomy Tutorial", "Khớp gối — phần 2",
        AZ, "Phần tiếp theo của chuỗi khớp gối 3D."),
      rehab("EWcjykqlyw4", 10, "auto", "Physiotutors", "How to treat Hip & Knee Osteoarthritis | Physiotherapy Guideline Review", "Thoái hoá khớp hông và gối — điểm qua hướng dẫn",
        PHYSIOTUTORS, "Thoái hoá khớp hông và gối có nhiều lựa chọn điều trị ngoài thay khớp; tóm tắt các khuyến nghị vật lý trị liệu."),
      rehab("DnwVPjleNuE", 6, "auto", "GLA:D Canada", "Good Life with osteoArthritis from Denmark, adapted for Canada", "Chương trình GLA:D cho thoái hoá khớp",
        "Kênh chính thức của GLA:D Canada.",
        "Chương trình 8 tuần gồm giáo dục và tập luyện thần kinh–cơ cho người thoái hoá khớp hông, gối, khởi nguồn từ Đan Mạch."),
      rehab("zbLMJngoU4o", 61, "auto", "The E3 Rehab Podcast", "Gluteal Tendinopathy / Greater Trochanteric Pain Syndrome w/ Alison Grimaldi", "Bệnh lý gân cơ mông / hội chứng đau mấu chuyển lớn",
        "Alison Grimaldi, nhà vật lý trị liệu và nhà nghiên cứu về bệnh lý gân cơ mông; kèm bài báo tham khảo trong mô tả.",
        "Các ngộ nhận thường gặp, chẩn đoán phân biệt và lựa chọn xử trí."),
      rehab("VcjBfeeI5LQ", 5, "auto", "Physiotutors", "How to manage hamstring strains | 2022 Guideline", "Xử trí căng/rách cơ đùi sau — hướng dẫn 2022",
        PHYSIOTUTORS, "Tóm tắt hướng dẫn năm 2022 về xử trí tổn thương cơ đùi sau."),
      rehab("I10l-ANhHiE", 56, "auto", "Physiotutors", "Patellofemoral Pain Syndrome Masterclass | Claire Robertson", "Chuyên đề đau bánh chè–đùi (PFPS)",
        "Podcast Physiotutors với khách mời Claire Robertson, nhà vật lý trị liệu chuyên về đau bánh chè–đùi.",
        "Buổi trò chuyện chuyên sâu về đau bánh chè–đùi; ghi chú và bản ghi lời có trên trang Physiotutors."),
      rehab("Czx6LUnG1cs", 30, "auto", "E3 Rehab", "Anterior Cruciate Ligament (ACL) Rehab: Education, Exercises, and Mistakes to Avoid", "Phục hồi dây chằng chéo trước (ACL)",
        "E3 Rehab: kênh phục hồi chức năng do nhà vật lý trị liệu thực hiện.",
        "Toàn bộ tiến trình phục hồi ACL, dù đã mổ tái tạo, đang chờ mổ hay điều trị không phẫu thuật."),
    ],
  },
  {
    id: "cang-chan-co-chan-ban-chan",
    group: "Cẳng chân, cổ chân và bàn chân",
    videos: [
      anatomy("F1J0HbV2n5s", 17, "manual", "AnatomyZone", "Muscles of the Leg - Part 1 - Posterior Compartment", "Cơ cẳng chân — khoang sau",
        AZ, "Các cơ khoang sau cẳng chân."),
      anatomy("83_ctEOFkhM", 16, "manual", "AnatomyZone", "Muscles of the Leg - Part 2 - Anterior and Lateral Compartments", "Cơ cẳng chân — khoang trước và khoang ngoài",
        AZ, "Các cơ khoang trước và khoang ngoài cẳng chân."),
      anatomy("lPLdoFQlZXQ", 7, "manual", "AnatomyZone", "Ankle Joint - 3D Anatomy Tutorial", "Khớp cổ chân",
        AZ, "Giải phẫu khớp cổ chân trên mô hình 3D."),
      anatomy("ocUiJYXebHs", 5, "manual", "AnatomyZone", "Muscles of the Foot Part 1 - 3D Anatomy Tutorial", "Cơ bàn chân — phần 1 (mu chân)",
        AZ, "Giới thiệu các cơ nội tại bàn chân và nhóm cơ mu chân."),
      anatomy("aOBHTkSamWw", 19, "manual", "AnatomyZone", "Muscles of the Foot Part 2 - 3D Anatomy Tutorial", "Cơ bàn chân — phần 2 (gan chân)",
        AZ, "Nhóm cơ gan chân, nối tiếp phần 1."),
      rehab("hPZOsFXY8YY", 64, "auto", "Health & High Performance", "Achilles Tendinopathy: What Actually Matters (Pete Malliaras)", "Bệnh lý gân gót: điều gì thực sự quan trọng",
        "Peter Malliaras, nhà vật lý trị liệu và nhà nghiên cứu về gân.",
        "Bệnh lý gân gót, chấn thương thường gặp và khó xử trí ở người chạy bộ."),
      rehab("jd8YGBCXkrY", 9, "manual", "Physiotutors", "Ankle Sprain Rehab Exercises | Mobilisation, Jumps, Stability", "Bài tập phục hồi bong gân cổ chân",
        PHYSIOTUTORS, "Bài tập phục hồi bong gân cổ chân theo tiến trình: vận động khớp, độ vững và bật nhảy."),
      rehab("AmQGzzAKyeY", 4, "manual", "Physiotutors", "Chronic Ankle Sprains Guideline Recommendations | SYNOPSIS", "Bong gân cổ chân mạn tính — khuyến nghị",
        PHYSIOTUTORS, "Tóm tắt khuyến nghị của hướng dẫn lâm sàng cho bong gân cổ chân tái diễn, mạn tính."),
    ],
  },
];

export const KIND_VI = { anatomy: "Giải phẫu", rehab: "Đau và phục hồi" } as const;

const MARKS = /[\u0300-\u036f]/g;
const lower = (text: string) => text.toLowerCase().normalize("NFC");
const plain = (text: string) => lower(text).normalize("NFD").replace(MARKS, "").replace(/đ/g, "d");
/**
 * Groups holding only the videos that have every word of the query at the start of a word. A word typed with
 * Vietnamese marks must match them ("cơ" is not "cổ"); a word typed without marks matches either way.
 * The group and the kind count too ("đau gối"), but videos that say it in their own words come first.
 */
export function searchLibrary(query: string): readonly LibraryGroup[] {
  const words = lower(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!words.length) return VIDEO_LIBRARY;
  const has = (source: string) => {
    const text = lower(source).split(/[^\p{L}\p{N}]+/u);
    const bare = text.map(plain);
    return words.every((word) => (plain(word) === word ? bare : text).some((t) => t.startsWith(word)));
  };
  return VIDEO_LIBRARY.map((group) => {
    const own = (v: LibraryVideo) => `${v.titleVi} ${v.title} ${v.summary} ${v.channel}`;
    const direct = group.videos.filter((v) => has(own(v)));
    const related = group.videos.filter((v) => !direct.includes(v) && has(`${own(v)} ${group.group} ${KIND_VI[v.kind]}`));
    return { ...group, videos: [...direct, ...related] };
  }).filter((group) => group.videos.length);
}

/** Where each video was left, in seconds, and when (ms). */
export type WatchProgress = Record<string, { at: number; when: number }>;
/** Records a position. The first seconds are not worth resuming, and a video watched to its end is taken off. */
export function withProgress(all: WatchProgress, id: string, at: number, length: number, when: number): WatchProgress {
  if (at < 15) return all;
  const next = { ...all, [id]: { at: Math.floor(at), when } };
  if (length && length - at < Math.max(15, length * 0.03)) delete next[id];
  return next;
}
