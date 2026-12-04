import type { Pet } from './types';

/*
 * Màu và khoảng cách dùng chung — lấy trực tiếp từ logo LostPets.
 *
 * Đây là NGUỒN DUY NHẤT của màu trong app. scripts/make-global-css.js đọc file
 * này sinh ra global.css, rồi tailwind.config.js đọc ngược tên màu từ đó — nên
 * thêm một màu chỉ cần sửa ở đây rồi chạy `npm run make:css`.
 *
 * Trước khi có NativeWind, file này thay hẳn vai trò của tailwind.config.js vì
 * React Native không viết được className. Nay viết được rồi, nhưng file này
 * vẫn đứng đầu chuỗi: lớp tiện ích lấy màu TỪ ĐÂY chứ không khai riêng.
 *
 * File này chỉ chứa DỮ LIỆU màu, không biết người dùng đang chọn chế độ nào.
 * Việc đó do context/theme.js lo.
 */

/*
 * Màu rút từ logo. Logo chia đôi: nửa chó màu cam, nửa mèo màu xanh ngọc —
 * trùng đúng với hai loại tin của app, nên dùng luôn cặp màu đó cho nhãn
 * "Bị mất" / "Tìm thấy". Người dùng nhìn nhãn là liên tưởng ngay tới logo.
 *
 * Bốn màu thương hiệu này GIỮ NGUYÊN ở cả hai chế độ: logo không đổi màu theo
 * nền, nên nhãn trạng thái cũng không nên đổi.
 */
const brand = {
  orange: '#E8912E', // nửa chó
  orangeDark: '#C9741A',
  teal: '#2FA3A8', // vòng tròn + nửa mèo
  tealDark: '#1F8A8F',
  navy: '#1F5C7A', // viền mèo và chữ "LostPets"
  sky: '#70C0D0',
  cream: '#FFE9B8',
};

