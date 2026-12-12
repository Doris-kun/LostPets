import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errorMessage, errorStatus } from '../api';
import auth from '../auth';
import { useI18n } from '../i18n';
import { showToast } from '../toast';
import type { AuthResult } from '../types';

const O_NHAP =
  'w-full border border-gray-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none ' +
  'focus:ring-2 focus:ring-primary focus:border-transparent';

// Chờ bao lâu mới cho gửi lại thư. Máy chủ chỉ cho 5 lần mỗi giờ.
const CHO_GUI_LAI_GIAY = 60;

/*
 * Xác minh email, ba trạng thái:
 *
 *   dangChay  mở từ đường dẫn trong thư (?token=...) — tự xác minh.
 *   nhap      không có token, hoặc token hỏng — nhập mã 6 số trong thư.
 *   xong      đã xác minh.
 *
 * Trang đăng ký và đăng nhập đưa người dùng tới đây với ?email=... ngay sau
 * khi máy chủ gửi thư. Trước đây không có token là vào thẳng trạng thái HỎNG
 * và hiện "Đường dẫn không còn hiệu lực" — với người vừa đăng ký xong, chưa
 * bấm đường dẫn nào, câu đó vừa sai vừa làm họ hoảng. Giờ họ thấy ô nhập mã.
 */
