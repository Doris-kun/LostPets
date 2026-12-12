import plugin from 'tailwindcss/plugin';
import type { Config } from 'tailwindcss';

/*
 * Tệp này là .ts, và Tailwind nạp được nhờ jiti (phụ thuộc sẵn có của
 * tailwindcss 3.4). Đổi sang .ts vì src/map.ts nhập BIEN_MAU từ đây: lúc
 * còn là .js thì cả bảng màu vào tới mã nguồn dưới dạng any, nên gõ sai
 * một tên màu không ai chặn.
 *
 * Trước đầu tệp có một dòng JSDoc khai kiểu Config của Tailwind, nhưng nó
 * nằm ngay trên câu import nên JSDoc gắn vào câu import chứ không vào bản
 * cấu hình — tức là nó chưa từng kiểm gì cả. Giờ thay bằng satisfies Config
 * đặt đúng chỗ, ở cuối export default.
 */

/*
 * Bảng màu của web, lấy từ app di động (`mobile/src/theme.ts`).
 *
 * ------------------------------------------------------------------
 * Vì sao cùng một bảng màu
 *
 * Cùng một sản phẩm, hai client. Ai dùng web rồi cài app phải nhận ra ngay là
 * cùng một chỗ. Trước đây web dùng cam làm màu hành động chính còn app dùng
 * navy, nên đặt hai màn hình cạnh nhau là ra hai sản phẩm khác nhau.
 *
 * Lấy bảng của app làm chuẩn chứ không ngược lại, vì bảng đó dựng từ chính
 * logo (cam = nửa chó, xanh ngọc = nửa mèo, navy = viền và chữ "LostPets") và
 * đã đo tương phản xong.
 *
 * ------------------------------------------------------------------
 * HAI CÁI BẪY khi bê màu của app sang
 *
 *   1. Chữ TRẮNG trên nền cam chỉ được 2.46:1, trên nền xanh ngọc 3.03:1 —
 *      dưới xa ngưỡng 4.5:1. Web cũ dùng rose/emerald nên không dính; đổi
 *      sang cam/xanh ngọc mà giữ chữ trắng là tự tay phá chuẩn.
 *      Cách sửa: giữ nguyên màu nền lấy từ logo, đổi CHỮ sang `on-brand`.
 *
 *   2. Cam gốc #E8912E làm MÀU CHỮ trên nền trắng chỉ 2.46:1, xanh ngọc gốc
 *      3.03:1. Nên mỗi màu thương hiệu có thêm bậc `text` đã chỉnh độ sáng.
 *
 * ------------------------------------------------------------------
 * CÁCH KHAI: biến CSS, viết dưới dạng BA SỐ KÊNH
 *
 * Mỗi màu khai hai lần — một cho chế độ sáng, một cho chế độ tối — rồi lớp
 * tiện ích trỏ tới `rgb(var(--m-x) / <alpha-value>)`. Nhờ vậy:
 *
 *   - Đổi chế độ chỉ là đổi `data-theme` trên <html>. Không phải thêm `dark:`
 *     vào khoảng 400 lượt dùng màu trong mã.
 *   - Các lớp có độ mờ (`/80`, `/90`) vẫn chạy. Nếu khai biến là mã hex thì
 *     Tailwind không chèn alpha vào được, đó là lý do phải tách ba số kênh.
 *   - Mã JavaScript vẽ trên bản đồ dùng được cùng biến đó, xem `src/map.js`.
 *
 * Hai bảng dưới đây BUỘC phải có đúng từng ấy khoá: thiếu một cái là bản dựng
 * báo lỗi ngay, thay vì tới lúc bật chế độ tối mới hiện ra một ô trống. Kiểm
 * tra đó nằm ở hàm `kiemTraDuKhoa` cuối file.
 */

// Bốn màu của logo. GIỮ NGUYÊN ở cả hai chế độ, vì logo không đổi màu theo
// nền. Chỉ dùng làm nền đậm, dải màu và hình trang trí — KHÔNG làm màu chữ.
const brand = {
  orange: '#E8912E', // nửa chó
  'orange-dark': '#C9741A',
  teal: '#2FA3A8', // vòng tròn + nửa mèo
  'teal-dark': '#1F8A8F',
  navy: '#1F5C7A', // viền mèo và chữ "LostPets"
  sky: '#70C0D0', // bậc sáng, dành cho chi tiết nằm trên nền tối
  cream: '#FFE9B8',
};

