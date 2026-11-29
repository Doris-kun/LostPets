import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import api from '../api';
import PetPhoto from '../components/PetPhoto.jsx';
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
 * Bốn ô bên phải KHÔNG phải hình trang trí — mỗi ô là một lối đi và mỗi ô lấy
 * dữ liệu thật: hai ô ảnh dẫn vào đúng loại tin đó, ô số đếm tin đã đoàn tụ, ô
 * cuối mở thẳng chế độ bản đồ. Ảnh trang trí thì đẹp một lần rồi thôi, còn bốn
 * ô này càng nhiều tin càng có việc.
 *
 * Màu lấy từ bảng của app chứ không bê màu của ảnh mẫu: bốn tông nhạt có sẵn
 * (cam, hổ phách, ngọc, navy) đủ cho bốn ô, và web vẫn đứng cạnh app là một bộ.
 */

/*
 * Một ô ảnh trong lưới.
 *
 * Để ngoài component trang vì nó không đụng tới state nào — nhận vào một tin
 * rồi vẽ ra, hết.
 *
 * `cao` cho ô chiếm phần còn lại của cột. Hai cột so le nhau là nhờ mỗi cột có
 * đúng một ô mang cờ này, và hai ô đó nằm ở hai hàng khác nhau.
 */
function OAnh({ to, nhan, nen, vien, pet, loai, cao = false }) {
  return (
    <Link
      to={to}
      className={
        'group flex flex-col overflow-hidden rounded-2xl border transition-colors ' +
        `${vien} ${nen} ` +
        (cao ? 'flex-1 min-h-[15rem]' : 'min-h-[10rem]')
      }
    >
      <p className="px-5 pt-5 pb-3 text-base font-bold text-gray-900 break-words">{nhan}</p>
      <div className="flex-1 overflow-hidden">
        {/*
          `label={false}`: ô ảnh trống trong khung nhỏ này mà kèm cả dòng chữ
          "Chưa có ảnh" thì chữ chen với cái nhãn ngay phía trên.

          width 600 vì khung rộng nhất cũng chỉ khoảng 300px CSS — tải gấp đôi
          cho màn Retina là đủ nét, lấy ảnh gốc về đây là tải thừa.
        */}
        <PetPhoto
          src={pet ? pet.image : ''}
          alt=""
          type={loai}
          label={false}
          width={600}
          imgClass="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      </div>
    </Link>
  );
}

