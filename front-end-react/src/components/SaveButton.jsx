import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import auth from '../auth';
import { useI18n } from '../i18n';
import { doiTrangThaiLuu, useSaved } from '../saved';
import { showToast } from '../toast';

/*
 * Nút "Lưu tin".
 *
 * Biểu tượng DẤU TRANG chứ không phải trái tim: thả tim vào tin "chó lạc ở
 * Quận 7" đọc lên như thích chuyện người ta mất chó. Việc người dùng cần là
 * đánh dấu để xem lại, đúng nghĩa của dấu trang.
 *
 * Hai kiểu:
 *   kieu="tron"  nút tròn chỉ có biểu tượng — đặt đè lên ảnh ở thẻ tin.
 *   kieu="day"   nút có chữ — trang chi tiết, cạnh nút Chia sẻ.
 *
 * Trong thẻ tin, nút nằm trên lớp phủ trong suốt của link tiêu đề nên PHẢI có
 * `relative z-10` (truyền qua className), không thì cú bấm rơi vào link.
 */
export default function SaveButton({ petId, kieu = 'tron', className = '' }) {
  const { t } = useI18n();
  const { daLuu } = useSaved();
  const navigate = useNavigate();
  const location = useLocation();
  const [dangGui, setDangGui] = useState(false);

  const luu = daLuu(petId);
  const nhan = luu ? t('saved.unsave') : t('saved.save');

  const bam = async (e) => {
    // Nút có thể nằm trong một vùng bấm lớn hơn (thẻ tin): chặn để bấm lưu
    // không kéo theo chuyển sang trang chi tiết.
    e.preventDefault();
    e.stopPropagation();
    if (dangGui) return;

    if (!auth.isLoggedIn()) {
      showToast(t('saved.loginToSave'));
      const duongCu = location.pathname + location.search;
      navigate(`/login?next=${encodeURIComponent(duongCu)}`);
      return;
    }

    setDangGui(true);
    try {
      const moi = await doiTrangThaiLuu(petId);
      showToast(moi ? t('saved.addedToast') : t('saved.removedToast'));
    } catch (err) {
      const msg = err.response && err.response.status === 409 && err.response.data && err.response.data.message;
      showToast(msg || t('saved.error'), 'error');
    } finally {
      setDangGui(false);
    }
  };

  const bieuTuong = (
    <svg
      className="w-4 h-4"
      fill={luu ? 'currentColor' : 'none'}
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
    </svg>
  );

  if (kieu === 'day') {
    return (
      <button
        type="button"
        onClick={bam}
        disabled={dangGui}
        aria-pressed={luu}
        className={
          'flex items-center gap-1.5 border-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-50 ' +
          (luu
            ? 'border-accent-border bg-accent-soft text-accent'
            : 'border-gray-400 text-gray-500 hover:border-gray-500 hover:bg-gray-50') +
          ' ' + className
        }
      >
        {bieuTuong}
        {luu ? t('saved.saved') : t('saved.save')}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={bam}
      disabled={dangGui}
      // Nhãn đọc lên GIỮ NGUYÊN, trạng thái nằm ở aria-pressed. Đổi cả nhãn
      // lẫn pressed thì trình đọc màn hình đọc "Bỏ lưu, đã nhấn" — rối nghĩa.
      aria-pressed={luu}
      aria-label={t('saved.save')}
      title={nhan}
      className={
        'inline-flex h-9 w-9 items-center justify-center rounded-full border shadow-sm transition-colors disabled:opacity-50 ' +
        (luu
          ? 'border-accent-border bg-accent-soft text-accent'
          : 'border-gray-400 bg-card text-gray-600 hover:border-gray-500 hover:text-gray-900') +
        ' ' + className
      }
    >
      {bieuTuong}
    </button>
  );
}
