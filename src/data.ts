import { driveFolder } from './storage';

export type Ch = 1 | 2 | 3;
export interface FrameCfg {
  id: string;
  ch: Ch;
  sec: string;
  n: number;
  fig: string;
  aspect: 'p' | 'l' | 's' | 't' | 'w';
  caption: string;
  place: string;
  date: string;
}
export interface SectionCfg {
  id: string;
  ch: Ch;
  no: number;
  title: string;
  mech: string;
  note: string;
  drive: string;
  frames: FrameCfg[];
}

const S: [Ch, string, string, string, string, string[]][] = [
  [1, 'Dấu mốc khởi nguồn (Việt-Ba B → Hoàng Văn Thụ)', 'Hồ sơ bàn lưu trữ', 'Bóc từng lớp giấy cắt trên mặt bàn lưu trữ để chạm tới dấu mốc 1967 nằm sâu bên dưới.', 'lpslpwsl', [
    'Quyết định thành lập trường cấp III Việt-Ba B|Lưu trữ 1967|1967', 'Lớp học đầu tiên dưới mái tranh sơ tán|Khu sơ tán|1967', 'Tấm biển tên trường kẻ tay|Cổng trường cũ|1968', 'Giờ học bên miệng hầm trú ẩn|Sân trường|1968', 'Sổ điểm danh khóa đầu tiên|Văn phòng|1968', 'Chiếc trống trường đầu tiên|Hiên lớp|1969', 'Dấu mốc mang tên Hoàng Văn Thụ|Hội trường|Tư liệu', 'Ảnh tập thể khóa I|Bậc thềm|1970']],
  [1, 'Những người đặt nền móng', 'Dải phim 35mm & thấu kính', 'Cuộn phim trôi qua thấu kính — chỉ khung hình nằm dưới tiêu điểm mới hiện rõ chân dung người khai mở.', 'llllllll', [
    'Thầy Hiệu trưởng đầu tiên|Người dựng mái trường từ hai bàn tay trắng|1967', 'Cô giáo Ngữ văn khóa đầu|Giữ lửa chữ nghĩa giữa thời sơ tán|1967', 'Thầy dạy Toán thời bom đạn|Bảng đen kê trên gốc cây|1968', 'Ban Giám hiệu thập niên 70|Định hình nền nếp nhà trường|197x', 'Cô phụ trách thư viện|Gom từng cuốn sách cho học trò|197x', 'Thầy phụ trách Đoàn|Người thắp phong trào|197x', 'Bác bảo vệ giữ trống trường|Nhịp trống của mọi thế hệ|198x', 'Tập thể giáo viên sáng lập|Những người đặt viên gạch đầu|1967']],
  [1, 'Postcard gửi về Nơi khởi nguồn', 'Bưu thiếp gấp ba & con dấu 1967', 'Mỗi tấm bưu thiếp gấp ba mở dần theo nếp giấy rồi được đóng dấu bưu điện 1967.', 'pppppppp', [
    'Gửi thầy cô những năm sơ tán|Hà Nội → Việt-Ba B|1967', 'Gửi mái trường tranh tre|Khóa 1970|1970', 'Gửi người bạn cùng bàn năm ấy|Khóa 1975|1975', 'Gửi tiếng trống sáng thứ Hai|Khóa 1980|1980', 'Gửi hàng phượng cổng trường|Khóa 1985|1985', 'Gửi cô chủ nhiệm đầu tiên|Khóa 1990|1990', 'Gửi lớp học không còn nữa|Khóa 1995|1995', 'Gửi nơi mọi hành trình bắt đầu|Khóa 2000|2000']],
  [1, 'Địa điểm trường & Tư liệu 1967', 'Bản đồ hành trình địa điểm', 'Ống kính lướt trên tấm bản đồ di chuyển địa điểm trường, dừng ở từng dấu mốc để tư liệu bật lên khỏi trang giấy.', 'lpslplsp', [
    'Điểm sơ tán đầu tiên|Địa điểm 01|1967', 'Lớp học tạm trong nhà dân|Địa điểm 02|1968', 'Khu nhà cấp bốn|Địa điểm 03|197x', 'Trụ sở thập niên 80|Địa điểm 04|198x', 'Dãy nhà hai tầng đầu tiên|Địa điểm 05|199x', 'Thư viện cũ|Địa điểm 06|199x', 'Khuôn viên mở rộng|Địa điểm 07|200x', 'Cổng trường hôm nay|Địa điểm 08|2027']],
  [1, 'Video Mạch nguồn kí ức & Hiện vật', 'Tủ phiếu phòng truyền thống', 'Ngăn tủ phiếu thư viện mở ra thành hình quạt — mỗi phiếu là một hiện vật của mạch nguồn kí ức.', 'pppppppp', [
    'Video tư liệu: Mạch nguồn kí ức|Phòng truyền thống|Video', 'Huy hiệu trường thập niên 70|Hiện vật 01|197x', 'Học bạ giấy ố vàng|Hiện vật 02|197x', 'Phiếu mượn sách thư viện|Hiện vật 03|198x', 'Giấy khen viết tay|Hiện vật 04|198x', 'Bút máy & lọ mực tím|Hiện vật 05|198x', 'Chiếc cặp sách cũ|Hiện vật 06|199x', 'Lá thư tay gửi trường|Hiện vật 07|199x']],
  [2, 'Sáu mươi năm phát triển', 'Trục thời gian 1967 → 2027', 'Trục thời gian 1967 → 2027 tự vẽ theo nhịp cuộn; khung ảnh tư liệu ghim cố định để từng thập niên phát triển hiện ra rõ nét.', 'wwwwwwww', [
    'Mái tranh thời sơ tán|Thập niên 60|1967', 'Những dãy nhà cấp bốn|Thập niên 70|1977', 'Phòng học kiên cố đầu tiên|Thập niên 80|1987', 'Khu nhà hai tầng|Thập niên 90|1997', 'Phòng thí nghiệm & thư viện mới|Thập niên 2000|2007', 'Nhà đa năng|Thập niên 2010|2017', 'Lớp học thông minh|Thập niên 2020|2022', 'Mái trường 60 năm|Kỷ niệm|2027']],
  [2, 'Vững nền tảng — Chi bộ · Công đoàn · Đoàn TN', 'Ba dải trụ cột nhà trường', 'Ba dải biên tập đan cài: Chi bộ Đảng, Công đoàn, Đoàn Thanh niên — nghiêng theo nhịp cuộn, đứng thẳng khi người đọc dừng lại.', 'llllllll', [
    'Chi bộ Đảng — Hội nghị nhiệm kỳ|Chi bộ|Tư liệu', 'Chi bộ Đảng — Kết nạp đảng viên mới|Chi bộ|Tư liệu', 'Chi bộ Đảng — Định hướng phát triển|Chi bộ|Tư liệu', 'Công đoàn — Ngày hội nhà giáo|Công đoàn|20.11', 'Công đoàn — Chăm lo đời sống|Công đoàn|Tư liệu', 'Công đoàn — Hội thao giáo viên|Công đoàn|Tư liệu', 'Đoàn TN — Hội trại 26/3|Đoàn trường|26.03', 'Đoàn TN — Mùa hè tình nguyện|Đoàn trường|Tư liệu']],
  [2, 'Những mái nhà chuyên môn', 'Kệ hồ sơ tám tổ chuyên môn', 'Tám gáy hồ sơ đứng trên kệ; tổ nào đến lượt sẽ xoay ra phía trước thành trang trưng bày.', 'llllllll', [
    'Tổ Toán|Mái nhà chuyên môn 01|Tổ CM', 'Tổ Ngữ văn|Mái nhà chuyên môn 02|Tổ CM', 'Tổ Ngoại ngữ|Mái nhà chuyên môn 03|Tổ CM', 'Tổ Vật lý|Mái nhà chuyên môn 04|Tổ CM', 'Tổ Hóa học|Mái nhà chuyên môn 05|Tổ CM', 'Tổ Sinh học|Mái nhà chuyên môn 06|Tổ CM', 'Tổ Sử – Địa – GDKT&PL|Mái nhà chuyên môn 07|Tổ CM', 'Tổ Tin – Công nghệ – GDTC|Mái nhà chuyên môn 08|Tổ CM']],
  [2, 'Bức tường Thanh xuân & Người giữ lửa', 'Bức tường sáu thập kỷ', 'Máy quay lướt dọc bức tường sáu thập kỷ; đèn chiếu dõi theo từng chu kỳ 10 năm.', 'pslpslps', [
    'Khóa đầu tiên|1967 – 1977|1967', 'Người giữ lửa thời sơ tán|1967 – 1977|1972', 'Thế hệ dựng xây|1977 – 1987|1980', 'Thế hệ đổi mới|1987 – 1997|1990', 'Những lứa học trò cuối thế kỷ|1997 – 2007|2000', 'Người giữ lửa hôm nay|2007 – 2017|2010', 'Thế hệ số|2017 – 2027|2020', 'Khóa kỷ niệm 60 năm|2017 – 2027|2027']],
  [2, 'Trở về mái trường xưa', 'Cổng chữ tri ân cựu học sinh', 'Những con chữ khổng lồ mở thành cánh cổng — bên trong là chân dung, thơ, tranh và lời tri ân của cựu học sinh.', 'pplpplpl', [
    'Chân dung cựu học sinh khóa đầu|Trở về|Cựu HS', 'Lá thư gửi thầy chủ nhiệm|Trở về|Cựu HS', 'Buổi họp lớp sau 30 năm|Trở về|Cựu HS', 'Bài thơ "Mái trường xưa"|Thanh xuân|Thơ', 'Bức tranh sân trường mùa phượng|Thanh xuân|Hội họa', 'Video tri ân của cựu học sinh|Thanh xuân|Video', 'Cựu học sinh trao học bổng|60 năm|Tri ân', 'Lời hẹn ngày hội trường 60 năm|60 năm|2027']],
  [3, 'Diện mạo Hoàng Văn Thụ hôm nay', 'Hành lang không gian chiều sâu', 'Những khung kính bay dọc hành lang chiều sâu, sắc nét khi đi qua mặt phẳng tiêu cự xanh.', 'llllllll', [
    'Cổng trường buổi sớm|Diện mạo 01|2026', 'Khu lớp học chính|Diện mạo 02|2026', 'Thư viện số|Diện mạo 03|2026', 'Phòng thí nghiệm STEM|Diện mạo 04|2026', 'Nhà đa năng|Diện mạo 05|2026', 'Sân trường giờ ra chơi|Diện mạo 06|2026', 'Phòng truyền thống|Diện mạo 07|2026', 'Toàn cảnh khuôn viên|Diện mạo 08|2027']],
  [3, 'Đổi mới để phát triển', 'Quỹ đạo giáo dục hiện đại', 'Các đổi mới dạy học quay trên quỹ đạo elip nghiêng, quay mặt về người xem khi lên đỉnh.', 'pppppppp', [
    'Chuyển đổi số trong dạy học|Quỹ đạo 01|2024', 'Giáo dục STEM|Quỹ đạo 02|2024', 'Lớp học đảo ngược|Quỹ đạo 03|2025', 'Học liệu số|Quỹ đạo 04|2025', 'Câu lạc bộ khoa học|Quỹ đạo 05|2025', 'Dạy học theo dự án|Quỹ đạo 06|2026', 'Trải nghiệm hướng nghiệp|Quỹ đạo 07|2026', 'Hợp tác quốc tế|Quỹ đạo 08|2026']],
  [3, 'Bồi dưỡng học sinh giỏi', 'Bậc thang chinh phục đỉnh cao', 'Chinh phục những đỉnh cao: từng bậc thang học trò bước lên, mỗi bậc mở ra qua một khe lăng kính.', 'pspspsps', [
    'Đội tuyển cấp trường|Bậc 01|Tư liệu', 'Giải cấp Thành phố|Bậc 02|Tư liệu', 'Huy chương Olympic|Bậc 03|Tư liệu', 'Giải học sinh giỏi Quốc gia|Bậc 04|Tư liệu', 'Nghiên cứu khoa học kỹ thuật|Bậc 05|Tư liệu', 'Thủ khoa các kỳ thi|Bậc 06|Tư liệu', 'Học bổng du học|Bậc 07|Tư liệu', 'Đỉnh cao mới|Bậc 08|2027']],
  [3, 'Người đương thời & Phóng sự Khát vọng', 'Rạp chiếu đa màn hình 2027', 'Màn chiếu kính mờ ở trung tâm cho phóng sự 3–5 phút, hai dòng chân dung người đương thời trôi ngược chiều hai bên.', 'wpppppppp'.slice(0, 8), [
    'Phóng sự "Khát vọng" (3–5 phút)|Màn chiếu trung tâm|2027', 'Phỏng vấn: Thầy Hiệu trưởng|Người đương thời|2026', 'Phỏng vấn: Giáo viên trẻ|Người đương thời|2026', 'Phỏng vấn: Bí thư Đoàn|Người đương thời|2026', 'Phỏng vấn: Học sinh tiêu biểu|Người đương thời|2026', 'Phỏng vấn: Phụ huynh|Người đương thời|2026', 'Phỏng vấn: Cựu học sinh|Người đương thời|2026', 'Phỏng vấn: Nhân viên nhà trường|Người đương thời|2026']],
  [3, 'Postcard Khát vọng & Phần kết', 'Đường chân trời & chòm sao', 'Những bưu thiếp tương lai hạ xuống một đường chân trời sáng, nối nhau thành chòm sao 1967 → 2027 → Tương lai.', 'tttttttt', [
    'Khát vọng: Nhà khoa học|Postcard 01|Tương lai', 'Khát vọng: Kiến trúc sư|Postcard 02|Tương lai', 'Khát vọng: Bác sĩ|Postcard 03|Tương lai', 'Khát vọng: Nhà giáo|Postcard 04|Tương lai', 'Khát vọng: Doanh nhân|Postcard 05|Tương lai', 'Khát vọng: Nghệ sĩ|Postcard 06|Tương lai', 'Khát vọng: Kỹ sư|Postcard 07|Tương lai', 'Khát vọng: Trở về trường|Postcard 08|Tương lai']],
];