export const lightColors = {
  ...brand,

  // Màu hành động chính: nút Đăng, nút Lưu, nút tròn nổi.
  // Chọn navy vì nó đứng giữa hai nửa cam/xanh của logo, không giành màu với
  // nhãn trạng thái, và nhìn chắc chắn hơn khi đặt trên nền trắng.
  primary: brand.navy,
  primaryDark: '#164760',
  onPrimary: '#FFFFFF', // chữ nằm TRÊN nền primary

  /*
   * NỀN NÚT ĐẶC — màu be, lấy đúng ba mã của web.
   *
   * Tách hẳn khỏi `primary` chứ không đổi `primary` thành be, vì trên app
   * `primary` gánh HAI vai: nền nút (25 chỗ) và màu CHỮ cho liên kết (12
   * chỗ). Be làm màu chữ trên nền sáng chỉ được 1,55:1 — đổi thẳng là 12
   * chỗ kia thành không đọc nổi. Web cũng tách y như vậy: `action` be lo
   * nền nút, `primary` navy vẫn lo chữ liên kết và chip lọc đang chọn.
   *
   * VIỀN LÀ THỨ VẼ RA HÌNH NÚT, không phải trang trí. Be sáng gần bằng
   * nền nên tự nó không bao giờ qua nổi ngưỡng 3:1 cho đường bao: 1,44:1
   * trên nền trang, 1,55:1 trên nền thẻ. Bỏ viền đi là nút tan vào nền.
   * Nâu #A05C0E được 4,67:1 trên nền trang nên đường bao rõ hẳn.
   *
   * Chữ mực đậm trên nền be được 9,60:1 — rộng rãi.
   */
  action: '#E3CDA8',
  actionBorder: '#A45E0F', // 4,67:1 trên nền trang, 3,24:1 trên nền nút
  onAction: '#16293A',

  /*
   * Màu CHỮ trên nhãn trạng thái.
   *
   * Trước đây là trắng cho cả ba nhãn. Đo ra thì chữ trắng trên nền cam chỉ
   * được 2.46:1, trên nền xanh ngọc 3.03:1 — dưới xa ngưỡng 4.5:1.
   *
   * Cách sửa: GIỮ NGUYÊN màu nền lấy từ logo, chỉ đổi chữ sang màu mực đậm.
   * Màu thương hiệu không suy suyển mà chữ vẫn đọc được:
   *   trên cam        6.03:1
   *   trên xanh ngọc  4.90:1
   *
   * Riêng nhãn "Đã đoàn tụ" phải tách riêng, vì nền của nó KHÁC NHAU giữa hai
   * chế độ: nền navy đậm (chế độ sáng) cần chữ trắng, nền xanh nhạt (chế độ
   * tối) cần chữ đậm. Một màu không phục vụ được cả hai.
   */
  onLost: '#16293A',
  onFound: '#16293A',
  onResolved: '#FFFFFF', // nền navy đậm -> chữ trắng, 7.32:1

  // #D22E2E chứ không #D92F2F như web: trên app màu này gánh HAI vai — nền
  // nút xoá (3 chỗ) và CHỮ đỏ báo lỗi (16 chỗ). Web tách đôi, chữ đỏ dùng
  // riêng `danger-dark` #B91C1C nên `danger` của web không phải đạt ngưỡng
  // chữ. Ở đây phải đạt, mà nền trang đổi sang #F7F7F3 thì mã cũ chỉ còn
  // 4,45:1. Đậm thêm 3% độ sáng là đủ: 4,69:1 trên nền trang.
  danger: '#D22E2E',

  // Nhãn trạng thái tin
  lost: brand.orange,
  found: brand.teal,
  resolved: brand.navy,

/*
 * MÀU CHỮ CỦA THƯƠNG HIỆU — mỗi chế độ một giá trị.
 *
 * Bốn màu thương hiệu ở trên GIỮ NGUYÊN cả sáng lẫn tối, vì logo không đổi
 * màu theo nền. Nhưng dùng chính chúng làm MÀU CHỮ thì hỏng: màu nào đọc rõ
 * trên nền trắng thì chìm trên nền tối, và ngược lại. Đo thật:
 *
 *   navy  (#1F5C7A) trên nền sáng 7.32:1 ✔   trên nền tối 2.41:1 ✘
 *   orange(#E8912E) trên nền tối  7.16:1 ✔   trên nền sáng 2.46:1 ✘
 *   teal  (#2FA3A8) trên nền tối  5.26:1 ✔   trên nền sáng 2.86:1 ✘
 *
 * Chuẩn WCAG đòi 4.5:1 cho chữ thường. Nên ba màu dưới đây là bản ĐÃ CHỈNH
 * ĐỘ SÁNG của màu thương hiệu — giữ nguyên sắc, chỉ đậm hoặc nhạt đi cho đủ
 * tương phản. Nhìn vẫn ra đúng màu đó, chỉ là đọc được.
 */
  brandTitle: brand.navy, // tên app ở đầu trang
  accentText: '#A05C0E', // lấy đúng `accent` của web — 4,85:1 trên nền trang
  tealText: '#237A7E', // xanh ngọc đậm lại, 5.05:1

  text: '#16293A',
  // Đo được 2.46:1 trên nền trắng — dưới ngưỡng 4.5:1 của chữ thường. Đậm lên
  // thành 4.96:1. "Chữ xám trên nền xám" là lỗi bị nêu đích danh trong hướng
  // dẫn giao diện, và đây đúng là nó.
  textMuted: '#617281',
  textSoft: '#5B6B78',


  /*
   * Viền của thứ BẤM ĐƯỢC hoặc GÕ ĐƯỢC: chip lọc, nút có viền, ô nhập.
   *
   * Tách khỏi border thường vì hai thứ này phục vụ hai việc khác nhau:
   *   border       — ngăn cách lớp này với lớp kia. Chỉ là trang trí, nhạt
   *                  được, vì nội dung bên trong mới là thứ nhận diện.
   *   borderStrong — ĐƯỜNG BAO của một điều khiển. Nhiều khi nó là thứ DUY
   *                  NHẤT cho biết đây là chỗ bấm được, nên chuẩn đòi tối
   *                  thiểu 3:1 so với nền.
   *
   * Viền cũ chỉ đạt 1.22:1 (sáng) và 1.45:1 (tối) — gần như không nhìn thấy.
   */
  borderStrong: '#7391A5', // 3.03:1 trên nền nhạt nhất

  border: '#E3E9ED',
  borderLight: '#F1F5F7',
  /*
   * BA MỨC NỀN, lấy đúng của web để hai bên đặt cạnh nhau là một bộ.
   *
   * ĐỌC KỸ TÊN — HAI KHOÁ ĐẦU NGHE NGƯỢC VỚI VAI CỦA CHÚNG:
   *
   *   background   màu THẺ: PetCard, bảng lọc, hộp thoại, khối trong Cài đặt
   *   surface      màu NỀN TRANG của các màn chính: Home, Bài của tôi,
   *                Cài đặt, Chat — chúng viết `flex-1 bg-surface`
   *
   * Đây là bẫy đã sập một lần, ghi lại để đừng sập lần nữa. Lúc đồng bộ màu
   * với web, tôi đọc TÊN rồi gán `background` = nền trang và `surface` = thẻ,
   * không soi chỗ dùng. Toàn app lật ngược: trang trắng tinh, thẻ ngà — đúng
   * ngược với web, và người dùng nhận ra ngay khi đặt hai ảnh cạnh nhau.
   *
   * Trước đợt đó hai giá trị gần nhau (#FFFFFF với #F7FAFB) nên gán ngược
   * cũng không ai thấy. Kéo chúng xa nhau ra thì cái tên sai mới lộ.
   *
   * Vì sao không đổi tên cho đúng: tên này nằm ở hơn 40 chỗ trong 13 màn và
   * 7 component. Đổi tên là một đợt sửa riêng, không gộp vào đợt đổi màu.
   *
   * Trước đây app xếp ngược web: nền trang trắng tinh rồi thẻ TỐI hơn nền.
   * Web thì nền trang hơi ngà rồi thẻ TRẮNG nổi lên trên. Đổi nền mà không
   * đổi thẻ thì thẻ tan vào nền — #F7F7F3 với #F7FAFB gần như cùng một màu
   * — nên phải đổi cả cụm, và đẩy surfaceTint lên một bậc theo.
   *
   *   background   #F7F7F3   web gọi là `page`
   *   surface      #FFFFFF   web gọi là `card`  — nổi lên trên nền trang
   *   surfaceTint  #F7FAFB   web gọi là `gray-50` — lớp nổi nhất
   *
   * Thang xám (border, borderLight, borderStrong, textMuted) KHÔNG đụng
   * tới: đối chiếu rồi, hai bên đã trùng nhau từng mã một, vì thang `gray`
   * của web vốn lấy từ chính app này.
   */
  background: '#FFFFFF',
  surface: '#F7F7F3',
  surfaceTint: '#F7FAFB',

  // Khung "Liên hệ" ở màn chi tiết — tông ấm để tách khỏi phần còn lại
  contactBg: '#FFF7ED',
  contactBorder: '#FED7AA',

  // Cảnh báo lừa đảo: đỏ nhạt, đủ nổi để người ta dừng lại đọc
  warnBg: '#FEF2F2',
  warnBorder: '#FECACA',
  warnText: '#B91C1C',

  // Đặc điểm bí mật: vàng hổ phách, tông "chỉ mình bạn thấy"
  secretBg: '#FFFBEB',
  secretBorder: '#FDE68A',
  secretText: '#92400E',

  /*
   * Màu riêng cho các nút AI — tím, không trùng màu nào trong bộ thương hiệu.
   * Cố ý: AI là thứ máy đoán hộ, phải nhìn ra ngay là khác với hành động do
   * chính người dùng quyết định. Web cũng dùng tông tím này.
   */
  aiAccent: '#7C5CE0',
  aiBg: '#F5F3FF',
  aiBorder: '#DDD6FE',
  aiText: '#5B3FD0',


  /*
   * MÀU CỦA NÚT ĐĂNG NHẬP GOOGLE / FACEBOOK.
   *
   * Đây là màu của NGƯỜI KHÁC, không phải của LostPets. Google và Facebook
   * đều có bản hướng dẫn riêng về nút "Tiếp tục với...", và người dùng nhận
   * ra nút nhờ đúng cặp màu đó. Tô hai nút bằng cùng một màu viền của app
   * thì mất hết dấu hiệu nhận biết, nhìn ra hai ô trống giống hệt nhau.
   *
   * Một chỗ cố ý lệch chuẩn của Facebook: xanh gốc của họ là #1877F2, chữ
   * trắng trên nền đó chỉ được 4.23:1 — dưới ngưỡng 4.5:1 của chữ thường.
   * Đậm xuống #0C62D7 thì lên 5.66:1, mắt vẫn đọc ra ngay là xanh Facebook.
   */
  googleBg: '#FFFFFF',
  googleBorder: '#747775', // 4.53:1 trên nền trắng
  onGoogle: '#1F1F1F', // 16.29:1
  googleIcon: '#4285F4', // xanh chữ G của Google, giống nhau ở cả hai chế độ
  facebookBg: '#0C62D7',
  onFacebook: '#FFFFFF', // 5.66:1

  // Lớp tối sau bảng lọc
  scrim: 'rgba(22, 41, 58, 0.45)',
};

