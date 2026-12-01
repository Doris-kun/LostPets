import { useEffect } from 'react';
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
   * Hiện dần khi cuộn tới, và chỉ cho ảnh động chạy lúc khung đang trên màn
   * hình.
   *
   * `lp-hien` gắn một lần rồi thôi: hiện ra xong mà cuộn ngược lên làm nó
   * mờ đi lần nữa thì thành trò nhấp nháy. `lp-chay` thì bật tắt theo, vì
   * một vòng lặp vô hạn nằm ngoài tầm nhìn vẫn bắt trình duyệt vẽ lại đều
   * đặn — mà trang này sắp có ba khung như vậy.
   *
   * Tìm khung bằng `querySelectorAll` chứ không bằng ref cho từng khung:
   * trang này sắp có ba khung, mà cả ba dùng chung đúng một luật. Một ref
   * cho mỗi khung là ba thứ phải nhớ thêm mỗi lần viết khung mới.
   *
   * Đặt trước lệnh chuyển hướng bên dưới, như mọi hook khác: thoát sớm trước
   * hook thì lượt vẽ này gọi ít hook hơn lượt trước và React vỡ ngay tại đó.
   */
  useEffect(() => {
    const khung = document.querySelectorAll('.lp-chuyen');
    if (!khung.length) return undefined;

    // Trình duyệt quá cũ không có IntersectionObserver: hiện luôn, chạy luôn.
    if (!('IntersectionObserver' in window)) {
      khung.forEach((k) => k.classList.add('lp-hien', 'lp-chay'));
      return undefined;
    }

    const theoDoi = new IntersectionObserver(
      (muc) => {
        muc.forEach((m) => {
          if (m.isIntersecting) m.target.classList.add('lp-hien', 'lp-chay');
          else m.target.classList.remove('lp-chay');
        });
      },
      { threshold: 0.25 },
    );

    khung.forEach((k) => theoDoi.observe(k));
    return () => theoDoi.disconnect();
  }, []);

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

  /*
   * `lp-nen-toi` ghim cả khối này vào bảng màu tối, kể cả khi web đang ở chế
   * độ sáng. Ảnh nền là ảnh chụp ban ngày, nhưng chỗ đặt chữ thì luôn tối
   * vì có lớp phủ đè lên, nên chữ phải sáng ở cả hai chế độ. Nhờ lớp này mà
   * bên trong vẫn viết `text-gray-900` như mọi trang khác, không phải bịa
   * ra mã màu riêng.
   *
   * `-mt-16` kéo ảnh lên nằm dưới thanh menu cao 4rem. Thanh menu `sticky`
   * vẫn chiếm chỗ trong dòng chảy, nên kéo khối kế tiếp lên đúng chiều cao
   * đó là ảnh chạm mép trên màn hình mà thanh menu vẫn nổi bên trên.
   */
  return (
    <>
      <section className="lp-nen-toi lp-cao-man-hinh relative -mt-16 flex flex-col overflow-hidden bg-scrim">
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
          `pt-16` bù lại đúng phần `-mt-16` ở trên: không có nó thì khối chữ căn
          giữa theo cả chiều cao màn hình, tức bị thanh menu đè lệch lên một
          đoạn. Có nó thì chữ căn giữa đúng khoảng trống giữa menu và chân trang.
        */}
        <div className="relative flex flex-1 items-center pt-16">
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
              <h1 className="text-balance break-words text-4xl font-bold leading-snug tracking-tight text-gray-900 sm:text-5xl lg:text-6xl">
                {t('brand.slogan')}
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
      </section>

      {/*
        KHUNG KỂ CHUYỆN 1 — đăng tin nhanh.

        Ba khung xen kẽ nhau: khung này ảnh bên phải, khung 2 ảnh bên trái,
        khung 3 lại bên phải. Ba khung trả lời ba câu khác nhau — đăng thế
        nào, rồi sao nữa, gặp được thì làm gì — chứ không phải ba lần khen
        cùng một thứ.

        `bg-story` giờ là một màu THEO CHẾ ĐỘ — kem ấm #FBF3E8 ở chế độ
        sáng, #101A24 ở chế độ tối. Trước đây nó buộc phải tối ở cả hai chế
        độ vì ảnh webp chưa có kênh trong suốt: nền đen nằm sẵn trong tranh
        nên nền khung phải trùng đúng mã màu đó, lệch một chút là lộ ra một
        hình chữ nhật đậm hơn quanh chỗ đặt ảnh.

        Sáu tấm tranh đã được tách nền (xem `tach-nen.mjs`), chỉ còn con vật
        trên nền trong suốt, nên ràng buộc đó không còn. Cả khối vì thế bỏ
        `lp-nen-toi`: mọi `text-gray-900`, `text-gray-600` bên trong tự chạy
        theo chế độ của trang như các trang khác.

        Một chỗ PHẢI đổi theo: `text-action` thành `text-accent`. Cam gốc
        #E8912E trên nền kem chỉ được 2,4:1 — nó là màu NỀN của nút, không
        phải màu chữ. `accent` là bậc cam đã chỉnh riêng cho vai làm chữ:
        #A45E0F ở chế độ sáng (5,67:1 trên nền khung) và #E8912E ở chế độ
        tối (7,38:1).
        Thứ tự trong mã là CHỮ TRƯỚC ẢNH SAU, và đó cũng là thứ tự đọc trên
        điện thoại. Trên màn rộng lưới hai cột tự đặt chữ bên trái, ảnh bên
        phải — không cần đảo `order`, nên trình đọc màn hình và mắt người
        nhìn thấy cùng một trình tự.
      */}
      <section className="lp-chuyen overflow-hidden bg-story px-4 py-20 sm:px-6 sm:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="lp-hien-dan inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-accent">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <ellipse cx="12" cy="15.5" rx="5" ry="4.2" />
                <circle cx="5.5" cy="10" r="2.1" />
                <circle cx="9.3" cy="6" r="2.1" />
                <circle cx="14.7" cy="6" r="2.1" />
                <circle cx="18.5" cy="10" r="2.1" />
              </svg>
              {t('story.post.eyebrow')}
            </p>

            {/*
              `leading-snug` chứ không `leading-tight`, cùng lý do với tiêu đề
              ảnh bìa: tiếng Việt mang dấu ở cả hai phía con chữ, bóp dòng là
              dấu dòng trên chạm dấu dòng dưới.
            */}
            <h2 className="lp-hien-dan mt-4 text-balance break-words text-3xl font-bold leading-snug tracking-tight text-gray-900 [transition-delay:80ms] sm:text-4xl lg:text-[2.75rem]">
              {t('story.post.title')}
            </h2>

            <p className="lp-hien-dan mt-5 max-w-prose break-words text-base leading-relaxed text-gray-600 [transition-delay:160ms] sm:text-lg">
              {t('story.post.desc')}
            </p>

            <ul className="mt-8 grid gap-4">
              {['p1', 'p2', 'p3'].map((khoa, i) => (
                <li
                  key={khoa}
                  className="lp-hien-dan flex items-start gap-3 text-base leading-relaxed text-gray-700"
                  style={{ transitionDelay: `${240 + i * 80}ms` }}
                >
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-action/20" aria-hidden="true">
                    <svg className="h-3.5 w-3.5 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12.5l4.2 4.2L19 7" />
                    </svg>
                  </span>
                  {t(`story.post.${khoa}`)}
                </li>
              ))}
            </ul>

            <Link
              to="/new"
              className="lp-hien-dan mt-10 inline-flex items-center gap-2.5 rounded-full border border-action-border bg-action py-3.5 pl-7 pr-6 text-sm font-bold uppercase tracking-wide text-on-action transition-colors [transition-delay:480ms] hover:bg-action-dark sm:text-base"
            >
              {t('home.heroCta')}
              <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 12h15m0 0l-5.5-5.5M19 12l-5.5 5.5" />
              </svg>
            </Link>
          </div>

          {/*
            Hai khung ảnh chồng khít lên nhau, khung "mõm mở" bật tắt theo
            nhịp — xem khối CSS `.lp-chuyen` trong assets/tailwind.css.

            `aspect-[688/768]` đúng tỉ lệ gốc của ảnh, để chỗ này không co
            giãn lúc ảnh chưa về.

            `loading="lazy"` cho cả hai: khung này nằm dưới một màn hình đầy,
            tải sớm là giành băng thông với ảnh bìa — thứ người dùng đang
            nhìn. Trình duyệt vẫn nạp trước khi khung lọt vào tầm mắt, mà
            hiệu ứng thì chỉ chạy khi đã lọt vào.

            `alt=""` cho CẢ HAI khung: tranh thuần trang trí, mọi điều cần
            nói đã nằm ở cột chữ bên cạnh. Mô tả "chú chó lông vàng đang sủa"
            chỉ làm trình đọc màn hình đọc thừa một câu không dẫn tới đâu.
          */}
          <div className="lp-hien-dan relative mx-auto w-full max-w-[420px] [transition-delay:200ms]">
            {/*
              Vong tron net dut va quang sang am: hai thu nay VON NAM TRONG
              TRANH, va buoc tach nen da cat chung di cung voi nen den. Ve
              lai bang CSS thi duoc hai cai: chung doi mau theo che do sang
              toi, va duong net dut sac net o moi do phan giai.

              `aria-hidden` cho ca hai: thuan trang tri.
            */}
            <span
              className="pointer-events-none absolute inset-[16%] rounded-full bg-action/10 blur-2xl"
              aria-hidden="true"
            />
            <span
              className="pointer-events-none absolute inset-x-[2%] inset-y-[7%] rounded-full border-2 border-dashed border-accent/30"
              aria-hidden="true"
            />
            <div className="lp-thu lp-dong relative aspect-[688/768]">
              <img
                src="/pup-closed.webp"
                width={688}
                height={768}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full"
              />
              <img
                src="/pup-bark.webp"
                width={688}
                height={768}
                alt=""
                loading="lazy"
                decoding="async"
                className="lp-cho-sua lp-dong absolute inset-0 h-full w-full"
              />
            </div>

            {/*
              Bóng thoại phình ra từ GÓC DƯỚI PHẢI, tức từ phía cái mõm, và
              góc đó cũng là góc duy nhất không bo tròn — thành ra một cái
              đuôi chỉ về con chó mà không phải vẽ thêm hình nào.

              Màn hẹp thì dời lên góc trên trái: chỗ cũ nằm ở 72% bề ngang
              tính từ phải, trên khung ảnh 420px là lòi hẳn ra ngoài mép.
            */}
            <span
              className="lp-bong lp-dong absolute left-[2%] top-[4%] whitespace-nowrap rounded-[22px_22px_4px_22px] bg-action px-5 py-2.5 text-lg font-extrabold text-on-action shadow-lg sm:bottom-[82%] sm:left-auto sm:right-[72%] sm:top-auto sm:text-xl"
              aria-hidden="true"
            >
              {t('story.post.bark')}
            </span>
          </div>
        </div>
      </section>

      {/*
        KHUNG KỂ CHUYỆN 2 — tin tự đi tìm người.

        ĐẢO CHIỀU so với khung 1: ảnh bên trái, chữ bên phải.

        Thứ tự trong mã vẫn là CHỮ TRƯỚC ẢNH SAU, giống khung 1, và ảnh được
        đẩy sang cột trái bằng `lg:order-first`. Làm vậy chứ không đảo thứ tự
        thẻ, vì trên điện thoại hai khung phải đọc giống hệt nhau: chữ trên,
        con vật dưới. Đảo thẻ thì khung này mở đầu bằng một con mèo chình
        ình, còn trình đọc màn hình thì gặp ảnh trước cả tiêu đề.

        Mèo kêu CHẬM HƠN chó sủa — `lp-chuyen-cham` đổi nhịp từ 2,6 lên 3,4
        giây, và khung "mõm mở" dùng bộ khung hình riêng: một tiếng dài thay
        vì hai tiếng cộc lốc. Cùng một nhịp cho cả hai thì con mèo nhìn như
        đang sủa.
      */}
      <section className="lp-chuyen lp-chuyen-cham overflow-hidden bg-story px-4 py-20 sm:px-6 sm:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="lp-hien-dan inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-accent">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="M15.5 15.5L21 21" />
              </svg>
              {t('story.reach.eyebrow')}
            </p>

            <h2 className="lp-hien-dan mt-4 text-balance break-words text-3xl font-bold leading-snug tracking-tight text-gray-900 [transition-delay:80ms] sm:text-4xl lg:text-[2.75rem]">
              {t('story.reach.title')}
            </h2>

            <p className="lp-hien-dan mt-5 max-w-prose break-words text-base leading-relaxed text-gray-600 [transition-delay:160ms] sm:text-lg">
              {t('story.reach.desc')}
            </p>

            <ul className="mt-8 grid gap-4">
              {['p1', 'p2', 'p3'].map((khoa, i) => (
                <li
                  key={khoa}
                  className="lp-hien-dan flex items-start gap-3 text-base leading-relaxed text-gray-700"
                  style={{ transitionDelay: `${240 + i * 80}ms` }}
                >
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-action/20" aria-hidden="true">
                    <svg className="h-3.5 w-3.5 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12.5l4.2 4.2L19 7" />
                    </svg>
                  </span>
                  {t(`story.reach.${khoa}`)}
                </li>
              ))}
            </ul>

            {/*
              Nút VIỀN chứ không nút đặc, giống nút phụ ở ảnh bìa: khung 1 đã
              có nút cam "Đăng tin ngay" rồi. Hai nút đặc màu cam nằm trên
              cùng một trang thì cái thứ hai không còn là lời mời nữa, nó chỉ
              làm loãng cái thứ nhất.

              Viền lấy `gray-900` (gần trắng) — 16.25:1 trên nền khung, thừa
              xa ngưỡng 3:1 cho đường bao của một thứ bấm được.
            */}
            <Link
              to="/pets"
              className="lp-hien-dan mt-10 inline-flex items-center gap-2.5 rounded-full border-2 border-gray-900 px-6 py-3 text-sm font-bold uppercase tracking-wide text-gray-900 transition-colors [transition-delay:480ms] hover:bg-gray-900 hover:text-page sm:text-base"
            >
              {t('home.heroBrowse')}
              <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 12h15m0 0l-5.5-5.5M19 12l-5.5 5.5" />
              </svg>
            </Link>
          </div>

          {/*
            Bóng thoại "Meo meo~" nằm SẴN TRONG ẢNH, không phải thẻ HTML như
            khung 1. Cố ý: vòng tròn nét đứt chạy phía sau bóng, xoá bóng đi
            để thay bằng chữ HTML là thủng một khúc vòng tròn.

            Đổi lại, câu đó không dịch sang tiếng Anh được. Chấp nhận — nó là
            tiếng kêu của con mèo trong tranh, không phải câu chữ của web.

            Bóng cũng ĐỔI CHỖ giữa hai khung: khung kêu thì nó nhảy cao hơn.
            Thành ra nó tự nảy theo tiếng kêu mà không cần thêm hiệu ứng nào.
          */}
          <div className="lp-hien-dan relative mx-auto w-full max-w-[420px] [transition-delay:200ms] lg:order-first">
            {/*
              Vong tron net dut va quang sang am: hai thu nay VON NAM TRONG
              TRANH, va buoc tach nen da cat chung di cung voi nen den. Ve
              lai bang CSS thi duoc hai cai: chung doi mau theo che do sang
              toi, va duong net dut sac net o moi do phan giai.

              `aria-hidden` cho ca hai: thuan trang tri.
            */}
            <span
              className="pointer-events-none absolute inset-[16%] rounded-full bg-action/10 blur-2xl"
              aria-hidden="true"
            />
            <span
              className="pointer-events-none absolute inset-x-[7%] inset-y-[9%] rounded-full border-2 border-dashed border-accent/30"
              aria-hidden="true"
            />
            <div className="lp-thu lp-thu-meo lp-dong relative aspect-[781/820]">
              <img
                src="/cat-closed.webp"
                width={781}
                height={820}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full"
              />
              <img
                src="/cat-meow.webp"
                width={781}
                height={820}
                alt=""
                loading="lazy"
                decoding="async"
                className="lp-meo-keu lp-dong absolute inset-0 h-full w-full"
              />
            </div>
          </div>
        </div>
      </section>

      {/*
        KHUNG KỂ CHUYỆN 3 — nhận lại an toàn.

        Quay lại bố cục của khung 1: chữ trái, ảnh phải. Ba khung đi theo
        phải–trái–phải nên mắt có chỗ bám, mà vẫn không phải đảo thẻ.

        Đây là khúc cuối của mạch ba khung: đăng tin → tin tự đi tìm người
        → nhận bé về. Nội dung vì thế nói đúng ba thứ của khúc cuối, và cả
        ba đều là tính năng có thật chứ không phải lời hứa suông: mã xác
        nhận mười ký tự, nút báo cáo ngay trong tin, và nhãn đoàn tụ kèm
        hạn tự xoá 30 ngày (đúng câu `detail.resolvedExpiry` đang hiện ở
        trang chi tiết).

        Lời mời ở đây là một DÒNG CHỮ CÓ GẠCH CHÂN, không phải nút. Khung 1
        đã có nút cam đặc, khung 2 có nút viền; thêm cái nút thứ ba nữa thì
        trang thành ba lời mời ngang nhau, mà lời mời thật sự chỉ có một là
        "Đăng tin ngay". Chỗ này chỉ cần một lối thoát cho người đang gặp
        rắc rối, nên nó nhẹ hơn hẳn hai cái trên.
      */}
      <section className="lp-chuyen lp-chuyen-quan overflow-hidden bg-story px-4 py-20 sm:px-6 sm:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="lp-hien-dan inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-accent">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3l7.5 3v5.6c0 4.4-3.1 7.8-7.5 9-4.4-1.2-7.5-4.6-7.5-9V6L12 3z" />
                <path d="M8.8 12.2l2.3 2.3 4.1-4.4" />
              </svg>
              {t('story.safe.eyebrow')}
            </p>

            <h2 className="lp-hien-dan mt-4 text-balance break-words text-3xl font-bold leading-snug tracking-tight text-gray-900 [transition-delay:80ms] sm:text-4xl lg:text-[2.75rem]">
              {t('story.safe.title')}
            </h2>

            <p className="lp-hien-dan mt-5 max-w-prose break-words text-base leading-relaxed text-gray-600 [transition-delay:160ms] sm:text-lg">
              {t('story.safe.desc')}
            </p>

            <ul className="mt-8 grid gap-4">
              {['p1', 'p2', 'p3'].map((khoa, i) => (
                <li
                  key={khoa}
                  className="lp-hien-dan flex items-start gap-3 text-base leading-relaxed text-gray-700"
                  style={{ transitionDelay: `${240 + i * 80}ms` }}
                >
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-action/20" aria-hidden="true">
                    <svg className="h-3.5 w-3.5 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12.5l4.2 4.2L19 7" />
                    </svg>
                  </span>
                  {t(`story.safe.${khoa}`)}
                </li>
              ))}
            </ul>

            <Link
              to="/contact"
              className="lp-hien-dan mt-10 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-accent underline decoration-2 underline-offset-8 transition-colors [transition-delay:480ms] hover:text-gray-900 sm:text-base"
            >
              {t('story.safe.cta')}
              <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 12h15m0 0l-5.5-5.5M19 12l-5.5 5.5" />
              </svg>
            </Link>
          </div>

          {/*
            Tranh này HOÀ DẦN giữa hai khung chứ không bật tắt như hai khung
            trên — cả hai con vật đều xê dịch, bật tắt một cú là ra giật
            hình. Chi tiết nhịp nằm ở khối `.lp-chuyen-quan` trong
            assets/tailwind.css.

            `aspect-[770/864]` là cỡ ảnh sau hai lần sửa. Ảnh gốc là hai khung
            cạnh nhau, khung phải lệch sang trái 14px, nên lúc cắt đã bù đúng
            14px để hai khung chồng khít — đo bằng sai số tuyệt đối trên các
            dải nền, không phải ướm mắt.

            Rồi nới canvas thêm 48px mỗi bên: đo trên trang thật thì mép phải
            của ảnh có một dải TỐI HƠN nền bị cắt cụt, thành một bậc 8 nấc
            chạy dọc cạnh tranh. Phần nới thêm kéo dài điểm ảnh ở mép rồi vuốt
            dần về đúng màu nền, nên bậc đó không còn. Tranh gốc không bị động
            tới một điểm ảnh nào, và vì phần nới là màu phẳng nên ảnh còn NHẸ
            HƠN bản chưa nới.

            `alt=""` cho cả hai, giống hai khung trên: tranh thuần trang trí.
          */}
          <div className="lp-hien-dan relative mx-auto w-full max-w-[420px] [transition-delay:200ms]">
            {/*
              Vong tron net dut va quang sang am: hai thu nay VON NAM TRONG
              TRANH, va buoc tach nen da cat chung di cung voi nen den. Ve
              lai bang CSS thi duoc hai cai: chung doi mau theo che do sang
              toi, va duong net dut sac net o moi do phan giai.

              `aria-hidden` cho ca hai: thuan trang tri.
            */}
            <span
              className="pointer-events-none absolute inset-[16%] rounded-full bg-action/10 blur-2xl"
              aria-hidden="true"
            />
            <span
              className="pointer-events-none absolute inset-x-[6%] inset-y-[11%] rounded-full border-2 border-dashed border-accent/30"
              aria-hidden="true"
            />
            <div className="lp-thu lp-thu-doi lp-dong relative aspect-[770/864]">
              <img
                src="/duo-apart.webp"
                width={770}
                height={864}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full"
              />
              <img
                src="/duo-nuzzle.webp"
                width={770}
                height={864}
                alt=""
                loading="lazy"
                decoding="async"
                className="lp-doi-quan lp-dong absolute inset-0 h-full w-full"
              />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
