import { Link, Navigate, useLocation } from 'react-router-dom';
import { useI18n } from '../i18n';

/*
 * Trang đón khách, nằm ở "/".
 *
 * Tách khỏi trang danh sách (giờ ở "/pets") vì hai trang trả lời hai câu hỏi
 * khác nhau. Người vào lần đầu hỏi "chỗ này là chỗ gì"; người quay lại hỏi "có
 * tin nào mới không". Nhét cả hai vào một trang thì người mới phải lướt qua bộ
 * lọc mới hiểu web làm gì, còn người quay lại phải lướt qua phần giới thiệu
 * mỗi lần vào.
 *
 * Cả trang là MỘT khung ảnh phủ kín màn hình, không có gì bên dưới. Ảnh chụp
 * phố Việt Nam ban ngày, chó và mèo đều đeo vòng cổ — đeo vòng cổ nghĩa là
 * thú nuôi đi lạc, không phải chó mèo hoang, mà đó đúng là việc của web này.
 *
 * Hai con vật nằm gọn ở một phần ba bên phải, nên nửa trái còn trống cho chữ
 * và nút. Nhờ vậy lớp phủ tối chỉ cần đậm ở bên trái: chủ thể bên phải gần như
 * không bị tối đi.
 */
export default function Landing() {
  const { t } = useI18n();
  const location = useLocation();
  const year = new Date().getFullYear();

  /*
   * Đường dẫn cũ còn mang bộ lọc thì chuyển thẳng sang trang danh sách.
   *
   * Trước khi tách trang, danh sách nằm ở "/" nên mọi liên kết đã chia sẻ đều
   * có dạng /?type=lost. Không có mấy dòng này thì chúng vẫn mở được web nhưng
   * rơi vào trang đón khách, mất đúng cái bộ lọc mà người gửi muốn người nhận
   * nhìn thấy — hỏng một cách im lặng, chẳng ai báo gì.
   *
   * Đặt SAU mọi hook, không đặt ở đầu hàm: thoát sớm trước hook thì lượt vẽ
   * này gọi ít hook hơn lượt trước, và React vỡ ngay tại đó.
   *
   * `replace` để nút Lùi không kẹt lại ở đường dẫn cũ rồi nhảy vòng.
   */
  const locCu = new URLSearchParams(location.search);
  if (locCu.get('type') || locCu.get('view')) {
    return <Navigate to={`/pets${location.search}`} replace />;
  }

  return (
    /*
     * `lp-nen-toi` ghim cả khối này vào bảng màu tối, kể cả khi web đang ở chế
     * độ sáng. Ảnh nền là ảnh chụp ban ngày, nhưng chỗ đặt chữ thì luôn tối
     * vì có lớp phủ đè lên, nên chữ phải sáng ở cả hai chế độ. Nhờ lớp này mà
     * bên trong vẫn viết `text-gray-900` như mọi trang khác, không phải bịa
     * ra mã màu riêng.
     *
     * Không còn `-mt-16`: ở trang này thanh menu là `absolute` nên không
     * chiếm chỗ trong dòng chảy, ảnh tự bắt đầu từ sát mép trên.
     *
     * Khoảng đệm `p-3` ở ngoài rồi `rounded-3xl` ở trong: ảnh thành một tấm
     * thẻ bo góc thụt vào khỏi mép trang, không còn tràn sát bốn cạnh. Nền
     * trang lộ ra thành một đường viền mảnh quanh thẻ.
     */
    <section className="lp-nen-toi lp-cao-man-hinh flex flex-col p-3 sm:p-4">
      <div className="relative flex flex-1 flex-col overflow-hidden rounded-3xl bg-scrim">
      {/*
        Dùng thẻ <img> chứ không phải background-image, để còn khai `srcSet`:
        máy màn nhỏ tải bản 768px (51 KB) thay vì bản 1376px (117 KB).

        `fetchPriority="high"` vì đây là thứ to nhất và nằm ngay chỗ đập vào
        mắt đầu tiên; để trình duyệt tự xếp hàng thì ảnh về sau mấy tệp JS.

        `alt=""` vì ảnh thuần trang trí — mọi thông tin đã nằm ở chữ bên cạnh.
        Đặt alt mô tả cảnh phố ở đây chỉ làm trình đọc màn hình đọc thừa.

        Màn hình dọc cắt mất hai bên, nên `object-[78%_center]` đẩy khung nhìn
        sang phải để còn giữ được con chó con mèo; màn rộng thì không cần.
      */}
      <img
        src="/hero.jpg"
        srcSet="/hero-small.jpg 768w, /hero.jpg 1376w"
        sizes="100vw"
        width={1376}
        height={768}
        alt=""
        fetchPriority="high"
        className="absolute inset-0 h-full w-full object-cover object-[78%_center] xl:object-center"
      />

      {/*
        Hai lớp phủ, đổi theo bề ngang màn hình. Không phải chuộng hình thức —
        chúng là hai bài toán khác nhau, và mọi con số dưới đây đều ĐO trên
        từng điểm ảnh của chính tấm ảnh này, lấy điểm SÁNG NHẤT trong vùng đặt
        chữ (chứ không lấy trung bình, vì chữ chìm là chìm ở chỗ sáng nhất).

        Từ 1280px trở lên: khối chữ nằm gọn trong 5%–50% bề ngang, nên phủ
        gradient ngang là đủ. Chữ tiêu đề đạt 8.77:1, chữ mô tả 5.76:1 — trên
        mức 4.5:1 mà proposal đặt ra. Con chó con mèo gần như không bị tối đi
        (độ sáng 0.7061 so với 0.9036 của ảnh gốc).

        Mấy con số này là mức phủ NHẸ NHẤT còn đạt, không phải chọn cho tròn:
        nhẹ hơn một nấc (from/85 via/60) là chữ mô tả tụt xuống 4.05:1. Ảnh
        bìa chọn vì nó sáng, nên phủ dư một nấc là tự tay làm tối lại đúng cái
        mình vừa chọn.

        Các mức mờ phải nằm trong thang có sẵn của Tailwind (…/70, /75, /80,
        /90, /95). Viết /92 thì Tailwind KHÔNG sinh ra lớp nào cả, và vì thiếu
        mốc đầu nên cả dải màu hỏng theo — hỏng lặng lẽ, build vẫn xanh.

        Dưới 1280px: khung chữ rộng gần bằng cả màn, mép phải của chữ chạm tới
        77% bề ngang — chỗ đó gradient đã nhạt gần hết, chữ chìm vào dãy đèn
        đường ở giữa ảnh. Nên dưới ngưỡng này phải phủ phẳng: 70% cho tiêu đề
        7.34:1 và mô tả 4.82:1.

        `to-scrim/0` chứ không phải `to-transparent`: hai thứ ra cùng kết quả ở
        đây, nhưng viết rõ màu thì sau này đổi `scrim` sang tông khác đen cũng
        không sinh ra vệt xám ở giữa dải.
      */}
      <div className="pointer-events-none absolute inset-0 bg-scrim/70 xl:hidden" />
      <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-scrim/90 via-scrim/70 via-65% to-scrim/0 xl:block" />

      {/*
        Dải tối riêng cho đáy ảnh, vì chân trang nằm đè lên đó.

        Chân trang trải HẾT bề ngang, nên mép phải của nó rơi vào chỗ dải màu
        ngang đã trong suốt hẳn — không ăn theo lớp phủ của khối chữ được.

        Đo dải đáy ảnh (18% dưới cùng, toàn bề ngang): phủ 70% thì chữ
        `gray-600` đạt 5.18:1. Các mốc dưới đây cho chỗ đặt chữ ít nhất 75%,
        tức từ 6.24:1 trở lên.
      */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-scrim/85 via-scrim/70 via-45% to-scrim/0" />

      {/*
        `pt-24` chừa chỗ cho thanh menu: nó là `absolute` nên không đẩy gì
        xuống, chữ mà không chừa là chui thẳng vào dưới viên thuốc menu.
        Con số bằng khoảng đệm trên của menu cộng chiều cao viên thuốc.
      */}
      <div className="relative flex flex-1 items-center pt-24 sm:pt-28">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
          <div className="max-w-xl">
            {/*
              `font-bold` (700) chứ không nặng hơn: font ở đây là font hệ thống,
              phần lớn máy không có sẵn nét 800 nên trình duyệt tự bôi đậm lấy,
              chữ to mà bôi đậm giả thì rìa nhoè.

              Font serif lấy từ luật nền `h1, h2` trong assets/tailwind.css,
              không gắn lớp ở đây.

              KHÔNG `uppercase`, dù trước đây có. Nét riêng của một font serif
              nằm gần hết ở chữ thường — chân chữ, chỗ nét thanh nối sang nét
              đậm, cái đuôi chữ "g". In hoa toàn bộ là xoá sạch mấy thứ đó,
              còn lại một hàng chữ hoa mà font nào cũng na ná nhau. Ảnh mẫu
              cũng để chữ thường.

              `leading-snug` (1.375) chứ không `leading-tight` (1.25): tiếng
              Việt mang dấu ở CẢ hai phía con chữ. "Tìm lại yêu thương" có dấu
              nặng tụt xuống dưới chữ "ạ" ở dòng trên, mà dòng dưới lại có chữ
              "ơ" với cái râu nhô lên — ở 1.25 hai dấu chạm nhau; hồi còn viết
              hoa thì nhìn ra thành "TÌM LAI". Nới dòng là hết.

              `text-balance` chia các dòng cho đều nhau thay vì để dòng cuối trơ
              một hai chữ.
            */}
            {/*
              Vế sau của tiêu đề tô màu cam.

              Chuỗi dịch tách làm hai khoá chứ không cắt chuỗi bằng mã: tiếng
              Anh "Bring them / home" cắt ở chỗ khác tiếng Việt "Tìm lại /
              yêu thương", mà thêm một ngôn ngữ nữa thì lại khác nữa. Cắt
              bằng mã là ép mọi ngôn ngữ phải chia câu giống tiếng Việt.

              Cam trên nền ảnh đã phủ: 4.13:1. Dưới mức 4.5:1 của chữ thường,
              nhưng đây là chữ cỡ lớn (từ 36px và in đậm) nên ngưỡng WCAG là
              3:1 — đạt. Chỗ này mà dùng cho chữ nhỏ thì trượt.
            */}
            <h1 className="text-balance break-words text-4xl font-bold leading-snug tracking-tight text-gray-900 sm:text-5xl lg:text-6xl">
              {t('home.heroTitle')} <span className="text-action">{t('home.heroTitleAccent')}</span>
            </h1>

            <p className="mt-5 max-w-prose break-words text-base leading-relaxed text-gray-600 sm:text-lg">
              {t('home.heroSub')}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/new"
                className="inline-flex items-center gap-2.5 rounded-full bg-action border border-action-border py-3.5 pl-7 pr-6 text-sm font-bold uppercase tracking-wide text-on-action transition-colors hover:bg-action-dark sm:text-base"
              >
                {t('home.heroCta')}
                <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 12h15m0 0l-5.5-5.5M19 12l-5.5 5.5" />
                </svg>
              </Link>

              {/*
                Lối đi thứ hai, cho người vào đây để TÌM chứ không phải để đăng.
                Thiếu nó thì trang này chỉ có đúng một cửa ra, mà cửa đó lại dẫn
                sang biểu mẫu — người đang đi tìm con vật của mình phải tự mò
                trên thanh menu.

                Viền lấy `gray-900` (gần trắng) chứ không `gray-400`: trên nền
                ảnh thì viền xám chỉ đạt 2.56:1, dưới mức 3:1 mà WCAG đòi cho
                đường bao của một thứ bấm được. Gần trắng thì lên 8.77:1.
              */}
              <Link
                to="/pets"
                className="inline-flex items-center gap-2 rounded-full border-2 border-gray-900 px-6 py-3 text-sm font-bold uppercase tracking-wide text-gray-900 transition-colors hover:bg-gray-900 hover:text-page sm:text-base"
              >
                {t('home.heroBrowse')}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/*
        Chân trang đặt thẳng lên đáy ảnh, không lấy chân trang chung của khung.

        Lấy chân trang chung thì trang dài hơn một màn hình, mà phần lòi ra chỉ
        là một dải trắng kéo lê dưới tấm ảnh — cuộn xuống chẳng gặp gì.

        Hai đường dẫn này không bỏ được: chính sách bảo mật phải tìm thấy từ
        mọi trang thì Meta mới cho chuyển ứng dụng sang Live, mà đây lại là
        trang đầu tiên người ta nhìn thấy.
      */}
      <div className="relative mx-auto w-full max-w-6xl px-4 pb-6 sm:px-6">
        <div className="flex flex-col-reverse items-center justify-between gap-3 sm:flex-row">
          <p className="text-xs text-gray-600">© {year} LostPets</p>
          <div className="flex items-center gap-5">
            <Link to="/contact" className="text-xs text-gray-600 transition-colors hover:text-gray-900">
              {t('nav.contact')}
            </Link>
            <Link to="/privacy" className="text-xs text-gray-600 transition-colors hover:text-gray-900">
              {t('nav.privacy')}
            </Link>
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}