/*
 * Bảng màu chế độ tối.
 *
 * Không dùng đen tuyệt đối (#000). Nền đen kịt với chữ trắng tương phản quá
 * gắt, đọc lâu mỏi mắt, và mất hết cảm giác chiều sâu giữa các lớp. Thay bằng
 * xanh đen pha từ chính màu navy của logo — app vẫn ra "chất" LostPets.
 *
 * Quy tắc: lớp càng NỔI LÊN TRÊN thì màu càng SÁNG.
 *   background (nền sâu nhất)  ->  surface (thẻ tin)  ->  surfaceTint (nổi nhất)
 * Ngược hẳn với chế độ sáng, nơi lớp nổi lên thì trắng hơn.
 */
/*
 * Bộ tên màu, lấy thẳng từ bảng màu sáng.
 *
 * Nhờ vậy bảng màu TỐI bên dưới bị buộc phải có ĐÚNG từng ấy màu: thiếu một
 * cái là TypeScript báo lỗi ngay, thay vì tới lúc chạy mới hiện ra một ô
 * trống giữa màn hình tối. Trước đây hai bảng này chỉ "tình cờ" khớp nhau.
 */
export type Colors = typeof lightColors;

export const darkColors: Colors = {
  ...brand,

  // navy gốc chìm nghỉm trên nền tối, phải sáng hơn hẳn mới nhìn ra là nút bấm
  primary: '#3D93C2',
  primaryDark: '#2E7093',
  onPrimary: '#0B1620',

  // Be giữ NGUYÊN một mã ở cả hai chế độ, giống hệt web. Khác `primary` —
  // navy phải sáng lên ở chế độ tối vì navy đậm chìm vào nền tối; be thì
  // sáng sẵn nên trên nền tối còn nổi hơn cả trên nền sáng.
  //
  // Riêng trạng thái nhấn vào thì SÁNG lên chứ không tối đi, theo đúng quy
  // ước của bảng tối.
  action: '#E3CDA8',
  actionBorder: '#A45E0F',
  onAction: '#16293A',

  // Nền hai nhãn đầu giống hệt chế độ sáng nên màu chữ cũng giữ nguyên.
  onLost: '#16293A',
  onFound: '#16293A',
  onResolved: '#16293A', // nền xanh nhạt -> chữ đậm, 7.18:1

  danger: '#F06B6B', // đỏ gốc bị tối, nâng sáng lên

  lost: brand.orange,
  found: brand.teal,
  resolved: brand.sky, // navy không thấy gì trên nền tối -> dùng xanh nhạt

  // Cùng vai trò với bộ bên chế độ sáng, nhưng đảo hướng: ở đây navy phải
  // sáng lên, còn cam và xanh ngọc giữ nguyên vì chúng vốn đã nổi trên nền tối.
  brandTitle: '#3D93C2', // 5.17:1, thay cho navy gốc chỉ được 2.41:1
  accentText: brand.orange, // 7.16:1
  // Nhích sáng hơn brand.teal một chút: trên lớp nổi nhất (surfaceTint) màu
  // gốc chỉ được 4.50:1, đúng sát mép ngưỡng 4.5 — nhích lên cho chắc.
  tealText: '#30A8AD', // 4.76:1

  text: '#E8EFF3',
  // Trên lớp nổi nhất (surfaceTint) chỉ đạt 4.13:1, nâng nhẹ cho đủ 4.52:1
  textMuted: '#8697A2',
  textSoft: '#B6C5CE',

  // Cùng vai trò với bên chế độ sáng, chỉ khác là phải sáng lên thay vì đậm đi
  borderStrong: '#507C98', // 3.04:1 trên lớp nổi nhất

  border: '#243845',
  borderLight: '#1B2B36',
  // Cùng ba mức như bảng sáng, lấy đúng của web. surfaceTint vốn đã trùng.
  background: '#14202C',
  surface: '#09111C',
  surfaceTint: '#1C303D',

  contactBg: '#2A2017',
  contactBorder: '#6B4A1E',

  warnBg: '#2A1618',
  warnBorder: '#6B2A2E',
  warnText: '#F8A5A5',

  secretBg: '#2A2413',
  secretBorder: '#6B5A1E',
  secretText: '#F0C97A',

  // Tím sáng hơn bản ngày, nền tím than — vẫn tách khỏi bộ màu thương hiệu
  aiAccent: '#8B6FE8',
  aiBg: '#221E35',
  aiBorder: '#453A6B',
  aiText: '#C4B5FD',


  /*
   * MÀU CỦA NÚT ĐĂNG NHẬP GOOGLE / FACEBOOK.
   *
   * Đây là màu của NGƯỜI KHÁC, không phải của LostPets. Google và Facebook
   * đều có bản hướng dẫn riêng về nút "Tiếp tục với...", và người dùng nhận
   * ra nút nhờ đúng cặp màu đó. Tô hai nút bằng cùng một màu viền của app
   * thì mất hết dấu hiệu nhận biết, nhìn ra hai ô trống giống hệt nhau.
   *
   * Một chỗ cố ý lệch chuẩn của Facebook: xanh gốc của họ là #1877F2, chữ
   * trắng trên nền đó chỉ được 4.23:1 — dưới ngưỡng 4.5:1 của chữ thường.
   * Đậm xuống #0C62D7 thì lên 5.66:1, mắt vẫn đọc ra ngay là xanh Facebook.
   */
  // Google có sẵn bản tối: nền gần đen, viền sáng lên để nút còn thấy được
  googleBg: '#131314',
  googleBorder: '#8E918F', // 5.88:1 trên nền nút
  onGoogle: '#E3E3E3', // 14.59:1
  googleIcon: '#4285F4',
  facebookBg: '#0C62D7', // xanh Facebook đủ tương phản ở cả hai chế độ
  onFacebook: '#FFFFFF', // 5.66:1

  // Tối hơn chế độ sáng: nền vốn đã tối, lớp phủ nhạt thì không tách lớp được
  scrim: 'rgba(0, 0, 0, 0.6)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

/*
 * Cỡ icon.
 *
 * Trước đây mỗi chỗ gọi Ionicons tự viết một con số, và app gom được 14 giá
 * trị rời: 11, 12, 14, 15, 16, 17, 18, 19, 20, 22, 30, 40, 44, 56. Không ai
 * chọn sai cả — từng chỗ đều nhìn thuận mắt — nhưng đặt cạnh nhau thì icon
 * cùng một cấp lại lệch nhau một hai pixel, và cái lệch đó đọc ra thành
 * "làm ẩu" dù không chỉ được ra chỗ nào sai.
 *
 * Năm bậc đầu dành cho icon nằm trong dòng chữ, chọn sao cho mọi giá trị cũ
 * dịch nhiều nhất 1px — đủ để thống nhất mà không xô lệch bố cục nào.
 *
 * Bốn cỡ cuối là hình trang trí lớn giữa màn, mỗi màn chỉ có một cái nên
 * không có nhịp nào để phá. Giữ NGUYÊN số cũ: đặt tên cho chúng là để không
 * ai viết số trần nữa, không phải để đổi diện mạo.
 */
export const iconSize = {
  /** Trong nhãn phụ, cạnh chữ 11–12. Gộp 11 và 12. */
  xs: 12,
  /** Cạnh chữ 13–14. */
  sm: 14,
  /** Mặc định, cạnh chữ 15–16. Gộp 15 và 16. */
  md: 16,
  /** Tiêu đề nhỏ, nút phụ. Gộp 17 và 18. */
  lg: 18,
  /** Nút chính, thanh tab. Gộp 19 và 20. */
  xl: 20,
  /** Ảnh thiếu trên thẻ bản đồ. */
  placeholderSm: 24,
  /** Dấu tích báo xong ở màn Quên mật khẩu. */
  successSm: 30,
  /** Bản đồ không có tin nào — hình giữa màn trống. */
  emptyMap: 40,
  /** Dấu tích báo xong ở hộp Báo cáo. */
  successLg: 44,
  /** Ảnh thiếu ở màn Chi tiết. */
  placeholderLg: 56,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  full: 999,
};

/*
 * Đổ bóng phải khai báo riêng cho từng hệ: iOS dùng shadow*, Android dùng elevation.
 *
 * Chế độ tối gần như bỏ bóng đi: bóng là vệt tối, đặt trên nền vốn đã tối thì
 * không ai thấy. Thay vào đó các lớp tự tách nhau bằng độ sáng khác nhau.
 */
export const lightShadow = {
  card: {
    shadowColor: '#1F5C7A',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  float: {
    shadowColor: '#1F5C7A',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 7,
  },
};

export const darkShadow = {
  card: {
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  float: {
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 7,
  },
};

/*
 * Màu và chữ của nhãn trạng thái. Dùng ở cả màn danh sách lẫn màn chi tiết.
 *
 * Nhận colors từ bên ngoài vì màu "đã đoàn tụ" khác nhau giữa hai chế độ.
 * Trả về labelKey chứ không trả thẳng chữ: hàm này không biết người dùng đang
 * xem tiếng gì. Nơi gọi tự dịch bằng t(status.labelKey).
 */
export interface StatusStyle {
  /** Màu nền của nhãn. */
  color: string;
  /** Màu chữ trên nhãn đó — mỗi nhãn một nền nên không dùng chung được. */
  onColor: string;
  /**
   * Key để nơi gọi tự dịch bằng t().
   *
   * Khai đúng ba giá trị có thật chứ không khai string: t() chỉ nhận tên câu
   * có trong word.ts, nên khai string là nơi gọi phải ép kiểu — mà ép kiểu ở
   * chỗ này thì mất luôn cái lợi của việc kiểm tra tên câu.
   */
  labelKey: 'badge.resolved' | 'badge.lost' | 'badge.found';
}

/** Chỉ cần hai trường này, nên không bắt nơi gọi phải đưa cả một Pet đầy đủ. */
export function statusStyle(
  pet: Pick<Pet, 'resolved' | 'type'>,
  colors: Colors,
): StatusStyle {
  // Trả về cả màu CHỮ, vì mỗi nhãn một nền khác nhau nên không dùng chung
  // được một màu chữ. Nơi gọi chỉ việc lấy ra dùng, không phải tự nghĩ.
  if (pet.resolved) {
    return { color: colors.resolved, onColor: colors.onResolved, labelKey: 'badge.resolved' };
  }
  if (pet.type === 'lost') {
    return { color: colors.lost, onColor: colors.onLost, labelKey: 'badge.lost' };
  }
  return { color: colors.found, onColor: colors.onFound, labelKey: 'badge.found' };
}