export const CHAPTERS = [
  {
    ch: 1 as Ch,
    roman: 'I',
    name: 'Khởi nguồn',
    year: '1967',
    span: '01 — 05',
    label: 'KÝ ỨC NGUYÊN BẢN · TỪ VIỆT-BA B',
    summary: 'Những dấu mốc đầu tiên dưới mái trường tranh sơ tán, chân dung thầy cô khai mở và hiện vật phòng truyền thống.',
  },
  {
    ch: 2 as Ch,
    roman: 'II',
    name: 'Thanh Xuân & Dấu Ấn',
    year: '1967 → 2027',
    span: '06 — 10',
    label: 'BIÊN NIÊN SỬ SÁU THẬP KỶ TIẾP NỐI',
    summary: 'Sáu mươi năm trưởng thành qua từng dãy lớp, ba trụ cột tổ chức, tám tổ chuyên môn và những thế hệ trở về.',
  },
  {
    ch: 3 as Ch,
    roman: 'III',
    name: 'Hướng Tới 2027',
    year: '2027 →',
    span: '11 — 15',
    label: 'BÌNH MINH HIỆN ĐẠI · VƯƠN XA TƯƠNG LAI',
    summary: 'Diện mạo hiện đại, đổi mới giáo dục STEM, đỉnh cao học thuật và khát vọng vươn xa của thế hệ Hoàng Văn Thụ.',
  },
];

let chSec = [0, 0, 0, 0];
export const SECTIONS: SectionCfg[] = S.map(([ch, title, mech, note, aspects, items], i) => {
  const no = i + 1;
  const id = `s${String(no).padStart(2, '0')}`;
  chSec[ch]++;
  return {
    id, ch, no, title, mech, note,
    drive: driveFolder(ch, chSec[ch]),
    frames: items.map((it, k) => {
      const [caption, place, date] = it.split('|');
      const p2 = String(k + 1).padStart(2, '0');
      const fig = ch === 1 ? `FIG. ${p2}` : ch === 2 ? `FIG ${no}.${p2}` : `NODE // ${no}.${p2}`;
      return { id: `${id}-${p2}`, ch, sec: id, n: k + 1, fig, aspect: aspects[k] as FrameCfg['aspect'], caption, place, date };
    }),
  };
});
export const FRAMES = SECTIONS.flatMap((s) => s.frames);
export const FRAME = new Map(FRAMES.map((f) => [f.id, f]));
export const SECTION = new Map(SECTIONS.map((s) => [s.id, s]));