export default function Landing() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [found, setFound] = useState(null);
  const [lost, setLost] = useState(null);
  const [reunited, setReunited] = useState(null);

  /*
   * Ba lượt gọi, mỗi lượt `limit: 1`, chạy song song. Nhìn thì tốn, thực ra
   * mỗi lượt chỉ lấy một tin và một con số đếm.
   */
  useEffect(() => {
    let bo = false;

    Promise.all([
      api.getPets({ type: 'found', resolved: 'false', limit: 1 }),
      api.getPets({ type: 'lost', resolved: 'false', limit: 1 }),
      api.getPets({ resolved: 'true', limit: 1 }),
    ])
      .then(([a, b, c]) => {
        if (bo) return;
        setFound(a.data.pets[0] || null);
        setLost(b.data.pets[0] || null);
        setReunited(c.data.total);
      })
      .catch(() => {
        /*
         * Nuốt lỗi, không hiện gì.
         *
         * Đây là trang dẫn vào web. Máy chủ trục trặc thì thứ người dùng cần
         * là đường đi tiếp, không phải một dòng báo lỗi đỏ ngay chỗ đập vào
         * mắt đầu tiên. Các ô tự lùi về bản không ảnh, không số, và mọi đường
         * dẫn vẫn bấm được.
         */
      });

    return () => {
      bo = true;
    };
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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <section className="grid gap-8 lg:grid-cols-2 lg:gap-10 lg:items-center">
        <div className="min-w-0">
          {/*
            `font-bold` (700) chứ không nặng hơn: font ở đây là font hệ thống,
            phần lớn máy không có sẵn nét 800 nên trình duyệt tự bôi đậm lấy,
            chữ to mà bôi đậm giả thì rìa nhoè.

            `leading-tight` chứ không chặt hơn: tiếng Việt có dấu thanh đặt
            trên chữ hoa, dòng quá chặt là cắt mất dấu.

            `text-balance` chia các dòng cho đều nhau thay vì để dòng cuối trơ
            một hai chữ.
          */}
          <h1 className="text-balance uppercase text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 tracking-tight leading-tight break-words">
            {t('home.heroTitle')}
          </h1>
          <p className="mt-5 text-base sm:text-lg text-gray-600 leading-relaxed max-w-prose break-words">
            {t('home.heroSub')}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              to="/new"
              className="inline-flex items-center gap-2.5 bg-primary text-on-primary pl-7 pr-6 py-3.5 rounded-full text-sm sm:text-base font-bold tracking-wide uppercase hover:bg-primary-dark transition-colors"
            >
              {t('home.heroCta')}
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 12h15m0 0l-5.5-5.5M19 12l-5.5 5.5" />
              </svg>
            </Link>

            {/*
              Lối đi thứ hai, cho người vào đây để TÌM chứ không phải để đăng.
              Thiếu nó thì trang này chỉ có đúng một cửa ra, mà cửa đó lại dẫn
              sang biểu mẫu — người đang đi tìm con vật của mình phải tự mò
              trên thanh menu.
            */}
            <Link
              to="/pets"
              className="inline-flex items-center gap-2 border-2 border-gray-400 text-gray-700 px-6 py-3 rounded-full text-sm sm:text-base font-bold tracking-wide uppercase hover:border-gray-500 hover:bg-gray-50 transition-colors"
            >
              {t('home.heroBrowse')}
            </Link>
          </div>
        </div>

        {/*
          Hai cột cao thấp so le, không phải lưới 2×2 đều tăm tắp: ô cao đứng
          cạnh ô thấp thì mắt đi theo đường gấp khúc và dừng lại lâu hơn.
        */}
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-4">
            <OAnh
              to="/pets?type=found"
              nhan={t('home.heroFound')}
              nen="bg-found-soft"
              vien="border-found-border"
              pet={found}
              loai="found"
              cao
            />
            <OAnh
              to="/pets?type=lost"
              nhan={t('home.heroLost')}
              nen="bg-lost-soft"
              vien="border-lost-border"
              pet={lost}
              loai="lost"
            />
          </div>

          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-secret-border bg-secret-soft px-5 py-6">
              <p className="text-3xl lg:text-4xl font-bold text-gray-900 tracking-tight tabular-nums">
                {reunited === null ? '—' : `${reunited}+`}
              </p>
              <p className="text-sm text-gray-600 mt-1.5 break-words">{t('home.heroReunited')}</p>
            </div>

            {/*
              Mở thẳng chế độ bản đồ bằng query, không phải bằng state truyền
              qua navigate: đường dẫn /pets?view=map chia sẻ được, mà tải lại
              trang cũng giữ nguyên chế độ.
            */}
            <button
              type="button"
              onClick={() => navigate('/pets?view=map')}
              className="flex-1 min-h-[11rem] rounded-2xl border border-primary-border bg-primary-soft px-5 py-5 text-left hover:border-primary transition-colors"
            >
              <p className="text-base font-bold text-gray-900 break-words">{t('home.heroNearby')}</p>
              {/*
                Hình bản đồ vẽ tay bằng SVG, không phải ảnh chụp bản đồ thật:
                một ô bản đồ thật ở đây là thêm một lượt tải mạng chỉ để làm nền
                cho một cái nút.
              */}
              <svg className="mt-3 w-full h-24" viewBox="0 0 160 96" fill="none" aria-hidden="true">
                <g stroke="currentColor" className="text-primary/30" strokeWidth="6" strokeLinecap="round">
                  <path d="M0 26h160M0 68h160M38 0v96M112 0v96" />
                </g>
                <circle cx="80" cy="47" r="15" className="fill-primary" />
                <g className="fill-primary-soft">
                  <ellipse cx="76" cy="43" rx="2.3" ry="3" />
                  <ellipse cx="84" cy="43" rx="2.3" ry="3" />
                  <ellipse cx="70.5" cy="47.5" rx="2.2" ry="2.9" />
                  <ellipse cx="89.5" cy="47.5" rx="2.2" ry="2.9" />
                  <path d="M80 49.5c-3.2 0-5.8 2.3-5.8 4.9 0 2.4 1.9 4.2 4.6 4.2h2.4c2.7 0 4.6-1.8 4.6-4.2 0-2.6-2.6-4.9-5.8-4.9z" />
                </g>
              </svg>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
