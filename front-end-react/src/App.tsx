import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import ChatWidget from './components/ChatWidget';
import ResolveNudge from './components/ResolveNudge';
import Toast from './components/Toast';
import { useI18n } from './i18n';
import { showToast } from './toast';
import auth, { useAuth, chuDau } from './auth';
import api from './api';
import type { PetType } from './types';

/*
 * Chế độ sáng / tối.
 *
 * KHÔNG dùng `prefers-color-scheme`, và đó là chủ ý — giống app di động: web
 * chỉ đi theo lựa chọn người dùng tự bấm, ai mới vào thì mặc định sáng. Lý do
 * là máy đặt chế độ tối không có nghĩa người ta muốn LostPets tối; lấy cài
 * đặt máy làm mặc định thì lần đầu mở web đã ra một bộ mặt mà họ chưa chọn.
 *
 * Giá trị nằm trên thuộc tính `data-theme` của <html>, và index.html có một
 * đoạn script đặt nó TRƯỚC khi React khởi động — nếu đợi React thì màn hình
 * loé trắng một nhịp rồi mới tối.
 *
 * Hai hàm dưới đây là nguồn duy nhất đọc/ghi chỗ lưu, để tên khoá
 * 'lostpets:theme' chỉ xuất hiện ở một chỗ (đoạn script trong index.html gõ
 * lại cùng tên khoá đó — chú thích bên ấy có nhắc).
 */
const KHOA_CHE_DO = 'lostpets:theme';

/** Hai chế độ màu. Web CHỈ nghe lựa chọn người dùng tự bấm, không đọc
 * prefers-color-scheme — xem ghi chú darkMode trong tailwind.config.ts. */
type CheDo = 'light' | 'dark';

function docCheDo(): CheDo {
  try {
    return localStorage.getItem(KHOA_CHE_DO) === 'dark' ? 'dark' : 'light';
  } catch {
    // Chặn cookie / chế độ ẩn danh thì localStorage ném lỗi. Không phải lý do
    // để cả trang trắng xoá.
    return 'light';
  }
}

function luuCheDo(cheDo: CheDo): void {
  try {
    localStorage.setItem(KHOA_CHE_DO, cheDo);
  } catch {
    // Không lưu được thì lần sau mở lại về sáng. Chấp nhận được.
  }
}