/*
 * CHẾ ĐỘ SÁNG
 *
 * Thang `gray` cố ý giữ tên quen của Tailwind nhưng đổi hẳn giá trị sang tông
 * ngả xanh của app. Ai quen Tailwind vẫn gõ `text-gray-500` như cũ, chỉ là nó
 * ra đúng màu của app — và tự đảo khi sang chế độ tối.
 *
 * BẬC 200 VÀ BẬC 400 LÀ HAI VIỆC KHÁC NHAU, đừng dùng lẫn:
 *   200 (border)        ngăn lớp này với lớp kia. Chỉ trang trí, 1.22:1.
 *   400 (borderStrong)  ĐƯỜNG BAO của một điều khiển — ô nhập, nút viền.
 *                       Nhiều khi là thứ DUY NHẤT cho biết đây là chỗ bấm
 *                       được, nên chuẩn đòi tối thiểu 3:1. 3.32:1.
 */
const bangSang = {
  /*
   * Nền trang KHÔNG còn trắng tinh, và thẻ thì vẫn trắng.
   *
   * Trước đây hai màu này giống hệt nhau, nên cái thẻ không phải là thẻ: nó
   * chỉ là một ô viền mảnh vẽ trên nền cùng màu. Tách ra một nấc thì thẻ mới
   * thật sự nổi lên khỏi trang, mà không cần thêm bóng đổ hay viền đậm.
   *
   * Tông hơi ấm (#F7F7F3 ngả vàng rất nhẹ) chứ không phải xám lạnh: lấy đúng
   * từ ảnh mẫu người dùng đưa, và nó cũng đứng cạnh màu cam của nút chính
   * thuận hơn là một nền xám xanh.
   */
  page: '#F7F7F3', // nền trang
  card: '#FFFFFF', // nền thẻ, nền menu, nền ô nhập — nổi lên trên nền trang

  'gray-50': '#F7FAFB', // surface — nền phụ
  'gray-100': '#F1F5F7', // borderLight
  'gray-200': '#E3E9ED', // border — ngăn lớp
  'gray-300': '#C7D3DB', // nội suy — hiện không dùng, 1.53:1 nên đừng làm viền
  'gray-400': '#7391A5', // borderStrong — đường bao điều khiển
  'gray-500': '#617281', // textMuted — chữ phụ, chữ gợi ý, viền lúc trỏ vào
  'gray-600': '#5B6B78', // textSoft
  'gray-700': '#3E525F', // nội suy
  'gray-800': '#2A3C4B', // nội suy
  'gray-900': '#16293A', // text — chữ chính, và nền của chip lọc đang chọn

  /*
   * Màu hành động chính: nút Đăng tin, nút Lưu, nút gửi. Cũng là màu của nhãn
   * "Đã đoàn tụ" và của mọi thứ liên quan tới việc đánh dấu đã tìm được.
   *
   * Navy vì nó đứng giữa hai nửa cam/xanh của logo, không giành màu với nhãn
   * trạng thái, và nhìn chắc chắn hơn khi đặt trên nền trắng.
   */
  primary: brand.navy,
  'primary-dark': '#164760',
  'primary-soft': '#EDF6F8', // surfaceTint
  'primary-border': '#BFDCE7',
  'on-primary': '#FFFFFF', // 7.32:1 trên nền primary

  /*
   * Màu của NÚT CHÍNH — cam, lấy đúng nửa cam trong logo.
   *
   * Tách khỏi `primary` chứ không nhập làm một: cam là màu của HÀNH ĐỘNG
   * (đăng tin, gửi, lưu), còn navy vẫn là màu nền nếp của web — đường dẫn,
   * viền, chấm trên bản đồ, nhãn "đã đoàn tụ". Nhập lại thì nhãn "đã đoàn tụ"
   * cũng hoá cam, mà cam đang là nhãn "bị mất": hai trạng thái ngược nhau
   * dùng chung một màu.
   *
   * Vì sao phải có `action-border` mà `primary` thì không:
   *
   *   Một nút đặc phải qua hai cửa kéo NGƯỢC nhau — chữ trên nút cần 4,5:1
   *   (nút càng SÁNG càng dễ), còn đường bao của nút so với nền trang cần
   *   3:1 (nút càng TỐI càng dễ). Navy tối sẵn nên qua cả hai mà không cần
   *   viền. Be thì ngược hẳn: nó sáng gần bằng nền trang, nên cửa thứ nhất
   *   rộng thênh thang (9,60:1) mà cửa thứ hai thì tự nó KHÔNG BAO GIỜ qua
   *   nổi — be trên nền trang chỉ lệch 1,44:1, trên nền khung kem 1,37:1.
   *
   *   Nên tách làm hai việc: nền nút lo độ đọc của chữ, một đường viền đậm
   *   lo đường bao. Với be thì viền không còn là thứ phụ nữa — nó LÀ cái vẽ
   *   ra hình nút. Bỏ viền đi là nút tan vào nền. Nâu #A45E0F được 4,67:1
   *   trên nền trang và 4,44:1 trên nền khung kem, nên đường bao rõ ở cả
   *   hai chỗ nút hay đứng.
   *
   * ---------------------------------------------------------------
   * VÌ SAO BE CHỨ KHÔNG CÒN LÀ CAM CỦA LOGO
   *
   * Đây là lựa chọn của người dùng, và nó có đánh đổi: cam #E8912E là nửa
   * chó trong logo, và app di động (`mobile/src/theme.ts`) đang dùng đúng mã
   * đó làm màu hành động. Đổi web sang be là bỏ mối nối web ↔ app ↔ logo mà
   * cả đoạn ghi chú đầu file này dựng lên.
   *
   * Bù lại thì nút về cùng họ với nền kem của ba khung kể chuyện, nên trang
   * đón khách đọc ra một bộ. Nếu sau này muốn app theo cùng, sửa `action`
   * trong `mobile/src/theme.ts` sang đúng ba mã dưới đây.
   *
   * CAM VẪN CÒN, chỉ là không còn là màu nút: bóng thoại "Gâu gâu!" và huy
   * hiệu "NỔI BẬT" giờ trỏ thẳng vào `brand-orange`. Chúng cần đập vào mắt
   * trên nền sáng, mà be thì không làm được việc đó.
   */
  action: '#E3CDA8', // chữ on-action: 9,60:1
  'action-dark': '#D9BF93', // trỏ vào: đậm hơn, chữ còn 8,37:1
  'action-border': '#A45E0F', // 4,67:1 trên nền trang, 3,24:1 trên nền nút
  'on-action': '#16293A',

  /*
   * Dải nền chạy ngang đầu trang danh sách, khối lọc đè lên mép dưới của nó.
   *
   * Giống `action`, cặp này CỐ Ý giống nhau ở cả hai bảng. Không lấy
   * `primary` được: ở bảng tối `primary` là màu SÁNG (#4EA0CC), mà một dải
   * xanh nhạt chạy ngang đầu trang ở chế độ tối thì chói mắt — ngược hẳn ý
   * đồ. Màu dải là màu của ẢNH, mà ảnh thì không đổi theo chế độ sáng tối.
   */
  /*
   * Màu này LẤY ĐÚNG TỪ ẢNH dải nền, tại chỗ đặt tiêu đề.
   *
   * Hai việc nó làm: nền lót lúc ảnh chưa tải về, và lớp phủ ở màn hẹp. Lấy
   * từ chính ảnh nên lúc ảnh về chỗ đó không nhảy tông.
   *
   * Ảnh dải là ảnh SÁNG (nền cam, đường bản đồ trắng), nên chữ trên dải là
   * chữ ĐẬM chứ không phải chữ trắng. Đây là chỗ dễ quên khi đổi ảnh dải:
   * đổi sang ảnh tối mà quên đổi `on-band` là chữ biến mất.
   *
   * ĐỔI ẢNH THÌ CHẠY LẠI `node scripts/do-mau-band.mjs`, đừng chấm màu
   * bằng mắt: `object-cover` cắt ảnh khác nhau ở mỗi bề ngang màn, nên chỗ
   * chữ rơi vào không cố định. Script duyệt từ 320px tới 2560px và lấy điểm
   * TỆ NHẤT. Chấm bằng mắt ở một cỡ màn là bỏ sót đúng cỡ màn hỏng.
   */
  band: '#D19228',
  /*
   * Đậm hơn #16293A của các cặp `on-*` khác, và đó là CỐ Ý.
   *
   * Chỗ chặt nhất trên dải là dòng phụ: nó `text-sm` nên phải đạt 4,5:1
   * (tiêu đề là chữ lớn, chỉ cần 3:1), lại còn đặt `/90` nên màu chữ thật
   * là màu đã pha 90% với nền cam. Tính cả hai khoản đó thì #16293A chỉ
   * được 3,79:1 ở điểm tệ nhất — trượt. Màu này được 6,88:1 ở chỗ nền
   * phẳng và 4,75:1 ở điểm tệ nhất (màn 1104px, chỗ ảnh sẫm nhất).
   *
   * Không điểm nào trong ô chữ tối hơn chữ, nên chữ đậm không bao giờ bị
   * đảo nền.
   */
  'on-band': '#0A1520',

  /*
   * ĐƯỜNG KẺ PHÂN CÁCH giữa các lớp lớn: giữa ba khung kể chuyện với nhau,
   * và giữa nội dung với chân trang.
   *
   * Vì sao không dùng thang `gray`: bậc 200 (#E3E9ED) và bậc 300 (#C7D3DB)
   * đều là xám NGẢ XANH, mà nền của ba khung là kem ẤM (#F9F0E3). Đặt lên
   * nhau thì bậc 200 chỉ được 1,08:1 — gần như không thấy, đúng cái lỗi
   * người dùng chỉ ra — còn bậc 300 cũng chỉ 1,35:1.
   *
   * Tông ấm thì cùng họ với nền nên đậm lên được mà không chói: #C7B396 đạt
   * 1,80:1 trên nền kem và 1,90:1 trên nền trang. Nó cũng đúng tông với vòng
   * tròn nét đứt trong tranh, nên ba khung đọc ra là một bộ.
   *
   * Đây là hình TRANG TRÍ, không phải đường bao của thứ bấm được, nên không
   * phải đạt ngưỡng 3:1 — thứ nó cần là nhìn thấy được, và 1,8:1 trên một
   * đường kẻ kéo ngang hết bề rộng trang thì thấy rõ.
   */
  divider: '#C7B396',
  /*
   * Nền ba khung kể chuyện ở trang đón khách.
   *
   * LẤY TỪ ẢNH, nhưng đo trên MÀN HÌNH chứ không đo trong tệp. Ảnh webp
   * không có kênh trong suốt nên nền nằm sẵn trong tranh — nền của khung
   * phải đúng mã đó, lệch một chút là lộ ra một hình chữ nhật khác tông
   * quanh chỗ đặt ảnh.
   *
   * Bộ tranh mới vẽ trên nền KEM. Đo ba chặng, ra ba số khác nhau, và đó
   * là chỗ suýt sai:
   *
   *   trong tệp gốc người dùng gửi   #F9F0E3
   *   ffmpeg đọc tệp webp đã nén     #F8EEE2
   *   Chrome vẽ ra màn hình          #F9F0E3
   *
   * Lấy số của TRÌNH DUYỆT, vì thứ người dùng nhìn thấy là thứ trình duyệt
   * vẽ. Đổi ảnh khác thì phải đo lại kiểu này: chụp màn hình trang thật rồi
   * lấy mã màu ngay trong ảnh, đừng lấy mã trong tệp.
   *
   * Giống `band`, cặp này CỐ Ý giống nhau ở cả hai chế độ: màu nền do tranh
   * quyết định, mà tranh thì không đổi theo chế độ sáng tối. Hệ quả là ba
   * khung đó luôn SÁNG — kể cả khi web đang ở chế độ tối — nên bên trong
   * chúng phải ghim vào bảng màu sáng bằng `.lp-nen-sang`, và thanh menu
   * trang đón khách phải đổi sang nền đặc khi cuộn tới chúng.
   */
  story: '#F9F0E3',


  // Chữ nằm TRÊN nhãn trạng thái cam hoặc xanh ngọc. Xem bẫy số 1.
  // Giống nhau ở cả hai chế độ, vì nền hai nhãn đó không đổi theo chế độ.
  'on-brand': '#16293A',

  // Hai nhãn trạng thái, mỗi nhãn bốn bậc: nền đậm, chữ trên nền trắng,
  // nền nhạt (chip lọc, khung ảnh trống), và viền của khung nhạt đó.
  lost: brand.orange,
  /*
   * Cam làm chữ: ĐẬM HƠN bản của app một bậc.
   *
   * App dùng #A86212 — trên nền trắng được 4.75:1, đạt. Nhưng web đặt chữ cam
   * lên NỀN CAM NHẠT (chip lọc "Bị mất", khung số liên hệ) chứ không chỉ trên
   * nền trắng, và trên nền ấm đó nó chỉ còn 4.47:1 — thiếu 0.03.
   *
   * App di động đang có đúng khoảng thiếu này ở khung "Liên hệ". Chưa sửa bên
   * đó vì đổi theme.ts là đổi cả app, để một PR riêng.
   */
  'lost-text': '#A45E0F', // 5.02:1 trên trắng, 4.72:1 trên nền ấm
  'lost-soft': '#FFF7ED', // contactBg
  'lost-border': '#FED7AA', // contactBorder

  found: brand.teal,
  'found-text': '#237A7E', // 5.05:1 trên trắng, 4.57:1 trên nền ngọc nhạt
  'found-soft': '#EAF6F6',
  'found-border': '#B9E1E3',

  /*
   * Cam dùng để NHẤN MẠNH, không dính trạng thái: khung số liên hệ, đường
   * dẫn, con số thống kê. Trùng mã màu với họ `lost` nhưng tách tên, vì đổi
   * màu nhãn "Bị mất" không có nghĩa là đổi màu khung liên hệ.
   */
  /*
   * Dam hon ban cu #A45E0F dung hai nac, va day la ly do:
   *
   * Ba khung ke chuyen o trang don khach gio co nen KEM (#F9F0E3), dam hon
   * nen trang mot chut. Tren nen do, #A45E0F chi duoc 4,44:1 — thieu so voi
   * nguong 4,5:1 cho chu thuong. Nhan nho cua ba khung dung dung mau nay.
   *
   * #A05C0E dat 4,61:1 tren nen kem, 4,85:1 tren nen trang va 5,21:1 tren
   * nen the. Mat thuong khong phan biet duoc hai ma, ma ca ba vai deu qua.
   */
  accent: '#A05C0E',
  'accent-soft': '#FFF7ED',
  'accent-border': '#FED7AA',

  /*
   * Đỏ của LỖI và nút XOÁ. Hai bậc đậm nhạt, mỗi bậc hai vai:
   *   DEFAULT  nền nút xoá, hoặc chữ đỏ trên nền trắng
   *   dark     nền nút xoá lúc TRỎ VÀO, và chữ trong khung lỗi
   *
   * Trỏ vào thì ĐẬM THÊM chứ không làm mờ. Thử `bg-danger/90` rồi: nền nhạt
   * đi thành #DD4444, chữ trắng tụt còn 4.21:1 — tức là nút đạt chuẩn lúc
   * ngồi yên và phá chuẩn đúng lúc người ta sắp bấm.
   */
  danger: '#D92F2F',
  'danger-dark': '#B91C1C', // warnText
  'danger-soft': '#FEF2F2', // warnBg
  'danger-border': '#FECACA', // warnBorder
  'on-danger': '#FFFFFF', // 4.77:1

  // Đặc điểm bí mật — vàng hổ phách, tông "chỉ mình bạn thấy".
  // Không có bậc nền đậm: ô này không bao giờ là nút, chỉ là khung chữ.
  'secret-text': '#92400E',
  'secret-soft': '#FFFBEB',
  'secret-border': '#FDE68A',

  /*
   * Màu riêng cho các nút AI — tím, không trùng màu nào trong bộ thương hiệu.
   * Cố ý: AI là thứ máy đoán hộ, phải nhìn ra ngay là khác với hành động do
   * chính người dùng quyết định.
   */
  ai: '#7C5CE0',
  'ai-text': '#5B3FD0',
  'ai-bg': '#F5F3FF',
  'ai-border': '#DDD6FE',
  'on-ai': '#FFFFFF', // 4.70:1

  /*
   * Viền hai nút "Tiếp tục với Google / Facebook".
   *
   * Hai nút này nền TRẮNG đặt trên trang TRẮNG, nên cái viền là thứ duy nhất
   * cho biết đây là chỗ bấm được. #747775 là mã Google ghi trong hướng dẫn
   * nút đăng nhập của họ, app di động cũng dùng đúng mã này. 4.53:1.
   */
  'social-border': '#747775',

  // Lớp tối sau hộp thoại
  scrim: '#16293A',
};

