import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import PetPhoto from '../components/PetPhoto.jsx';
import SaveButton from '../components/SaveButton.jsx';
import { useI18n } from '../i18n';
import { datMaDaLuu, useSaved } from '../saved';

/*
 * Tin đã lưu: những tin người dùng bấm "Lưu tin" để xem lại nhanh.
 *
 * Máy chủ trả về trạng thái MỚI NHẤT của từng tin, nên tin đã đoàn tụ từ lúc
 * lưu hiện nhãn "Đã đoàn tụ", còn tin đã bị xoá thì tự biến mất.
 *
 * Bỏ lưu ngay tại đây thì thẻ KHÔNG biến mất liền: nó mờ đi và nút lưu trở
 * về rỗng. Biến mất liền thì lỡ tay bấm nhầm là mất dấu tin đó, không còn chỗ
 * nào để bấm lưu lại. Lần mở trang sau thì tin đã bỏ lưu không còn nữa.
 */
export default function Saved() {
  const { t, lang } = useI18n();
  const { daLuu } = useSaved();

  const [pets, setPets] = useState(null); // null = đang tải
  const [loi, setLoi] = useState(false);

  useEffect(() => {
    let bo = false;
    api
      .savedPets()
      .then(({ data }) => {
        if (bo) return;
        const ds = data.pets || [];
        setPets(ds);
        // Đồng bộ dấu "đã lưu" ở mọi nút khác theo đúng danh sách vừa tải.
        datMaDaLuu(ds.map((p) => p._id));
      })
      .catch(() => { if (!bo) setLoi(true); });
    return () => { bo = true; };
  }, []);

  const formatDate = (date) =>
    new Date(date).toLocaleDateString(lang === 'en' ? 'en-GB' : 'vi-VN', {
      day: 'numeric', month: 'short', year: 'numeric',
    });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">{t('saved.title')}</h1>
        <p className="text-sm text-gray-500 mt-1">{t('saved.subtitle')}</p>
      </div>

      {loi ? (
        <p className="bg-card rounded-2xl border border-gray-100 shadow-sm p-10 text-center text-sm text-gray-500">
          {t('saved.loadError')}
        </p>
      ) : pets === null ? (
        <p className="text-sm text-gray-500 text-center py-12">{t('mine.loading')}</p>
      ) : pets.length === 0 ? (
        <div className="bg-card rounded-2xl border border-gray-100 shadow-sm p-10 text-center">
          <p className="text-sm text-gray-500 leading-relaxed">{t('saved.empty')}</p>
          <Link to="/pets" className="inline-block mt-3 text-sm font-semibold text-accent hover:underline">
            {t('saved.emptyAction')}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {pets.map((pet) => (
            <article
              key={pet._id}
              className={
                'relative bg-card rounded-2xl border border-gray-100 shadow-sm p-4 flex gap-4 items-start transition-opacity ' +
                (daLuu(pet._id) ? '' : 'opacity-60')
              }
            >
              <div className="w-24 h-24 rounded-xl overflow-hidden shrink-0">
                <PetPhoto
                  src={pet.image}
                  alt={pet.breed}
                  type={pet.type}
                  resolved={pet.resolved}
                  label={false}
                  width={192}
                />
              </div>

              <div className="min-w-0 flex-1">
                <span
                  className={
                    'text-[11px] font-bold px-2 py-0.5 rounded-full ' +
                    (pet.resolved
                      ? 'bg-primary text-on-primary'
                      : pet.type === 'lost'
                        ? 'bg-lost text-on-brand'
                        : 'bg-found text-on-brand')
                  }
                >
                  {t(pet.resolved ? 'badge.resolved' : pet.type === 'lost' ? 'badge.lost' : 'badge.found')}
                </span>

                {/* Link tiêu đề phủ kín thẻ (after:inset-0), nút lưu nổi lên trên nhờ z-10. */}
                <h2 className="text-base font-bold text-gray-900 mt-1 break-words">
                  <Link
                    to={`/pet/${pet._id}`}
                    className="rounded hover:text-accent transition-colors after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {pet.name || pet.breed}
                  </Link>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5 break-words">
                  {pet.species} · {pet.color} · {pet.area}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">{formatDate(pet.date)}</p>
              </div>

              <SaveButton petId={pet._id} className="relative z-10 shrink-0" />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
