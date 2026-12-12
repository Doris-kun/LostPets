import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import api, { errorMessage, errorStatus } from '../api';
import auth from '../auth';
import SocialLogin from '../components/SocialLogin';
import { useI18n } from '../i18n';
import { showToast } from '../toast';
import type { User } from '../types';

const O_NHAP =
  'w-full border border-gray-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none ' +
  'focus:ring-2 focus:ring-primary focus:border-transparent transition';

/*
 * Hai hàm bóc thân lỗi 403 "chưa xác minh email".
 *
 * Bản cũ viết `const data = (err.response && err.response.data) || {}` rồi
 * đọc data.verifyRequired và data.email thẳng ra. Chạy đúng, nhưng chỉ vì
 * khối catch không bao giờ nhận thứ gì khác axios — một điều kiện không ai
 * ghi ở đâu cả.
 *
 * Không gom vào api.ts cùng errorStatus/errorMessage: hai trường này chỉ
 * xuất hiện ở ĐÚNG một phản hồi lỗi của một endpoint. Đẩy lên tệp dùng
 * chung là mời mọi nơi khác đi tìm chúng trong những thân lỗi không có.
 */
const thanLoi = (err: unknown): Record<string, unknown> => {
  if (!axios.isAxiosError(err)) return {};
  const than: unknown = err.response?.data;
  return than && typeof than === 'object' ? (than as Record<string, unknown>) : {};
};

const laChuaXacMinh = (err: unknown): boolean => Boolean(thanLoi(err).verifyRequired);

const emailTrongLoi = (err: unknown): string => {
  const { email } = thanLoi(err);
  return typeof email === 'string' ? email : '';
};

export default function Login() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  /*
   * Quay lại đúng chỗ người dùng đang định tới.
   *
   * router.tsx đẩy họ sang đây kèm ?next=<đường cũ> khi họ bấm vào một trang
   * cần đăng nhập. Không đọc lại thì đăng nhập xong họ bị ném về trang chủ và
   * phải tự đi tìm lại chỗ mình đang làm dở.
   */
  const diTiep = () => navigate(searchParams.get('next') || '/');

  // SocialLogin đã tự lưu phiên, ở đây chỉ còn việc chào và chuyển trang.
  const sauKhiDangNhapMangXaHoi = (user: User) => {
    showToast(`${t('auth.welcome')} ${user.name}`);
    diTiep();
  };

  const gui = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      // trim ở đây thay cho v-model.trim của Vue: người dùng chép email từ
      // nơi khác hay dính một khoảng trắng ở cuối, mà server thì so khớp
      // chính xác.
      const { data } = await api.login({ email: email.trim(), password });
      /*
       * Kiểm token và user trước khi dựng phiên.
       *
       * AuthResult khai cả hai là tuỳ chọn, vì máy chủ có đường trả
       * { verifyRequired, email, message } mà không có token. Nhánh đó đã xử
       * lý riêng ở trên, nên tới đây lẽ ra luôn có đủ — nhưng "lẽ ra" là điều
       * đúng ở phía máy chủ hôm nay, không phải điều kiểu dữ liệu bảo đảm.
       *
       * Thiếu mà cứ gọi auth.login(undefined, undefined) thì nó chạy êm, phiên
       * không dựng được, giao diện vẫn hiện "khách" và người dùng đứng im
       * không hiểu chuyện gì. Bản mobile đã dính đúng lỗi này một lần.
       */
      if (!data.token || !data.user) {
        setError(t('auth.failed'));
        return;
      }
      auth.login(data.token, data.user);
      showToast(`${t('auth.welcome')} ${data.user.name}`);
      diTiep();
    } catch (err) {
      const status = errorStatus(err);

      /*
       * Chưa xác minh email là chuyện KHÁC HẲN sai mật khẩu.
       *
       * Gộp vào "sai thông tin đăng nhập" thì người dùng gõ lại mật khẩu đúng
       * mười lần vẫn không vào được mà không hiểu vì sao. Server trả 403 kèm
       * verifyRequired và sẵn cả email, nên chỉ việc đưa họ sang chỗ gửi lại
       * thư.
       */
      if (status === 403 && laChuaXacMinh(err)) {
        showToast(errorMessage(err), 'error');
        navigate(`/verify-email?email=${encodeURIComponent(emailTrongLoi(err))}`);
        return;
      }
      if (status === 401) setError(t('auth.wrongCredentials'));
      else if (status === 429) setError(t('auth.tooMany'));
      else if (status === 503) setError(t('auth.disabled'));
      else setError(t('auth.failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">{t('auth.loginTitle')}</h1>
        <p className="text-sm text-gray-500 mt-1">{t('auth.loginSubtitle')}</p>
      </div>

      <form onSubmit={gui} className="bg-card rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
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

        <div>
          <label htmlFor="password" className="block text-sm font-semibold text-gray-700 mb-1.5">
            {t('auth.password')}
          </label>
          <input
            id="password" name="password" type="password" required autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={O_NHAP}
          />
        </div>

        {error && (
          <p className="text-sm text-danger-dark bg-danger-soft border border-danger-border rounded-xl px-4 py-3">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-action border border-action-border text-on-action py-3 rounded-2xl font-bold text-sm hover:bg-action-dark disabled:opacity-50 transition-all shadow-sm"
        >
          {loading ? t('auth.loggingIn') : t('auth.loginBtn')}
        </button>

        <p className="text-sm text-gray-500 text-center">
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="text-accent font-semibold hover:underline">
            {t('auth.registerBtn')}
          </Link>
        </p>
        <p className="text-sm text-center">
          <Link to="/forgot-password" className="text-gray-500 hover:text-gray-600 transition-colors">
            {t('forgot.link')}
          </Link>
        </p>

        <SocialLogin onDone={sauKhiDangNhapMangXaHoi} />
      </form>

      <p className="text-xs text-gray-500 text-center mt-4">{t('auth.optionalNote')}</p>
    </div>
  );
}