/*
 * CHẾ ĐỘ TỐI
 *
 * Không dùng đen tuyệt đối. Nền đen kịt với chữ trắng tương phản quá gắt, đọc
 * lâu mỏi mắt, và mất hết cảm giác chiều sâu giữa các lớp. Thay bằng xanh đen
 * pha từ chính màu navy của logo — web vẫn ra "chất" LostPets.
 *
 * Quy tắc: lớp càng NỔI LÊN TRÊN thì màu càng SÁNG.
 *   page (nền sâu nhất) -> card (thẻ tin) -> gray-50 (lớp nổi nhất)
 * Ngược hẳn chế độ sáng, nơi lớp nổi lên thì trắng hơn.
 *
 * Thang `gray` vì vậy ĐẢO ĐẦU: bậc 50 thành tối nhất, bậc 900 thành sáng
 * nhất. Nhờ cái đảo này mà `bg-gray-50` vẫn là "nền phụ" và `text-gray-900`
 * vẫn là "chữ chính" ở cả hai chế độ, không phải sửa một lượt dùng nào.
 */
const bangToi = {
  /*
   * Nền tối sâu hơn và ngả xanh lam, lấy từ ảnh mẫu.
   *
   * `card` đổi theo luôn, và đó là bắt buộc chứ không phải làm thêm: nền cũ
   * (#0E1A23) ngả lục, nền mới ngả lam. Giữ nguyên thẻ màu cũ thì thẻ xanh
   * lục nằm trên trang xanh lam — hai tông lệch nhau đứng sát nhau, nhìn ra
   * ngay như một chỗ quên sửa.
   */
  page: '#09111C', // background
  card: '#14202C', // surface
  'gray-50': '#1C303D', // surfaceTint — lớp nổi nhất
  'gray-100': '#1B2B36', // borderLight
  'gray-200': '#243845', // border
  'gray-300': '#3A5E74', // nội suy — hình trang trí, phải sáng hơn nền
  'gray-400': '#507C98', // borderStrong, 3.04:1 trên lớp nổi nhất
  'gray-500': '#8697A2', // textMuted
  'gray-600': '#B6C5CE', // textSoft
  'gray-700': '#CFDCE4', // nội suy
  'gray-800': '#DCE6EC', // nội suy
  'gray-900': '#E8EFF3', // text

  /*
   * Navy gốc chìm nghỉm trên nền tối (2.16:1), phải sáng hơn hẳn mới nhìn ra
   * là nút bấm. Chữ trên nền đó vì vậy phải ĐẬM, không còn là trắng.
   *
   * SÁNG HƠN BẢN CỦA APP một bậc (app dùng #3D93C2), vì web có một vai mà app
   * không có: `primary` ở đây còn làm MÀU CHỮ đặt trên nền navy nhạt — khung
   * "đã đoàn tụ", dải hỏi lại, ô ảnh trống. Ở #3D93C2 cặp đó chỉ được 4.03:1.
   * Lên #4EA0CC thì 4.73:1, mà vai làm nền nút cũng tốt hơn (6.28:1).
   *
   * `dark` là trạng thái TRỎ VÀO, và ở chế độ tối nó SÁNG HƠN `primary` chứ
   * không đậm hơn — tên bậc giữ nguyên cho khớp hai bảng, nhưng hướng thì
   * phải đảo. Đậm xuống như chế độ sáng thì chữ đậm trên nút tụt còn 3.35:1:
   * nút đạt chuẩn lúc ngồi yên và phá chuẩn đúng lúc người ta sắp bấm.
   */
  primary: '#4EA0CC',
  'primary-dark': '#6AB2D9', // trỏ vào: 7.81:1
  'primary-soft': '#15303F', // nền nhạt pha xanh -> thành nền ĐẬM pha xanh
  'primary-border': '#2E5A72',
  'on-primary': '#0B1620',

  /*
   * Nút chính giữ NGUYÊN một màu be ở cả hai chế độ, đúng như hồi nó còn là
   * cam. Xem lý do đầy đủ ở bảng sáng.
   *
   * Khác `primary` — navy phải sáng lên ở chế độ tối vì navy đậm chìm vào
   * nền tối. Be thì không cần: nó sáng sẵn nên trên nền tối còn nổi hơn cả
   * trên nền sáng (12,24:1 trên nền trang tối, 10,66:1 trên nền thẻ). Đổi
   * màu nó theo chế độ chỉ làm nút chính mỗi chế độ một kiểu, trong khi nó
   * là thứ người dùng nhớ mặt nhất.
   *
   * Riêng trạng thái trỏ vào thì SÁNG lên chứ không tối đi, theo đúng quy
   * ước của bảng tối — tối đi trên nền tối là nút như lùi ra sau.
   */
  action: '#E3CDA8',
  'action-dark': '#F2E3CC', // trỏ vào: sáng hơn, chữ 11,78:1
  'action-border': '#A45E0F', // 3.52:1 trên nền trang, 3.15:1 trên nền thẻ
  'on-action': '#16293A',

  // Đường kẻ phân cách: ở chế độ tối thì ĐẬM hơn nền chứ không nhạt hơn.
  // 2,22:1 trên nền trang tối, ngang tầm nhìn thấy với bản sáng.
  divider: '#3B4F5C',
  // Giống hệt bảng sáng, xem lý do ở bảng sáng.
  band: '#D19228',
  'on-band': '#0A1520',
  story: '#F9F0E3',

  // Nền hai nhãn Bị mất / Tìm thấy giống hệt chế độ sáng nên chữ giữ nguyên.
  'on-brand': '#16293A',

  lost: brand.orange,
  'lost-text': brand.orange, // 7.16:1 trên nền tối, dùng được màu gốc
  'lost-soft': '#2A2017', // contactBg
  'lost-border': '#6B4A1E', // contactBorder

  found: brand.teal,
  // Nhích sáng hơn brand.teal: trên lớp nổi nhất màu gốc chỉ được 4.50:1,
  // đúng sát mép ngưỡng.
  'found-text': '#30A8AD',
  'found-soft': '#142A2B',
  'found-border': '#2E5F61',

  accent: brand.orange,
  'accent-soft': '#2A2017',
  'accent-border': '#6B4A1E',

  danger: '#F06B6B', // đỏ gốc bị tối, nâng sáng lên
  'danger-dark': '#F8A5A5', // warnText — nền lúc trỏ vào sáng thêm
  'danger-soft': '#2A1618', // warnBg
  'danger-border': '#6B2A2E', // warnBorder
  'on-danger': '#2A1618', // nền đỏ sáng -> chữ đậm

  'secret-text': '#F0C97A',
  'secret-soft': '#2A2413',
  'secret-border': '#6B5A1E',

  // Tím sáng hơn bản ngày, nền tím than — vẫn tách khỏi bộ màu thương hiệu
  ai: '#8B6FE8',
  'ai-text': '#C4B5FD',
  'ai-bg': '#221E35',
  'ai-border': '#453A6B',
  'on-ai': '#0B1620',

  // Google có sẵn bản tối: viền sáng lên để nút còn thấy được
  'social-border': '#8E918F',

  // Tối hơn chế độ sáng: nền vốn đã tối, lớp phủ nhạt thì không tách lớp được
  scrim: '#000000',
};