export default function VerifyEmail() {
  const { t } = useI18n();
  const [searchParams] = useSearchParams();

  const token = searchParams.get('token') || '';

  /*
   * Ba trạng thái, khai thành liên hợp chứ không để string.
   *
   * Giao diện phân nhánh theo đúng ba giá trị này. Gõ 'xog' thay vì 'xong'
   * ở một trong mấy chỗ setTrangThai thì màn hình trắng trơn — không nhánh
   * nào khớp, và không có lỗi nào để lần theo.
   */
  const [trangThai, setTrangThai] = useState<'dangChay' | 'nhap' | 'xong'>(
    token ? 'dangChay' : 'nhap',
  );
  // Câu báo khi đường dẫn hỏng. Rỗng = mới tới, chưa có gì hỏng.
  const [loiLink, setLoiLink] = useState('');

  /*
   * Điền sẵn địa chỉ nếu nơi đưa tới đây biết nó — trang đăng ký và trang
   * đăng nhập đều biết. Bắt gõ lại một thứ vừa gõ xong là thêm một chỗ để gõ
   * sai.
   */
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [code, setCode] = useState('');
  const [loiMa, setLoiMa] = useState('');
  const [dangXacMinh, setDangXacMinh] = useState(false);
  const [dangGui, setDangGui] = useState(false);
  const [choGiay, setChoGiay] = useState(0);

  /*
   * CHỐT CHẶN CHẠY HAI LẦN — bắt buộc, không phải cẩn thận thừa.
   *
   * React 19 ở chế độ phát triển gắn component, tháo ra, rồi gắn lại để lộ
   * chỗ dọn dẹp thiếu. Nghĩa là effect chạy HAI LẦN.
   *
   * Mà mã xác minh dùng ĐÚNG MỘT LẦN: lượt gọi đầu tiêu mất nó, lượt thứ hai
   * nhận lỗi "mã không hợp lệ". Người dùng bấm đường dẫn trong thư, xác minh
   * thành công thật, nhưng màn hình hiện ra câu báo hỏng kèm ô gửi lại — rồi
   * họ gửi lại, bấm tiếp, lại hỏng y như vậy.
   *
   * Bản Vue không dính vì created() chỉ chạy một lần. Đây là chỗ khác biệt
   * giữa hai framework, không phải chỗ chép thiếu.
   *
   * useRef chứ không useState: cờ này phải có hiệu lực NGAY trong cùng một
   * lượt, state thì tới lần vẽ sau mới đổi — mà lúc đó lượt gọi thứ hai đã đi
   * rồi.
   */
  const daGoi = useRef(false);

  /*
   * Nhận token MỚI từ máy chủ.
   *
   * Vai trò trong token cũ đã lạc hậu — xác minh xong có thể vừa được cấp
   * quyền quản trị. Không nhận token mới thì người dùng phải tự đăng xuất rồi
   * đăng nhập lại mới thấy mục Quản trị.
   *
   * Hỏi CẢ token lẫn user, không chỉ token: hai trường này khai tuỳ chọn
   * trong AuthResult vì cùng một kiểu đó dùng cho cả phản hồi đăng ký — nơi
   * chỉ có verifyRequired và email. Thiếu một nửa mà vẫn gọi login() thì dựng
   * ra một phiên rỗng: isLoggedIn true mà mọi request đều 401.
   */
  const nhanKetQua = (data: AuthResult) => {
    if (data.token && data.user) auth.login(data.token, data.user);
    setTrangThai('xong');
  };

  useEffect(() => {
    if (!token || daGoi.current) return;
    daGoi.current = true;

    api
      .verifyEmail({ token })
      .then(({ data }) => nhanKetQua(data))
      .catch((err: unknown) => {
        setLoiLink(errorMessage(err) || t('verify.failed'));
        setTrangThai('nhap');
      });
    // t và nhanKetQua đổi theo mỗi lần vẽ, mà effect này phải chạy đúng một
    // lần cho mỗi token — daGoi ở trên đã chặn, nhưng khai thêm chúng vào đây
    // là mời người đọc sau gỡ chốt chặn đó ra.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Đếm ngược nút gửi lại.
  useEffect(() => {
    if (choGiay <= 0) return undefined;
    const id = setTimeout(() => setChoGiay((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [choGiay]);

  const xacMinhBangMa = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (dangXacMinh) return;

    const ma = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(ma)) {
      setLoiMa(t('forgot.codeFormat'));
      return;
    }

    setDangXacMinh(true);
    setLoiMa('');
    try {
      const { data } = await api.verifyEmail({ email: email.trim(), code: ma });
      nhanKetQua(data);
    } catch (err) {
      /*
       * 400 là "mã không đúng hoặc đã hết hạn" — câu của máy chủ nói rõ hơn
       * câu mặc định của mình, nên ưu tiên nó. Mã khác thì không: 500 trả ra
       * "Server error" bằng tiếng Anh, đem hiện thẳng là người đọc không hiểu.
       */
      const status = errorStatus(err);
      if (status === 400) setLoiMa(errorMessage(err) || t('auth.failed'));
      else if (status === 429) setLoiMa(t('auth.tooMany'));
      else setLoiMa(t('auth.failed'));
    } finally {
      setDangXacMinh(false);
    }
  };

  const guiLai = async () => {
    if (dangGui || choGiay > 0) return;
    if (!email.trim()) {
      document.getElementById('email')?.focus();
      return;
    }
    setDangGui(true);
    try {
      const { data } = await api.resendVerification({ email: email.trim() });
      showToast(data.message);
      // Thư mới thì mã cũ chết ngay, nên xoá ô nhập — để lại là người dùng
      // bấm Xác minh với một mã đã hết hiệu lực.
      setCode('');
      setChoGiay(CHO_GUI_LAI_GIAY);
    } catch (err) {
      showToast(errorStatus(err) === 429 ? t('auth.tooMany') : t('auth.failed'), 'error');
    } finally {
      setDangGui(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <h1 className="text-2xl font-bold text-gray-900 text-center">{t('verify.title')}</h1>

      <div className="mt-7 bg-card rounded-2xl border border-gray-100 shadow-sm p-6">
        {trangThai === 'dangChay' && (
          <p className="text-gray-600 text-center">{t('verify.working')}</p>
        )}

        {trangThai === 'xong' && (
          <div className="text-center">
            <p className="text-gray-700 leading-relaxed">{t('verify.done')}</p>
            <Link
              to="/"
              className="inline-block mt-5 bg-action border border-action-border text-on-action rounded-xl px-5 py-2.5 text-sm font-bold hover:bg-action-dark transition-colors"
            >
              {t('verify.goHome')}
            </Link>
          </div>
        )}

        {trangThai === 'nhap' && (
          <form onSubmit={xacMinhBangMa} className="space-y-4">
            <p className="text-sm text-gray-600 leading-relaxed" aria-live="polite">
              {loiLink || t('verify.codeIntro')}
            </p>

            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t('verify.resendLabel')}
              </label>
              <input
                id="email" name="email" type="email" required autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={O_NHAP}
              />
            </div>

            <div>
              <label htmlFor="code" className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t('verify.code')}
              </label>
              {/* Cùng cách với ô mã ở trang quên mật khẩu — xem chú thích ở đó. */}
              <input
                id="code" name="code" type="text" required
                inputMode="numeric" autoComplete="one-time-code" maxLength={7}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
                className={O_NHAP + ' text-center text-lg font-bold tracking-[0.4em]'}
              />
              <p className="text-xs text-gray-500 mt-1.5">{t('verify.codeHint')}</p>
            </div>

            {loiMa && <p className="text-sm text-danger" role="alert">{loiMa}</p>}

            <button
              type="submit"
              disabled={dangXacMinh}
              className="w-full bg-action border border-action-border text-on-action rounded-xl py-2.5 text-sm font-bold hover:bg-action-dark disabled:opacity-50 transition-colors"
            >
              {dangXacMinh ? t('verify.working') : t('verify.submit')}
            </button>

            {/*
              Gửi lại đặt ngay đây, vì lý do hỏng hay gặp nhất là mã hoặc đường
              dẫn đã quá hạn. Bắt người ta đi tìm nút gửi lại ở chỗ khác thì
              phần lớn sẽ bỏ cuộc.
            */}
            <button
              type="button"
              onClick={guiLai}
              disabled={dangGui || choGiay > 0}
              className="w-full text-sm font-semibold text-accent hover:underline disabled:text-gray-500 disabled:no-underline"
            >
              {dangGui
                ? t('verify.sending')
                : choGiay > 0
                  ? t('verify.resendIn', { s: choGiay })
                  : t('verify.resend')}
            </button>
          </form>
        )}
      </div>

      {/*
        Nói rõ phải xác minh mới đăng nhập được, nhưng đăng tin thì không cần
        tài khoản — để người đang vội tìm thú cưng không tưởng mình bị chặn
        hẳn.
      */}
      <p className="text-xs text-gray-500 text-center mt-5 leading-relaxed">{t('verify.note')}</p>
    </div>
  );
}
