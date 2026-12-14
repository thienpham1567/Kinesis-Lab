import { HANDBOOK } from "./movement-handbook";
import { ROM_MOVEMENTS } from "./rom-norms";
import { MOVEMENT_SOURCES } from "./movement-sources";
import type { EvidenceRecord, EvidenceSource } from "./evidence-types";
const source = (title: string, url: string, access: string): EvidenceSource => ({title,url,access,checkedAt:"2026-10-19"});
const record = (sources: EvidenceSource[], supportedClaims: string[], limitations: string[] = []): EvidenceRecord => ({sources,supportedClaims,limitations:[...limitations,"Nguồn hỗ trợ phạm vi được ghi trong từng mục; ví dụ của app không tự trở thành phép đo, chẩn đoán hoặc phác đồ cá nhân."],reviewedBy:null,status:"limited"});
export const HANDBOOK_EVIDENCE: Record<string, EvidenceRecord> = Object.fromEntries(HANDBOOK.map(topic => [topic.id, {
  sources: topic.sources.map(({title,url,access,checkedAt}) => ({title,url,access,checkedAt})),
  supportedClaims: topic.keyPoints.map(point => {
    const refs = (point.sourceIds ?? []).map(id => topic.sources.findIndex(s => s.id === id) + 1);
    return `${refs.length ? `[${refs.join(',')}]` : '[Quy ước của app]'} ${point.title}: ${point.text}`;
  }),
  limitations: [
    'Nguồn chỉ hỗ trợ nội dung và quần thể được chỉ rõ; xem phạm vi đọc và ngày kiểm tra của từng nguồn.',
    'Ví dụ/cue và cách ghi chép của app không tự trở thành test chẩn đoán, dự báo nguy cơ hay phác đồ điều trị cá nhân.',
    ...(topic.id === 'rom' ? ['CDC là ROM thụ động, JTSS là chủ động. Số trung bình và CI của trung bình không phải ngưỡng chẩn đoán. Không chuyển sai số của một app/quy trình sang form nhập số.'] : []),
    ...(topic.id === 'control' ? ['Ưu thế hướng chú ý ngoài còn tranh luận về thiên lệch công bố. Cochrane 2016 tìm kiếm đến 04/2015; WHO quick guide không xác nhận từng cue của app.'] : []),
    ...(topic.id === 'symmetry' ? ['Không dùng LSI hay một tỷ lệ chung để cấp phép trở lại thể thao.'] : []),
    ...(topic.id === 'patterns' ? ['Các nhóm mẫu là quy ước huấn luyện. Hình nghiên cứu là điều kiện đo ở người khỏe, không phải tư thế an toàn phổ quát.'] : []),
    ...(topic.id === 'posture' ? ['Quan sát tư thế và đáp ứng khi đổi nhiệm vụ chỉ phục vụ mô tả/huấn luyện. Không suy nguyên nhân đau, mất cân bằng cơ hay tiên lượng chấn thương từ ảnh hoặc sơ đồ.'] : []),
  ],
  reviewedBy: null,
  status: 'limited',
}]));
export const ROM_EVIDENCE: Record<string, EvidenceRecord> = Object.fromEntries(ROM_MOVEMENTS.map(m => [m.id, record(
  (typeof m.means === 'number' ? [MOVEMENT_SOURCES.jtss] : [MOVEMENT_SOURCES.cdc, MOVEMENT_SOURCES.soucie, MOVEMENT_SOURCES.cdcProtocol]).map(({title,url,access,checkedAt}) => ({title,url,access,checkedAt})),
  [typeof m.means === 'number'
    ? 'Giá trị tham chiếu ROM chủ động của mẫu 18–29 tuổi. Nghiêng/xoay cổ dùng số đại diện làm tròn từ số hai bên, không phải trung bình gộp do tác giả báo cáo.'
    : 'Giá trị chép từ bảng ROM thụ động CDC cho đúng động tác, tuổi và giới; CI của trung bình không phải khoảng bình thường cá nhân.',
   'App hiển thị mức thay đổi thô; không suy cải thiện hay độ tin cậy từ danh mục dụng cụ.'],
  ['Trung bình không là ranh giới bệnh hoặc mục tiêu điều trị. Cần khớp loại đo chủ động/thụ động, quy trình và quần thể.',
   'MDC của nghiên cứu gối i-Goni v1.1 (OA/sau thay khớp) không áp dụng tự động cho form hiện tại.']
)]));
export const SCREENING_EVIDENCE = record([
  source("CSEP · Pre-screening / Get Active Questionnaire","https://csep.ca/2021/01/20/pre-screening-for-physical-activity/","Hướng dẫn công khai; liên kết công cụ chính thức, không sao chép bản dịch"),
  source("NHS · Chest pain","https://www.nhs.uk/symptoms/chest-pain/","Dấu hiệu cần trợ giúp khẩn"),
  source("NICE NG59 · Recommendations","https://www.nice.org.uk/guidance/ng59/chapter/Recommendations","Khuyến cáo 1.1.1 và 1.2.1–1.2.2: chẩn đoán phân biệt, hoạt động và tập cá thể hóa"),
  {title:"Riebe et al. 2015 · Updating ACSM's Recommendations for Exercise Preparticipation Health Screening (MSSE 47:2473–9)",url:"https://doi.org/10.1249/MSS.0000000000000664",checkedAt:"2026-12-14",access:"Thuật toán và chú thích dấu hiệu/triệu chứng đọc qua bản in lại của ACE (GETP 10) và slide ACSM trong rà soát 14/12 (reports/content-review-2026-12-14/07-safety-evidence.md); chưa đọc toàn văn bài báo"},
  {title:"PAR-Q+ 2025",url:"https://southlake.ca/wp-content/uploads/2025/02/PARQPlus2025-Form-fillable.pdf",checkedAt:"2026-12-14",access:"Trang 1, mục hoãn tăng vận động khi mang thai, đọc trong rà soát 14/12; không sao chép hoặc dịch biểu mẫu"},
  {title:"NHS · Exercise in pregnancy",url:"https://www.nhs.uk/pregnancy/keeping-well/exercise/",checkedAt:"2026-12-14",access:"Toàn trang hướng dẫn công khai (cập nhật 24/09/2026): trao đổi nữ hộ sinh, không bắt đầu môn mạnh mới, tránh nguy cơ ngã/va chạm bụng, dừng khi khó chịu"},
],["[CSEP] Trả lời có cần xem xét thêm theo triệu chứng; không tự động cấm mọi hoạt động hoặc cấp phép từ câu trả lời không.","[NHS] Đau ngực có dấu hiệu cấp cứu cần trợ giúp ngay.","[NICE] Tên bệnh cột sống không tạo danh sách bài cấm chung.","[ACSM] Dấu hiệu/triệu chứng gợi ý bệnh tim mạch, chuyển hóa hoặc thận → ngừng tập và cần bác sĩ cho phép; bệnh đã biết ở người chưa tập đều → nên có ý kiến bác sĩ trước khi bắt đầu.","[PAR-Q+, NHS] Đang mang thai: trao đổi với người chăm sóc sản khoa trước khi tăng vận động."],["Các câu của app là bảng kiểm tự xây dựng, chưa thẩm định; không phải PAR-Q+ chính thức hoặc bản dịch được xác thực.","Khớp từ khóa chỉ tạo nhắc nhở, không phân tầng nguy cơ đã được kiểm định."]);
export const MEDICATION_EVIDENCE = record([
  source("ADA 2016 · Physical Activity/Exercise and Diabetes","https://doi.org/10.2337/dc16-1728","Tuyên bố và bảng thuốc: insulin/secretagogues, metformin và SGLT2"),
  source("AHA · Beta-blocker and exercise","https://www.heart.org/en/health-topics/consumer-healthcare/medication-information/how-do-beta-blocker-drugs-affect-exercise","Hướng dẫn công khai về HR, stress test và nỗ lực cảm nhận"),
  source("NHS · Anticoagulants","https://www.nhs.uk/medicines/anticoagulants/","Tổng quan nhóm thuốc và nguy cơ chảy máu"),
  source("NHS · Clopidogrel","https://www.nhs.uk/medicines/clopidogrel/","Hồ sơ thuốc kháng tiểu cầu"),
  source("NHS · Statins","https://www.nhs.uk/medicines/statins/","Hướng dẫn công khai: triệu chứng cơ và trao đổi bác sĩ"),
],["[ADA] Nguy cơ hạ glucose do tập phụ thuộc nhóm thuốc và phối hợp; không gán metformin/SGLT2 đơn độc cùng nguy cơ với insulin.","[AHA] Mục tiêu HR có thể được bác sĩ cá thể hóa; RPE/talk test là lựa chọn theo dõi khi thích hợp.","[NHS] Kháng tiểu cầu và chống đông là các nhóm khác; nhắc nguy cơ chảy máu không thay thế đối chiếu đơn thuốc."],["Không phải danh mục tương tác thuốc đầy đủ. Không tự thay liều/ngừng thuốc; cần xác nhận đơn hiện tại với bác sĩ/dược sĩ."]);
export const LAB_EVIDENCE = record([source("MedlinePlus · How to Understand Your Lab Results","https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/","Toàn trang hướng dẫn: khoảng tham chiếu, đơn vị, giới hạn và yếu tố ảnh hưởng")],
  ["[MedlinePlus] Diễn giải phụ thuộc khoảng tham chiếu trên phiếu, đơn vị và bối cảnh. Trong/ngoài khoảng không tự xác định khỏe/bệnh.","App chép dữ liệu và giữ cờ unknown khi phiếu không ghi cờ. Bản nháp phải được người dùng đối chiếu và xác nhận trước khi lưu."],
  ["Vision có thể đọc sai; xác nhận chỉ có nghĩa người dùng đã đối chiếu bản chép, không phải bác sĩ đã diễn giải. Không tự kê bổ sung hoặc kết luận bệnh.","Các nhận định AI cũ trong hồ sơ chưa được rà soát lại và không được dùng như kết luận y tế."]);
export const ASSISTANT_EVIDENCE = record([...SCREENING_EVIDENCE.sources.slice(0,2), ...LAB_EVIDENCE.sources],
  ["Trợ lý được cung cấp nguồn theo chủ đề và giới hạn truy cập; yêu cầu trích dẫn nguồn thực sự có trong ngữ cảnh.","Không sinh phác đồ trigger point từ vùng đau hoặc coi bản đồ/mesh là đo lường cá nhân."],
  ["Đây là chính sách xử lý của app, không là nghiên cứu xác nhận chất lượng đầu ra AI. Prompt không bảo đảm mô hình tuân thủ; từng câu trả lời cần kiểm tra.","Không gọi một kết quả PubMed hoặc tệp tải lên là nội dung đã được app/chuyên gia thẩm định."]);
