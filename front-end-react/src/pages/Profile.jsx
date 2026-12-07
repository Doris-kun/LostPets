import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import api from '../api';
import auth, { useAuth, chuDau } from '../auth';
import { useI18n } from '../i18n';
import { showToast } from '../toast';

/*
 * Trang hồ sơ: CHỈ XEM.
 *
 * Máy chủ chưa có API sửa tên, đổi email hay đổi mật khẩu — chỉ có GET
 * /auth/me. Nên trang này không vẽ ô nhập nào cả. Vẽ một ô "Sửa tên" mà bấm
 * lưu không đi đâu thì còn tệ hơn không có: người dùng tưởng đã đổi xong.
 *
 * Thông tin tài khoản đọc qua useAuth() chứ không tự gọi /auth/me: App đã gọi
 * một lần lúc mở web và cập nhật vào auth rồi. Gọi thêm ở đây là hai lượt hỏi
 * cùng một câu.
 */
export default function Profile() {
  const { t } = useI18n();
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();

  // null = đang tải, mảng = đã có. Tách riêng cờ lỗi để lỗi mạng KHÔNG hiện
  // thành "0 tin" — nói sai sự thật, người dùng tưởng tin của họ đã mất.
  const [pets, setPets] = useState(null);
  const [loi, setLoi] = useState(false);

  useEffect(() => {
    let bo = false;
    api
      .myPets()
      .then(({ data }) => { if (!bo) setPets(data.pets || []); })
      .catch(() => { if (!bo) setLoi(true); });
    return () => { bo = true; };
  }, []);

  const dangXuat = () => {
    auth.logout();
    showToast(t('auth.loggedOut'));
    navigate('/');
  };

  /*
   * Phiên hết hạn giữa chừng (bộ chặn 401 của axios gọi auth.logout) thì
   * useAuth vẽ lại với user = null. Đưa về trang đăng nhập thay vì để trắng
   * màn, và nhớ đường để đăng nhập xong quay lại đây.
   */
  if (!user) return <Navigate to="/login?next=%2Fprofile" replace />;

  const soDaXong = pets ? pets.filter((p) => p.resolved).length : 0;
  const thongKe = [
    { label: t('mine.total'), value: pets ? pets.length : '–', color: 'text-gray-900' },
    { label: t('mine.open'), value: pets ? pets.length - soDaXong : '–', color: 'text-accent' },
    { label: t('mine.resolved'), value: pets ? soDaXong : '–', color: 'text-primary' },
  ];

  const lopLoiTat =
    'flex items-center justify-between gap-3 px-5 py-3.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors';
  const muiTen = (
    <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
    </svg>
  );

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-2xl font-bold text-gray-900 tracking-tight mb-6">{t('profile.title')}</h1>

      {/* Danh tính */}
      <section className="bg-card rounded-2xl border border-gray-100 shadow-sm p-6 flex items-center gap-5">
        {/* Cùng dải màu và cùng màu chữ `on-brand` với nút tài khoản trên thanh menu — xem chú thích tương phản ở App.jsx. */}
        <span
          className="w-20 h-20 rounded-full bg-gradient-to-br from-brand-orange to-brand-teal text-on-brand text-2xl font-bold flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          {chuDau(user.name)}
        </span>

        {/* min-w-0: thiếu nó thì email dài đẩy cả thẻ tràn ngang, truncate không có tác dụng. */}
        <div className="min-w-0 flex-1">
          <p className="text-xl font-bold text-gray-900 truncate">{user.name}</p>
          <p className="text-sm text-gray-500 truncate">{user.email}</p>

          <div className="flex flex-wrap items-center gap-2 mt-3">
            {user.emailVerified ? (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary-soft text-primary">
                ✓ {t('profile.verified')}
              </span>
            ) : (
              /*
               * Từ khi bắt buộc xác minh thì gần như không ai tới được đây mà
               * chưa xác minh. Vẫn giữ nhánh này cho tài khoản tạo từ trước,
               * và cho thẳng đường tới trang gửi lại thư.
               */
              <>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-lost-soft text-lost-text">
                  {t('profile.unverified')}
                </span>
                <Link
                  to={`/verify-email?email=${encodeURIComponent(user.email || '')}`}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  {t('profile.verifyNow')}
                </Link>
              </>
            )}
            {isAdmin && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-ai-bg text-ai-text">
                {t('profile.admin')}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Hoạt động */}
      <section className="mt-6">
        <h2 className="text-sm font-semibold text-gray-500 mb-3">{t('profile.stats')}</h2>
        {loi ? (
          <p className="bg-card rounded-2xl border border-gray-100 shadow-sm p-5 text-sm text-gray-500">
            {t('profile.statsError')}
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-3" aria-busy={pets === null}>
            {thongKe.map((o) => (
              <div key={o.label} className="bg-card rounded-2xl border border-gray-100 shadow-sm px-4 py-3">
                <p className={'text-2xl font-bold ' + o.color}>{o.value}</p>
                <p className="text-xs text-gray-500 mt-0.5">{o.label}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Lối tắt */}
      <section className="mt-6">
        <h2 className="text-sm font-semibold text-gray-500 mb-3">{t('profile.quick')}</h2>
        <div className="bg-card rounded-2xl border border-gray-100 shadow-sm overflow-hidden divide-y divide-gray-100">
          <Link to="/me" className={lopLoiTat}>
            <span>{t('profile.viewPosts')}</span>
            {muiTen}
          </Link>
          <Link to="/saved" className={lopLoiTat}>
            <span>{t('saved.link')}</span>
            {muiTen}
          </Link>
          <Link to="/new" className={lopLoiTat}>
            <span>{t('nav.post')}</span>
            {muiTen}
          </Link>
          {isAdmin && (
            <Link to="/admin" className={lopLoiTat}>
              <span>{t('admin.link')}</span>
              {muiTen}
            </Link>
          )}
          <button
            type="button"
            onClick={dangXuat}
            className="w-full text-left px-5 py-3.5 text-sm font-semibold text-danger hover:bg-danger-soft transition-colors"
          >
            {t('auth.logout')}
          </button>
        </div>
      </section>

      <p className="text-xs text-gray-500 mt-6 leading-relaxed">
        {t('profile.editNote')}{' '}
        <Link to="/contact" className="font-semibold text-accent hover:underline">
          {t('nav.contact')}
        </Link>
      </p>
    </div>
  );
}