/* ---------------------------------------------------------------- */

// Mã hex -> ba số kênh, dạng Tailwind chèn alpha vào được.
const kenh = (hex: string): string => {
  const s = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)).join(' ');
};

/*
 * Hai bảng phải khớp từng khoá.
 *
 * Trước khi có kiểm tra này, thiếu một khoá bên bảng tối nghĩa là lớp tiện ích
 * trỏ tới một biến không ai khai — trình duyệt bỏ qua, và chỗ đó hiện ra trong
 * suốt. Chỉ lộ khi có người bật chế độ tối rồi mở đúng trang đó.
 */
const kiemTraDuKhoa = () => {
  const thieu = Object.keys(bangSang).filter((k) => !(k in bangToi));
  const thua = Object.keys(bangToi).filter((k) => !(k in bangSang));
  if (thieu.length || thua.length) {
    throw new Error(
      'tailwind.config.ts — hai bảng màu lệch khoá nhau.' +
        (thieu.length ? ' Bảng tối thiếu: ' + thieu.join(', ') + '.' : '') +
        (thua.length ? ' Bảng tối có thêm: ' + thua.join(', ') + '.' : ''),
    );
  }
};
kiemTraDuKhoa();

// `rgb(var(--m-x) / <alpha-value>)` để `bg-primary/30` vẫn chạy.
const bien = (ten: string): string => `rgb(var(--m-${ten}) / <alpha-value>)`;

