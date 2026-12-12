import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage, errorStatus } from '../api';
import { useI18n } from '../i18n';
import { showToast } from '../toast';

const O_NHAP =
  'w-full border border-gray-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none ' +
  'focus:ring-2 focus:ring-primary focus:border-transparent';

const NUT_CHINH =
  'w-full bg-action border border-action-border text-on-action rounded-xl py-2.5 text-sm font-bold ' +
  'hover:bg-action-dark disabled:opacity-50 transition-colors';

// Chờ bao lâu mới cho gửi lại mã. Máy chủ chỉ cho 5 lần gửi mỗi giờ; không
// chờ thì người sốt ruột bấm liền mấy lần là tự khoá mình một tiếng.
const CHO_GUI_LAI_GIAY = 60;

/*
 * Quên mật khẩu, HAI BƯỚC trên cùng một trang:
 *
 *   1. Nhập email -> máy chủ gửi thư có mã 6 số (kèm đường dẫn).
 *   2. Nhập mã + mật khẩu mới -> đổi xong, sang trang đăng nhập.
 *
 * Không tách bước 2 ra trang riêng: email phải đi cùng mã lên máy chủ, giữ
 * trong state thì người dùng không phải gõ lại. Đường dẫn trong thư vẫn mở
 * trang /reset-password như cũ — app điện thoại dùng đường đó.
 */
export default function ForgotPassword() {
  const { t } = useI18n();
  const navigate = useNavigate();

  // Hai bước trên cùng một trang. Liên hợp chứ không string: gõ sai một
  // trong hai giá trị là màn hình không khớp nhánh nào, hiện ra trắng trơn.
  const [buoc, setBuoc] = useState<'email' | 'ma'>('email');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [choGiay, setChoGiay] = useState(0);

  // Đếm ngược nút "Gửi lại mã".
  useEffect(() => {
    if (choGiay <= 0) return undefined;
    const id = setTimeout(() => setChoGiay((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [choGiay]);

  const loiGui = (err: unknown): string => {
    const status = errorStatus(err);
    if (status === 429) return t('auth.tooMany');
    // 503 chỉ tính là "chưa bật" khi chính back-end nói vậy (có message).
    // 503 trơn là Render đang khởi động hoặc đang deploy — báo "chưa bật"
    // lúc đó là nói sai, người dùng sẽ bỏ đi thay vì thử lại.
    if (status === 503 && errorMessage(err)) return t('forgot.disabled');
    return t('auth.failed');
  };

  const guiMa = async (e?: FormEvent<HTMLFormElement>) => {
    if (e) e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.forgotPassword({ email: email.trim() });
      /*
       * Hiện thẳng câu của máy chủ, đừng tự chế câu khác.
       *
       * Máy chủ cố ý trả về CÙNG MỘT CÂU dù email có tài khoản hay không — để
       * người lạ không dò được địa chỉ nào đã đăng ký. Vì vậy bước 2 cũng
       * luôn hiện ra, kể cả khi email không có tài khoản.
       */
      setMessage(data.message);
      if (buoc === 'ma') showToast(data.message);
      setBuoc('ma');
      setChoGiay(CHO_GUI_LAI_GIAY);
    } catch (err) {
      setError(loiGui(err));
    } finally {
      setLoading(false);
    }
  };

  const datLai = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;

    const ma = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(ma)) {
      setError(t('forgot.codeFormat'));
      return;
    }
    // Kiểm trùng khớp ở đây: máy chủ không biết người ta gõ nhầm hay đổi ý.
    if (password !== confirm) {
      setError(t('reset.mismatch'));
      return;
    }

    setLoading(true);
    setError('');
    try {
      await api.resetPassword({ email: email.trim(), code: ma, password });
      showToast(t('reset.done'));
      navigate('/login');
    } catch (err) {
      const status = errorStatus(err);
      const msg = errorMessage(err);
      // 400 có hai nghĩa: mã sai/hết hạn, hoặc mật khẩu quá ngắn. Máy chủ nói
      // rõ từng trường hợp nên dùng thẳng câu của nó.
      if (status === 400) setError(msg || t('auth.failed'));
      else if (status === 429) setError(t('auth.tooMany'));
      else setError(t('auth.failed'));
    } finally {
      setLoading(false);
    }
  };

  const doiEmail = () => {
    setBuoc('email');
    setCode('');
    setPassword('');
    setConfirm('');
    setError('');
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <h1 className="text-2xl font-bold text-gray-900 text-center">{t('forgot.title')}</h1>

      {buoc === 'email' ? (
        <>
          <p className="text-sm text-gray-500 text-center mt-2">{t('forgot.subtitle')}</p>

          <form onSubmit={guiMa} className="mt-7 bg-card rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t('auth.email')}
              </label>
              <input
                id="email" name="email" type="email" required autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={O_NHAP}
              />
            </div>

            {error && <p className="text-sm text-danger" role="alert">{error}</p>}

            <button type="submit" disabled={loading} className={NUT_CHINH}>
              {loading ? t('forgot.sending') : t('forgot.submit')}
            </button>

            <p className="text-sm text-gray-500 text-center">
              <Link to="/login" className="text-accent font-semibold hover:underline">
                {t('forgot.backToLogin')}
              </Link>
            </p>
          </form>
        </>
      ) : (
        <>
          {/* aria-live: trình đọc màn hình đọc lên ngay khi chuyển sang bước 2. */}
          <p className="text-sm text-gray-500 text-center mt-2 leading-relaxed" aria-live="polite">
            {message}
          </p>

          <form onSubmit={datLai} className="mt-7 bg-card rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div>
              <label htmlFor="code" className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t('forgot.code')}
              </label>
              {/*
                one-time-code: điện thoại tự gợi ý mã vừa nhận ngay trên bàn
                phím. inputMode numeric: mở bàn phím số. Không dùng
                type="number" — nó nuốt số 0 ở đầu mã và hiện nút tăng giảm.
              */}
              <input
                id="code" name="code" type="text" required
                inputMode="numeric" autoComplete="one-time-code" maxLength={7}
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
                className={O_NHAP + ' text-center text-lg font-bold tracking-[0.4em]'}
              />
              <p className="text-xs text-gray-500 mt-1.5">{t('forgot.codeHint')}</p>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t('reset.newPassword')}
              </label>
              <input
                id="password" name="password" type="password" required minLength={6} autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={O_NHAP}
              />
              <p className="text-xs text-gray-500 mt-1.5">{t('auth.passwordHint')}</p>
            </div>

            <div>
              <label htmlFor="password2" className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t('reset.confirm')}
              </label>
              <input
                id="password2" name="password2" type="password" required autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={O_NHAP}
              />
            </div>

            {error && <p className="text-sm text-danger" role="alert">{error}</p>}

            <button type="submit" disabled={loading} className={NUT_CHINH}>
              {loading ? t('reset.saving') : t('reset.submit')}
            </button>

            <div className="flex items-center justify-between gap-3 text-sm">
              <button
                type="button"
                onClick={() => guiMa()}
                disabled={loading || choGiay > 0}
                className="font-semibold text-accent hover:underline disabled:text-gray-500 disabled:no-underline"
              >
                {choGiay > 0 ? t('forgot.resendIn', { s: choGiay }) : t('forgot.resend')}
              </button>
              <button type="button" onClick={doiEmail} className="text-gray-500 hover:text-gray-700 hover:underline">
                {t('forgot.changeEmail')}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
