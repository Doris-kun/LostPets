import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorStatus } from '../api';
import MapPicker from '../components/MapPicker';
import { areaFromCoords } from '../geocode';
import { useI18n } from '../i18n';
import { showToast } from '../toast';
import type { PetForm } from '../types';

const O_NHAP =
  'w-full border border-gray-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none ' +
  'focus:ring-2 focus:ring-primary focus:border-transparent transition';

const NHAN = 'block text-sm font-semibold text-gray-700 mb-1.5';

export default function EditPet() {
  /*
   * `= ''` chứ không `id!`.
   *
   * Tuyến đường /pet/:id/edit luôn có id, nên useParams trả về undefined là
   * chuyện không xảy ra. Nhưng ép kiểu thì nếu có ai đổi tên tham số trong
   * router, lỗi sẽ là một lệnh gọi GET /pets/undefined; còn chuỗi rỗng thì
   * rơi vào đúng nhánh báo lỗi đã có sẵn ở dưới.
   */
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t } = useI18n();

  // PetForm dùng chung với NewPet — xem ghi chú trong types.ts.
  const [form, setForm] = useState<PetForm>({
    type: 'lost', name: '', species: '', breed: '', color: '',
    area: '', contact: '', description: '', secretDetail: '', lat: null, lng: null,
  });

  /*
   * Ba trạng thái ảnh, cùng tồn tại được, và chỉ lúc bấm Lưu mới quyết định
   * gửi gì:
   *
   *   currentImage  ảnh đang lưu trên server
   *   image         file mới vừa chọn
   *   removeImage   ý muốn gỡ hẳn ảnh
   */
  const [currentImage, setCurrentImage] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const fileRef = useRef<HTMLInputElement>(null);

  // Ảnh đang hiển thị: ảnh mới chọn đè lên ảnh cũ, còn khi đã bấm xoá thì trống.
  const shownPhoto = preview || (removeImage ? '' : currentImage);

  useEffect(() => {
    let bo = false;
    setLoading(true);

    api
      .getPet(id)
      .then(({ data }) => {
        if (bo) return;
        setForm({
          type: data.type,
          name: data.name || '',
          species: data.species || '',
          breed: data.breed,
          color: data.color,
          area: data.area,
          contact: data.contact,
          description: data.description || '',
          secretDetail: data.secretDetail || '',
          lat: data.lat,
          lng: data.lng,
        });
        setCurrentImage(data.image || '');
      })
      .catch(() => {
        if (!bo) setError(t('form.saveError'));
      })
      .finally(() => {
        if (!bo) setLoading(false);
      });

    return () => { bo = true; };
    // t đổi khi người dùng đổi ngôn ngữ; không nạp lại tin chỉ vì chuyện đó.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  /*
   * URL.createObjectURL giữ file trong bộ nhớ tới khi được thu hồi. Đổi ảnh
   * vài lần rồi rời trang mà không thu hồi là bỏ lại từng đó file trong RAM.
   */
  useEffect(() => {
    if (!preview) return undefined;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const doiO = <K extends keyof PetForm>(key: K, value: PetForm[K]) =>
    setForm((cu) => ({ ...cu, [key]: value }));

  /*
   * Ô "Khu vực" đã bị NGƯỜI DÙNG gõ tay hay chưa.
   *
   * Luật: chữ do bản đồ điền thì được đè, chữ người dùng gõ thì KHÔNG. Người
   * gõ tay luôn đúng hơn máy — họ biết "hẻm 54 Nguyễn Văn Nghi" còn máy chỉ
   * biết "Gò Vấp".
   *
   * Luật CŨ là "chỉ điền khi ô đang trống", và nó hỏng ngay từ lần chọn vị
   * trí THỨ HAI: ô đã có chữ do chính bản đồ vừa điền, nên kéo ghim sang
   * quận khác mà tên khu vực vẫn đứng nguyên chỗ cũ. Trang Sửa tin còn nặng
   * hơn — ô đó LUÔN có chữ ngay khi mở màn vì nạp từ máy chủ, nên nhánh tự
   * điền ở đó chưa chạy được một lần nào.
   *
   * Dùng ref chứ không phải state: không có gì phải vẽ lại khi cờ này đổi.
   */
  const khuVucGoTay = useRef(false);

  /*
   * Đánh số từng lượt chọn vị trí, chỉ nhận lượt MỚI NHẤT.
   *
   * areaFromCoords đi mạng. Bấm hai chỗ liên tiếp thì hai lượt chạy song
   * song, và lượt ĐẦU hoàn toàn có thể về SAU — lúc đó nó ghi đè tên khu vực
   * của chỗ vừa chọn bằng tên của chỗ đã bỏ.
   */
  const luotKhuVuc = useRef(0);

  const chonDiem = async ({ lat, lng }: { lat: number | null; lng: number | null }) => {
    setForm((cu) => ({ ...cu, lat, lng }));
    if (lat === null || lng === null) return;
    if (khuVucGoTay.current) return;

    const luot = (luotKhuVuc.current += 1);
    const area = await areaFromCoords(lat, lng);
    if (luot !== luotKhuVuc.current) return;
    // Đợi tên một lát mới về; trong lúc đó người dùng có thể đã tự gõ rồi.
    if (khuVucGoTay.current || !area) return;
    setForm((cu) => ({ ...cu, area }));
  };

  const boAnhVuaChon = () => {
    setPreview(null);
    setImage(null);
  };

  const chonAnh = (e: ChangeEvent<HTMLInputElement>) => {
    // files là FileList | null: bấm Huỷ trong hộp chọn tệp thì nó rỗng.
    const file = e.target.files?.[0];
    if (!file) return;
    boAnhVuaChon();
    setImage(file);
    setPreview(URL.createObjectURL(file));
    // Chọn ảnh mới thì ý "xoá ảnh" trước đó không còn nghĩa gì.
    setRemoveImage(false);
  };

  const xoaAnh = () => {
    // Bấm xoá lúc đang xem ảnh vừa chọn thì chỉ là bỏ lựa chọn đó, quay về
    // ảnh cũ — chứ không phải muốn gỡ ảnh khỏi tin.
    if (image) {
      boAnhVuaChon();
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    setRemoveImage(true);
  };

  const gui = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      // Gửi dạng form thay vì JSON vì có thể kèm file ảnh. Server bỏ qua
      // những trường không cho sửa, nên cứ gửi cả form như lúc đăng tin.
      const formData = new FormData();
      /*
       * String(v) tường minh, chứ không dựa vào việc append tự đổi kiểu.
       *
       * Giữ ĐÚNG hành vi cũ: FormData.append vốn gọi String() lên mọi thứ
       * không phải Blob, nên lat = null đã luôn đi lên máy chủ thành chuỗi
       * "null". Và đó là điều back-end TRÔNG ĐỢI — pickEditable trong
       * petController.js kiểm thẳng `raw === 'null'` để hiểu là "xoá vị
       * trí", vì nó biết dữ liệu tới qua form thì không còn null thật nữa.
       *
       * Viết rõ ra vì TypeScript không nhận null ở đây, và cách sửa SAI là
       * bỏ qua trường null: làm vậy thì nút "Xoá điểm" không còn xoá được gì,
       * máy chủ không nhận được tín hiệu nào cả.
       */
      Object.entries(form).forEach(([key, value]) => formData.append(key, String(value)));
      if (image) formData.append('image', image);
      else if (removeImage) formData.append('removeImage', 'true');

      await api.updatePet(id, formData);
      showToast(t('edit.success'));
      navigate(`/pet/${id}`);
    } catch (err) {
      const status = errorStatus(err);
      // 403 nghĩa là trình duyệt này không giữ mã xác nhận của tin.
      if (status === 403) setError(t('claim.denied'));
      else if (status === 413) setError(t('form.tooLarge'));
      // 502 là Cloudinary lỗi, không phải tin sai — thử lại là được.
      else if (status === 502) setError(t('form.imageFailed'));
      else setError(t('form.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const nutChon = (dang: boolean, lopDang: string, lopThuong: string) =>
    'flex-1 py-2.5 rounded-xl border-2 text-sm font-semibold transition-all ' +
    (dang ? lopDang : lopThuong);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <Link to={`/pet/${id}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-600 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
          </svg>
          {t('edit.back')}
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-3 tracking-tight">{t('edit.title')}</h1>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <form onSubmit={gui} className="space-y-4">
          <div className="bg-card rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">{t('form.general')}</p>

            <div>
              <span className="block text-sm font-semibold text-gray-700 mb-2">{t('form.status')}</span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => doiO('type', 'lost')}
                  aria-pressed={form.type === 'lost'}
                  className={nutChon(
                    form.type === 'lost',
                    'bg-lost text-on-brand border-lost',
                    'bg-card text-gray-500 border-gray-400 hover:border-lost',
                  )}
                >
                  {t('form.lostBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => doiO('type', 'found')}
                  aria-pressed={form.type === 'found'}
                  className={nutChon(
                    form.type === 'found',
                    'bg-found text-on-brand border-found',
                    'bg-card text-gray-500 border-gray-400 hover:border-found',
                  )}
                >
                  {t('form.foundBtn')}
                </button>
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold text-gray-700 mb-2">{t('form.species')}</span>
              <div className="flex gap-3">
                {['Chó', 'Mèo'].map((loai) => (
                  <button
                    key={loai}
                    type="button"
                    onClick={() => doiO('species', loai)}
                    aria-pressed={form.species === loai}
                    className={nutChon(
                      form.species === loai,
                      'bg-lost text-on-brand border-lost',
                      'bg-card text-gray-500 border-gray-400 hover:border-lost',
                    )}
                  >
                    {t(loai === 'Chó' ? 'form.dog' : 'form.cat')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-card rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">{t('form.petInfo')}</p>

            <div>
              <label htmlFor="name" className={NHAN}>
                {t('form.name')} <span className="text-gray-500 font-normal text-xs">{t('form.optional')}</span>
              </label>
              <input id="name" name="name" type="text" value={form.name}
                onChange={(e) => doiO('name', e.target.value)} className={O_NHAP} />
            </div>

            <div>
              <label htmlFor="breed" className={NHAN}>{t('form.breed')}</label>
              <input id="breed" name="breed" type="text" required value={form.breed}
                onChange={(e) => doiO('breed', e.target.value)} className={O_NHAP} />
            </div>

            <div>
              <label htmlFor="color" className={NHAN}>{t('form.color')}</label>
              <input id="color" name="color" type="text" required value={form.color}
                onChange={(e) => doiO('color', e.target.value)} className={O_NHAP} />
            </div>
          </div>

          <div className="bg-card rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">{t('form.locationContact')}</p>

            <div>
              <label htmlFor="area" className={NHAN}>{t('form.area')}</label>
              <input id="area" name="area" type="text" required value={form.area}
                onChange={(e) => { khuVucGoTay.current = true; doiO('area', e.target.value); }} className={O_NHAP} />
            </div>

            <div>
              <span className="block text-sm font-semibold text-gray-700 mb-2">
                {t('map.label')} <span className="text-gray-500 font-normal text-xs">{t('form.optional')}</span>
              </span>
              <MapPicker lat={form.lat} lng={form.lng} onChange={chonDiem} />
              <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">{t('map.hint')}</p>
            </div>

            <div>
              <label htmlFor="contact" className={NHAN}>{t('form.contact')}</label>
              <input id="contact" name="contact" type="text" required value={form.contact}
                onChange={(e) => doiO('contact', e.target.value)} className={O_NHAP} />
            </div>
          </div>

          <div className="bg-card rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">{t('form.details')}</p>

            <div>
              <label htmlFor="description" className={NHAN}>{t('form.desc')}</label>
              <textarea id="description" name="description" rows={3} value={form.description}
                onChange={(e) => doiO('description', e.target.value)} className={O_NHAP + ' resize-none'} />
            </div>

            <div>
              <label htmlFor="secretdetail" className={NHAN}>
                {t('secret.label')} <span className="text-gray-500 font-normal text-xs">{t('form.optional')}</span>
              </label>
              <input
                id="secretdetail" name="secretdetail" type="text" maxLength={200}
                value={form.secretDetail}
                onChange={(e) => doiO('secretDetail', e.target.value)}
                placeholder={t('secret.placeholder')}
                className="w-full border border-gray-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition"
              />
              <p className="text-xs text-secret-text mt-1.5 leading-relaxed">{t('secret.hint')}</p>
            </div>

            <div>
              <span className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t('form.photo')} <span className="text-gray-500 font-normal text-xs">{t('form.optional')}</span>
              </span>
              {/*
                Nút thật, không phải div có onClick — xem ghi chú trong
                NewPet.tsx: div thì bàn phím không tới được.
              */}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full border-2 border-dashed border-gray-400 rounded-xl p-6 text-center cursor-pointer hover:border-accent hover:bg-accent-soft transition-all"
              >
                {shownPhoto ? (
                  <>
                    <img src={shownPhoto} alt="" className="mx-auto max-h-52 rounded-xl object-cover mb-3" />
                    <p className="text-sm text-gray-500">{t('form.photoChange')}</p>
                  </>
                ) : (
                  <div className="py-4">
                    <svg className="w-10 h-10 text-gray-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <p className="text-sm text-gray-500">{t('form.photoUpload')}</p>
                  </div>
                )}
              </button>
              <input
                id="fileinput" name="fileinput" type="file" accept="image/*"
                aria-label={t('form.photoUpload')}
                ref={fileRef}
                className="hidden"
                onChange={chonAnh}
              />

              {shownPhoto ? (
                <button
                  type="button"
                  onClick={xoaAnh}
                  className="mt-2 text-xs font-semibold text-danger hover:text-danger transition-colors"
                >
                  {t('form.photoRemove')}
                </button>
              ) : (
                // Ảnh chỉ thật sự mất khi bấm Lưu, nên nói rõ và cho đường quay lại.
                removeImage && currentImage && (
                  <p className="mt-2 text-xs text-gray-500">
                    {t('form.photoRemoved')}{' '}
                    <button
                      type="button"
                      onClick={() => setRemoveImage(false)}
                      className="font-semibold text-accent hover:text-accent transition-colors"
                    >
                      {t('form.undo')}
                    </button>
                  </p>
                )
              )}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-danger-dark bg-danger-soft border border-danger-border rounded-xl px-4 py-3">
              <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-action border border-action-border text-on-action py-3.5 rounded-2xl font-bold text-sm hover:bg-action-dark disabled:opacity-50 transition-all shadow-sm hover:shadow-action-border/25 hover:shadow-lg"
          >
            {saving ? t('form.saving') : t('form.save')}
          </button>
        </form>
      )}
    </div>
  );
}