const M = Object.fromEntries(Object.keys(bangSang).map((ten) => [ten, bien(ten)]));

/*
 * Tên biến CSS, xuất ra cho mã JavaScript dùng.
 *
 * Bản đồ vẽ bằng HTML thô nối chuỗi nên lớp tiện ích của Tailwind không với
 * tới. Nhưng MÀU thì vẫn chung một nguồn được: `src/map.ts` lấy từ đây.
 *
 * Ép về Record<TenMau, string> chứ không để nguyên thứ Object.fromEntries
 * trả về. Nó trả về { [k: string]: string }, nghĩa là MAU.primari đọc ra
 * string và lặng lẽ ghi "undefined" vào thuộc tính color của thẻ. Buộc về
 * đúng tên khoá của bangSang thì gõ sai một tên màu là lỗi biên dịch.
 *
 * Ép kiểu được chứ không phải nói dối: khoá của nó lấy thẳng từ
 * Object.keys(bangSang) ở ngay dòng dưới.
 */
type TenMau = keyof typeof bangSang;

export const BIEN_MAU = Object.fromEntries(
  Object.keys(bangSang).map((ten) => [ten, `rgb(var(--m-${ten}))`]),
) as Record<TenMau, string>;

export default {
  /*
   * Phải có CẢ ts,tsx.
   *
   * Đây là chỗ hỏng NGUY HIỂM NHẤT của đợt chuyển sang TypeScript, vì nó
   * không làm đỏ gì cả: Tailwind chỉ sinh ra lớp CSS cho những lớp nó ĐỌC
   * THẤY trong danh sách này. Bỏ sót tsx thì mỗi tệp chuyển xong là mất sạch
   * CSS của tệp đó — bản dựng vẫn xanh, test vẫn xanh, chỉ có trang mở ra là
   * trắng trơn không định dạng.
   */
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],

  /*
   * Khai `darkMode` theo `data-theme`, dù hiện KHÔNG lớp nào dùng `dark:`.
   *
   * Giữ lại làm hàng rào. Mặc định của Tailwind là `media`, tức `dark:` sẽ đi
   * theo cài đặt máy — ngược hẳn với thiết kế ở đây, nơi web chỉ nghe lựa
   * chọn người dùng tự bấm và không đọc `prefers-color-scheme`. Bỏ dòng này
   * thì ai viết một lớp `dark:` sau này sẽ thấy nó chạy đúng ở máy mình rồi
   * lệch hẳn trên máy người khác, mà không hiểu vì sao.
   *
   * Bình thường thì không cần tới `dark:`: màu đi qua biến CSS nên tự đổi.
   * Chỉ dùng cho thứ không phải màu của mình — và đến giờ chưa có chỗ nào.
   */
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      /*
       * Hai font cho cả web.
       *
       * `sans` bị GHI ĐÈ chứ không thêm tên mới: Tailwind đặt
       * `font-family: theme(fontFamily.sans)` lên thẻ <html>, nên ghi đè ở
       * đây là mọi chữ chưa khai gì đều đổi theo — không phải đi gắn một lớp
       * vào từng trang, và trang viết sau cũng tự đúng.
       *
       * `display` thì khai thêm, và được gắn vào h1/h2 bằng một luật nền
       * trong assets/tailwind.css.
       *
       * Chuỗi dự phòng không phải cho đẹp: `display=swap` nghĩa là lượt vẽ
       * ĐẦU TIÊN luôn dùng font dự phòng, nên nó là thứ người dùng thật sự
       * nhìn thấy trong vài trăm mili giây đầu. Georgia có sẵn trên Windows
       * và macOS, và cũng là serif, nên lúc font về chữ không nhảy kiểu.
       */
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'Times New Roman', 'serif'],
        sans: [
          '"Plus Jakarta Sans"',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },

      colors: {
        brand,

        page: M.page,
        card: M.card,
        gray: {
          50: M['gray-50'],
          100: M['gray-100'],
          200: M['gray-200'],
          300: M['gray-300'],
          400: M['gray-400'],
          500: M['gray-500'],
          600: M['gray-600'],
          700: M['gray-700'],
          800: M['gray-800'],
          900: M['gray-900'],
        },

        primary: {
          DEFAULT: M.primary,
          dark: M['primary-dark'],
          soft: M['primary-soft'],
          border: M['primary-border'],
        },
        'on-primary': M['on-primary'],

        action: {
          DEFAULT: M.action,
          dark: M['action-dark'],
          border: M['action-border'],
        },
        'on-action': M['on-action'],

        band: M.band,
        'on-band': M['on-band'],

        story: M.story,

        divider: M.divider,

        'on-brand': M['on-brand'],

        lost: {
          DEFAULT: M.lost,
          text: M['lost-text'],
          soft: M['lost-soft'],
          border: M['lost-border'],
        },
        found: {
          DEFAULT: M.found,
          text: M['found-text'],
          soft: M['found-soft'],
          border: M['found-border'],
        },

        accent: {
          DEFAULT: M.accent,
          soft: M['accent-soft'],
          border: M['accent-border'],
        },

        danger: {
          DEFAULT: M.danger,
          dark: M['danger-dark'],
          soft: M['danger-soft'],
          border: M['danger-border'],
        },
        'on-danger': M['on-danger'],

        secret: {
          text: M['secret-text'],
          soft: M['secret-soft'],
          border: M['secret-border'],
        },

        ai: {
          DEFAULT: M.ai,
          text: M['ai-text'],
          bg: M['ai-bg'],
          border: M['ai-border'],
        },
        'on-ai': M['on-ai'],

        social: { border: M['social-border'] },

        scrim: M.scrim,
      },
    },
  },
  plugins: [
    /*
     * Sinh hai khối biến. Làm ở đây chứ không gõ tay vào tệp CSS, vì gõ tay
     * là có hai nguồn: sửa mã màu ở một chỗ mà quên chỗ kia thì chế độ tối
     * lệch khỏi chế độ sáng mà không ai thấy.
     */
    plugin(({ addBase }) => {
      const doi = (bang: Record<string, string>) => Object.fromEntries(
        Object.entries(bang).map(([ten, hex]) => ['--m-' + ten, kenh(hex)]),
      );
      addBase({
        /*
         * `.lp-nen-sang` doi xung voi `.lp-nen-toi` ben duoi: mot mang LUON
         * SANG, du web dang o che do nao. Ba khung kể chuyện cần nó, vì nền
         * của chúng do tranh quyết định mà tranh thì vẽ sẵn trên nền kem.
         *
         * Khai cùng `:root` chứ không viết thành khối riêng: cùng một bảng
         * màu thì khai một lần, khỏi có hai nguồn lệch nhau.
         */
        ':root, .lp-nen-sang': doi(bangSang),
        /*
         * Hai nơi dùng chung một bảng tối.
         *
         * `[data-theme="dark"]` là chế độ tối của cả web.
         *
         * `.lp-nen-toi` là một mảng LUÔN tối, dù web đang ở chế độ nào. Chỗ
         * duy nhất cần nó là ảnh nền trang đón khách: ảnh chụp phố lúc chập
         * tối thì nền luôn tối, nên ở chế độ sáng mà lấy chữ của bảng sáng là
         * ra chữ đen trên nền đen.
         *
         * Khai chung một chỗ chứ không chép bảng ra lần nữa: thêm hay sửa một
         * màu thì cả hai nơi cùng đổi, không nơi nào bị bỏ quên.
         */
        '[data-theme="dark"], .lp-nen-toi': doi(bangToi),
      });
    }),
  ],
} satisfies Config;