export default function App() {
  const { t, lang, setLang } = useI18n();
  const { user, isLoggedIn, isAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  /*
   * Đọc chỗ lưu ngay trong hàm khởi tạo state, không đọc trong useEffect.
   *
   * Đọc trong effect thì lượt vẽ đầu tiên luôn là chế độ sáng, rồi mới nhảy
   * sang tối — người đã chọn tối thấy loé một nhịp mỗi lần tải trang.
   */
  const [cheDo, setCheDo] = useState<CheDo>(docCheDo);

  useEffect(() => {
    document.documentElement.dataset.theme = cheDo;
    luuCheDo(cheDo);
  }, [cheDo]);

  // Lấy năm lúc chạy chứ không viết cứng: sang năm mà chân trang vẫn ghi
  // 2026 thì trông như web bỏ hoang.
  const year = new Date().getFullYear();

  /*
   * Hỏi lại máy chủ xem tài khoản giờ ra sao, mỗi lần mở trang.
   *
   * Tốn một lượt gọi cho người đã đăng nhập, đổi lại mọi thay đổi từ nơi khác
   * hiện ra sau một lần tải trang thay vì phải đăng xuất rồi đăng nhập lại.
   * Đã gặp thật: xác minh email trên điện thoại xong, trên web vẫn không thấy
   * mục Quản trị, vì web giữ bản sao cũ ghi role là 'user'.
   *
   * Hỏng thì im lặng bỏ qua: bản cũ vẫn dùng được, và token hết hiệu lực đã
   * có bộ chặn lỗi của axios lo. Không được chặn ai dùng web chỉ vì lượt làm
   * mới này thất bại.
   *
   * Mảng phụ thuộc rỗng: chạy đúng một lần lúc mở web. Để isLoggedIn vào đó
   * thì mỗi lần đăng nhập lại gọi thêm một lượt nữa, mà lượt đăng nhập vừa
   * rồi đã trả về tài khoản mới nhất.
   */
  useEffect(() => {
    let bo = false;

    const lamMoiTaiKhoan = async () => {
      if (!auth.isLoggedIn()) return;
      try {
        const { data } = await api.me();
        if (!bo && data._id) auth.setUser(data);
      } catch {
        /* mạng chập chờn hoặc máy chủ đang ngủ: giữ nguyên bản cũ */
      }
    };

    lamMoiTaiKhoan();
    return () => { bo = true; };
  }, []);

  // Chuyển trang thì đóng menu, tránh nó còn mở lơ lửng trên trang mới.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  /*
   * Đóng menu khi chạm ra ngoài hoặc bấm Escape.
   *
   * Chỉ gắn người nghe KHI menu đang mở, và gỡ ngay khi đóng. Gắn suốt đời
   * component thì mọi cú chạm trên web đều chạy qua đây, kể cả lúc không có
   * menu nào mở.
   */
  useEffect(() => {
    if (!menuOpen) return undefined;

    /*
     * e.target là EventTarget, không phải Node — nên phải ép kiểu cho
     * contains().
     *
     * Ép kiểu ở đây là đúng: người nghe gắn lên document nên mọi sự kiện đi
     * qua đây đều từ DOM. `instanceof Node` cũng được, nhưng nó thêm một
     * nhánh chạy cho một chuyện không xảy ra.
     */
    const chamRaNgoai = (e: MouseEvent) => {
      const el = accountRef.current;
      if (el && !el.contains(e.target as Node)) setMenuOpen(false);
    };
    const bamEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };

    document.addEventListener('click', chamRaNgoai);
    document.addEventListener('keydown', bamEscape);
    return () => {
      document.removeEventListener('click', chamRaNgoai);
      document.removeEventListener('keydown', bamEscape);
    };
  }, [menuOpen]);

  /*
   * Trang đón khách là một tấm ảnh phủ kín đúng một màn hình, không cuộn.
   *
   * Nó đổi ba thứ ở khung chung: thanh menu nổi trên ảnh thay vì có nền riêng,
   * logo phải lấy bản cho nền tối, và chân trang chung phải tắt đi vì trang
   * kia đã tự đặt hai đường dẫn ấy lên ảnh rồi.
   *
   * Trước đó chỗ này nghe sự kiện cuộn để trả thanh menu về nền đặc khi cuộn
   * qua khỏi ảnh. Bỏ hẳn: không còn gì để cuộn tới nữa, mà cái nền đặc ấy
   * chính là chỗ logo hỏng — thanh menu `bg-card/90` đè lên ảnh tối ra màu
   * xám, trong khi logo có đĩa trắng đặc bên trong vòng ngọc, nên đĩa trắng
   * lộ ra thành một mảng không ăn nhập. Trên các trang khác không thấy, vì ở
   * đó thanh menu nằm trên nền trắng nên đĩa trắng chìm vào nền.
   */
  const trangDonKhach = location.pathname === '/';

  /*
   * Thanh menu trang đón khách: trong suốt khi còn nằm trên ảnh bìa, nền
   * đặc khi đã cuộn qua khỏi ảnh.
   *
   * Đoạn ghi chú ngay trên kể rằng chỗ này TỪNG có một listener cuộn và đã
   * bỏ đi. Lý do bỏ vẫn đúng và vẫn được giữ: nền đặc `bg-card/90` đè lên
   * ảnh bìa tối thì ra màu xám, mà logo có đĩa trắng đặc bên trong vòng
   * ngọc nên đĩa đó lộ ra thành một mảng không ăn nhập.
   *
   * Khác ở chỗ: lần này thanh menu CHỈ đặc sau khi đã rời khỏi ảnh bìa,
   * nên nó không bao giờ nằm đè lên ảnh tối nữa. Lúc đó phía sau nó là ba
   * khung kể chuyện nền KEM — và đó mới là lý do phải làm: chữ sáng của
   * thanh menu gặp nền kem là biến mất.
   *
   * Mốc là `innerHeight - 64`: ảnh bìa cao đúng một màn hình, còn thanh
   * menu cao 64px và nằm đè lên ảnh (`-mt-16`).
   */
  const [quaAnhBia, setQuaAnhBia] = useState(false);
  useEffect(() => {
    if (!trangDonKhach) {
      setQuaAnhBia(false);
      return undefined;
    }
    const doc = () => setQuaAnhBia(window.scrollY > window.innerHeight - 64);
    doc();
    window.addEventListener('scroll', doc, { passive: true });
    window.addEventListener('resize', doc);
    return () => {
      window.removeEventListener('scroll', doc);
      window.removeEventListener('resize', doc);
    };
  }, [trangDonKhach]);

  const dangXuat = () => {
    setMenuOpen(false);
    auth.logout();
    showToast(t('auth.loggedOut'));
    if (['/me', '/profile', '/admin'].some((p) => location.pathname.startsWith(p))) {
      navigate('/');
    }
  };

  // Hai nút lọc trên thanh điều hướng sáng lên khi đang ở đúng bộ lọc đó.
  // So với '/pets' chứ không phải '/': '/' giờ là trang đón khách, danh sách
  // tin đã dọn sang '/pets'.
  const dangLoc = (type: PetType) =>
    location.pathname === '/pets' && new URLSearchParams(location.search).get('type') === type;

  const lopNutLoc = (dang: boolean, mauDang: string) =>
    'hidden sm:inline-flex px-3 py-2 rounded-lg text-sm font-medium transition-colors ' +
    (dang ? mauDang : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200');

  return (
    /*
     * Trang đón khách KHÔNG lấy `min-h-screen`.
     *
     * `min-h-screen` là 100vh, còn ảnh nền cao 100svh. Trên điện thoại hai số
     * này khác nhau đúng bằng chiều cao thanh địa chỉ, nên để cả hai thì trang
     * cao hơn ảnh một đoạn: cuộn xuống được một chút và lòi ra dải nền trắng
     * dưới đáy ảnh. Bỏ đi thì chiều cao trang do chính tấm ảnh quyết định.
     *
     * Các trang khác vẫn cần nó, để trang ít nội dung không bị chân trang
     * trôi lên lưng chừng màn hình.
     */
    <div id="app" className={'bg-page' + (trangDonKhach ? '' : ' min-h-screen')}>
      {/*
        `lp-nen-toi` ghim thanh menu vào bảng màu tối khi nó đang nằm trên ảnh.
        Nhờ vậy mọi `text-gray-500`, `bg-card`, `border-gray-100` bên trong tự
        đổi sang bản tối — không phải viết lại màu cho từng thứ một.

        Riêng nút "Đăng tin" không đổi gì, và đó là chủ ý: nó dùng `action`,
        mà `action` cố tình giống nhau ở cả hai bảng vì cam đã nổi sẵn trên cả
        nền trắng lẫn nền tối.

        Font thì không phải lo ở đây: Be Vietnam Pro là `fontFamily.sans`
        trong cấu hình, mà Tailwind đặt họ font đó thẳng lên thẻ <html>, nên
        cả web thừa hưởng.
      */}
      <nav
        className={
          'sticky top-0 z-50 transition-colors duration-300 ' +
          (trangDonKhach && !quaAnhBia
            ? 'lp-nen-toi bg-transparent'
            : 'bg-card/90 backdrop-blur-sm border-b border-gray-100 shadow-sm')
        }
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            {/*
              Hai bản logo, đổi theo chế độ — giống hệt app di động.

              App có sẵn logo-mark.png và logo-mark-dark.png, bản tối có vầng
              sáng xanh ngọc để nổi trên nền tối. Hai tệp ở đây chính là hai
              tệp đó, thu nhỏ về 128×128.

              Trước đó web dùng một ảnh logo khác hẳn app, và ở chế độ tối thì
              lấp thêm một đĩa trắng phía sau. Cả hai đều sai: đặt web cạnh app
              là ra hai logo khác nhau, mà cái đĩa trắng còn che mất vòng tròn
              xanh ngọc của logo.
            */}
            <img
              // Bản tối dùng cho CẢ chế độ tối lẫn trang đón khách: thứ quyết
              // định là nền ngay sau logo đang sáng hay tối, không phải chế độ
              // của cả web. Trang đón khách để chế độ sáng thì thanh menu vẫn
              // nằm trên ảnh chụp ban đêm.
              src={cheDo === 'dark' || (trangDonKhach && !quaAnhBia) ? '/logo-dark.png' : '/logo.png'}
              alt="LostPets"
              className="w-9 h-9"
            />
            <span className="text-lg font-bold text-gray-900 tracking-tight">LostPets</span>
          </Link>

          <div className="flex items-center gap-1 sm:gap-2">
            {/*
              Lối vào danh sách, không kèm bộ lọc nào.

              Hai nút cạnh nó đều đã gắn sẵn `?type=`, nên trước khi tách trang
              thì xem TẤT CẢ tin là việc không có nút nào làm được — phải bấm
              logo về trang chủ. Giờ logo dẫn sang trang đón khách, nên thiếu
              nút này là mất hẳn đường vào danh sách đầy đủ.
            */}
            <Link
              to="/pets"
              className={lopNutLoc(
                location.pathname === '/pets' && !new URLSearchParams(location.search).get('type'),
                'bg-gray-100 text-gray-900',
              )}
            >
              {t('nav.browse')}
            </Link>
            <Link to="/pets?type=lost" className={lopNutLoc(dangLoc('lost'), 'bg-lost-soft text-lost-text')}>
              {t('nav.lost')}
            </Link>
            <Link
              to="/pets?type=found"
              className={lopNutLoc(dangLoc('found'), 'bg-found-soft text-found-text')}
            >
              {t('nav.found')}
            </Link>

            {/* Đổi ngôn ngữ */}
            <div className="flex items-center bg-gray-100 rounded-full p-0.5 ml-1">
              {/*
                as const: hai mã này phải là đúng hai giá trị của kiểu Lang.

                Mảng chuỗi thường thì setLang(ma) nhận string, và thêm một mã
                thứ ba vào đây — 'ja' chẳng hạn — sẽ dựng được bình thường, rồi
                bấm vào là MỌI câu trên trang biến thành tên khoá dịch.
              */}
              {(['vi', 'en'] as const).map((ma) => (
                <button
                  key={ma}
                  type="button"
                  onClick={() => setLang(ma)}
                  // aria-pressed cho trình đọc màn hình biết nút nào đang
                  // chọn. Nhìn thì phân biệt được bằng nền trắng, nghe thì
                  // không — hai nút đọc lên giống hệt nhau.
                  aria-pressed={lang === ma}
                  className={
                    'px-2.5 py-1 rounded-full text-xs font-semibold transition-all ' +
                    (lang === ma
                      ? 'bg-card text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-600')
                  }
                >
                  {ma.toUpperCase()}
                </button>
              ))}
            </div>

            {/*
              Đổi chế độ sáng / tối.

              Một nút bật-tắt, không phải ba lựa chọn "sáng / tối / theo máy":
              web không đọc cài đặt máy, nên lựa chọn thứ ba không có gì để
              theo. Xem chú thích ở `docCheDo`.

              aria-pressed cho trình đọc màn hình biết đang ở chế độ nào —
              nhìn thì biết nhờ cả trang đổi màu, nghe thì không.
            */}
            <button
              type="button"
              onClick={() => setCheDo(cheDo === 'dark' ? 'light' : 'dark')}
              aria-pressed={cheDo === 'dark'}
              aria-label={t('theme.toggle')}
              title={t('theme.toggle')}
              className="ml-1 p-2 rounded-full text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors"
            >
              {cheDo === 'dark' ? (
                // Mặt trời: đang tối, bấm thì sang sáng
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" strokeWidth="1.8" />
                  <path
                    strokeLinecap="round"
                    strokeWidth="1.8"
                    d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6l1.4 1.4m10 10l1.4 1.4m0-12.8l-1.4 1.4m-10 10l-1.4 1.4"
                  />
                </svg>
              ) : (
                // Mặt trăng: đang sáng, bấm thì sang tối
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.8"
                    d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"
                  />
                </svg>
              )}
            </button>

            {/* Tài khoản: gom vào một nút avatar, thanh menu đỡ chật */}
            {!isLoggedIn ? (
              /*
               * Hai đường dẫn chứ không một.
               *
               * Trước đây chỉ có "Đăng nhập", nên người chưa có tài khoản
               * phải bấm vào đó rồi mới tìm thấy đường sang trang đăng ký —
               * một bước thừa đặt đúng chỗ người ta dễ bỏ đi nhất.
               *
               * "Đăng ký" để nhạt hơn "Đăng nhập": web này đăng tin KHÔNG
               * cần tài khoản, nên tài khoản là thứ nên có chứ không phải
               * cửa bắt buộc. Làm nó nổi bật là nói ngược với chính mình.
               */
              <>
                <Link
                  to="/login"
                  className="px-3 py-2 rounded-lg text-sm font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-200 transition-colors"
                >
                  {t('auth.loginBtn')}
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex px-3 py-2 rounded-lg text-sm font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-200 transition-colors"
                >
                  {t('auth.registerBtn')}
                </Link>
              </>
            ) : (
              <div className="relative ml-1" ref={accountRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((mo) => !mo)}
                  className={
                    'flex items-center gap-1.5 p-0.5 pr-1.5 rounded-full border-2 transition-all ' +
                    (menuOpen ? 'border-accent-border bg-accent-soft' : 'border-transparent hover:bg-gray-200')
                  }
                  aria-expanded={menuOpen}
                  aria-haspopup="true"
                  aria-label={t('nav.account')}
                >
                  {/*
                    Chữ trên dải cam→ngọc dùng `on-brand`, không dùng trắng.
                    Chữ trắng chỉ được 2.46:1 ở đầu dải và 3.09:1 ở chỗ cao
                    nhất; `on-brand` được tối thiểu 4.81:1 trên toàn dải.
                  */}
                  <span className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-orange to-brand-teal text-on-brand text-sm font-bold flex items-center justify-center shrink-0">
                    {chuDau(user && user.name)}
                  </span>
                  <svg
                    className={'w-3.5 h-3.5 text-gray-400 transition-transform ' + (menuOpen ? 'rotate-180' : '')}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-card rounded-2xl border border-gray-100 shadow-lg overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-gray-50">
                      <p className="text-sm font-bold text-gray-900 truncate">{user && user.name}</p>
                      <p className="text-xs text-gray-500 truncate">{user && user.email}</p>
                    </div>

                    <Link
                      to="/profile"
                      className={
                        'flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors ' +
                        (location.pathname === '/profile'
                          ? 'text-accent bg-accent-soft font-semibold'
                          : 'text-gray-600 hover:bg-gray-200')
                      }
                    >
                      <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="1.8"
                          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                        />
                      </svg>
                      {t('profile.link')}
                    </Link>

                    <Link
                      to="/me"
                      className={
                        'flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors ' +
                        (location.pathname === '/me'
                          ? 'text-accent bg-accent-soft font-semibold'
                          : 'text-gray-600 hover:bg-gray-200')
                      }
                    >
                      <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="1.8"
                          d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                        />
                      </svg>
                      {t('mine.link')}
                    </Link>

                    {isAdmin && (
                      <Link
                        to="/admin"
                        className={
                          'flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors ' +
                          (location.pathname === '/admin'
                            ? 'text-ai-text bg-ai-bg font-semibold'
                            : 'text-gray-600 hover:bg-gray-200')
                        }
                      >
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="1.8"
                            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                          />
                        </svg>
                        {t('admin.link')}
                      </Link>
                    )}

                    <div className="border-t border-gray-50">
                      <button
                        type="button"
                        onClick={dangXuat}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-600 hover:text-danger hover:bg-danger-soft transition-colors"
                      >
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="1.8"
                            d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                          />
                        </svg>
                        {t('auth.logout')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <Link
              to="/new"
              className="ml-1 inline-flex items-center gap-1.5 bg-action border border-action-border text-on-action px-4 py-2 rounded-full text-sm font-semibold hover:bg-action-dark transition-all shadow-sm hover:shadow-action-border/25 hover:shadow-md"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
              </svg>
              <span className="hidden sm:inline">{t('nav.post')}</span>
            </Link>
          </div>
        </div>
      </nav>

      {/*
        Dải nhắc đánh dấu đã đoàn tụ. Nằm NGAY TRÊN <main> chứ không nằm trong
        một trang nào: nó hỏi về tin của người dùng, mà người dùng thì đang ở
        bất cứ trang nào cũng được.
      */}
      <ResolveNudge />


      {/*
        Suspense là BẮT BUỘC vì router nạp từng trang thành tệp rời. Thiếu nó
        thì React ném lỗi ngay lần chuyển trang đầu tiên.

        Để trống chứ không hiện vòng xoay: mỗi trang đã có khung xương riêng
        của nó, mà tệp trang thì tải trong vài chục mili giây. Chèn thêm một
        vòng xoay ở đây là người dùng thấy hai lớp chờ nối nhau, nhìn chậm hơn
        thực tế.
      */}
      <main>
        <Suspense fallback={null}>
          <Outlet />
        </Suspense>
      </main>

      {/*
        Chân trang chỉ có đúng một đường dẫn quan trọng. Chính sách bảo mật
        phải tìm được từ mọi trang: Meta đòi vậy mới cho chuyển ứng dụng sang
        Live, và một chính sách phải bới mới ra thì cũng chẳng để làm gì.

        Cố ý tối giản, nhưng phải có đủ hai vế thì mới ra chân trang. Một
        đường dẫn lẻ loi giữa khoảng trắng trông như lập trình viên quên xoá,
        chứ không ra chủ ý.

        Trang đón khách TỪNG không lấy chân trang này mà tự đặt hai đường dẫn
        ấy lên đáy ảnh bìa, vì hồi đó cả trang chỉ dài đúng một màn hình —
        thêm chân trang vào thì phần lòi ra chỉ là một dải trắng kéo lê dưới
        tấm ảnh. Từ khi trang đó có mấy khung kể chuyện bên dưới thì nó cuộn
        thật, nên chân trang về đúng chỗ của nó và hai đường dẫn đè trên ảnh
        bìa bỏ đi được.
      */}
      {/*
        ĐƯỜNG KẺ nằm trong khối container chứ không phải viền của thẻ <footer>,
        và dùng khoá `divider` chứ không bậc `gray` nào.

        Hai chỗ đã sửa, cả hai đều do người dùng chỉ ra:

          1. Trước đây là `border-gray-100`. Bậc 100 (#F1F5F7) trên nền trang
             (#F7F7F3) chênh chưa tới một nấc nên gần như không thấy — chân
             trang trôi lửng, không ra là một lớp riêng. Cả bậc 200 lẫn 300 của
             thang `gray` cũng không hợp, vì chúng là xám ngả xanh còn nền ba
             khung kể chuyện là kem ấm. Xem khoá `divider` trong
             tailwind.config.ts.

          2. Viền của thẻ <footer> kéo hết bề ngang màn hình. Đặt đường kẻ vào
             trong container thì nó thụt vào bằng đúng mép chữ bên dưới.
      */}
      <footer className="mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="border-t border-divider" aria-hidden="true" />
          <div className="py-6 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-gray-500">© {year} LostPets</p>
            <div className="flex items-center gap-5">
              <Link to="/contact" className="text-xs text-gray-500 hover:text-gray-600 transition-colors">
                {t('nav.contact')}
              </Link>
              <Link to="/privacy" className="text-xs text-gray-500 hover:text-gray-600 transition-colors">
                {t('nav.privacy')}
              </Link>
            </div>
          </div>
        </div>
      </footer>

      <Toast />

      {/*
        Hộp trợ lý. Nằm ở khung chung chứ không trong một trang nào, vì nó phải
        mở được từ nút "Hỏi trợ lý" ở trang Liên hệ — trang đó không phải cha
        của nó nên không truyền prop xuống được. Trạng thái mở/đóng giữ trong
        chat.ts, xem ghi chú ở đầu file đó.
      */}
      <ChatWidget />
    </div>
  );
}
