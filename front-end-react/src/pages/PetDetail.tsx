import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorCode, errorMessage, errorStatus } from '../api';
import auth from '../auth';
import PetMap from '../components/PetMap';
import PetPhoto from '../components/PetPhoto';
import ReportDialog from '../components/ReportDialog';
import { directionsUrl, hasPoint } from '../map';
import claim from '../claim';
import report from '../report';
import { useI18n } from '../i18n';
import type { TranslationKey } from '../i18n';
import { showToast } from '../toast';
import type { MatchItem, Pet } from '../types';

/*
 * Chữ trên nút chính của hộp hỏi mã, theo việc đang chờ. Dùng lại đúng nhãn
 * của nút người dùng vừa bấm, để họ thấy hộp này nối tiếp cú bấm đó chứ
 * không phải một việc khác.
 */
/*
 * satisfies Record<string, TranslationKey>: bốn nhãn này phải có thật trong
 * bảng dịch. Gõ sai một khoá thì nút của hộp hỏi mã mang nhãn
 * "detail.edti" — thấy được, nhưng chỉ khi mở đúng hộp đó ra.
 */
const NHAN_VIEC = {
  edit: 'detail.edit',
  delete: 'detail.delete',
  resolve: 'detail.resolve',
  unresolve: 'detail.unresolve',
} satisfies Record<string, TranslationKey>;

/** Việc đang chờ mã xác nhận. Chuỗi rỗng = không chờ gì, hộp đóng. */
type ViecCanMa = keyof typeof NHAN_VIEC | '';

export default function PetDetail() {
  // `= ''` chứ không `id!` — xem ghi chú cùng chuyện trong EditPet.tsx.
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t, lang } = useI18n();

  const [pet, setPet] = useState<Pet | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [resolving, setResolving] = useState(false);

  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState('');
  const [matchDone, setMatchDone] = useState(false);

  const [claimCode, setClaimCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);
  // ReturnType<typeof setTimeout>: tsconfig khai cả kiểu của node, mà node
  // trả về Timeout chứ không phải number như trình duyệt.
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /*
   * Hộp hỏi mã xác nhận.
   *
   * `hoiMa` giữ VIỆC đang chờ mã — 'edit' | 'delete' | 'resolve' |
   * 'unresolve'. Chuỗi rỗng nghĩa là không chờ gì, hộp đóng.
   */
  const [hoiMa, setHoiMa] = useState<ViecCanMa>('');
  const [maNhap, setMaNhap] = useState('');
  const [maLoi, setMaLoi] = useState('');
  const [dangKiem, setDangKiem] = useState(false);

  const [showReport, setShowReport] = useState(false);
  const [reported, setReported] = useState(false);

  /*
   * Nạp tin mỗi khi :id đổi, KHÔNG chỉ lúc mở trang.
   *
   * Bấm vào một tin trong danh sách gợi ý sẽ đổi :id nhưng vẫn dùng lại chính
   * component này — React không gắn lại từ đầu, y như created() của Vue không
   * chạy lần hai. Không theo dõi id thì trang vẫn hiện tin cũ kèm kết quả đối
   * chiếu cũ.
   *
   * Dọn luôn mọi thứ thuộc về tin trước. Mã xác nhận của tin cũ mà còn nằm
   * đây thì người dùng chép nhầm mã sang tin khác — và mã đó là thứ duy nhất
   * cho phép sửa hoặc xoá một tin.
   */
  useEffect(() => {
    let bo = false;

    setMatches([]);
    setMatchError('');
    setMatchDone(false);
    setShowCode(false);
    setCopied(false);

    setLoading(true);
    setClaimCode(claim.get(id));
    setReported(report.has(id));

    api
      .getPet(id)
      .then(({ data }) => {
        if (!bo) setPet(data);
      })
      .catch(() => {
        if (!bo) setPet(null);
      })
      .finally(() => {
        if (!bo) setLoading(false);
      });

    return () => { bo = true; };
  }, [id]);

  // Hẹn giờ của nút Sao chép còn chạy khi rời trang thì nó gọi setCopied trên
  // một màn hình không còn ai xem.
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  /*
   * Số điện thoại thì gọi, còn lại coi là email.
   *
   * Nhận dạng bằng "chỉ gồm chữ số và dấu của số điện thoại" chứ không tìm
   * dấu @: người dùng gõ thiếu @ thì ra mailto hỏng, còn ở đây ra một link
   * tel hỏng — cả hai đều hỏng, nhưng cách này không bao giờ biến một số điện
   * thoại thành email.
   */
  const contactHref = (() => {
    if (!pet) return '#';
    const c = pet.contact;
    return /^[\d\s+\-()]+$/.test(c) ? `tel:${c.replace(/\s/g, '')}` : `mailto:${c}`;
  })();

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString(lang === 'en' ? 'en-GB' : 'vi-VN', {
      day: 'numeric', month: 'long', year: 'numeric',
    });

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(claimCode);
      setCopied(true);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Trình duyệt cũ, hoặc trang không chạy HTTPS, thì không có clipboard.
      // Mã đã để select-all nên vẫn bôi đen một nhấp rồi Ctrl+C được.
    }
  };

  /*
   * `if (!pet) return` ở đầu mọi hàm đọc pet.
   *
   * Mọi nút gọi chúng chỉ được vẽ trong nhánh `: pet ? (...)` của phần JSX,
   * nên lúc chạy pet chắc chắn có. Nhưng TypeScript đọc hàm theo thứ tự
   * khai báo, không theo đường người dùng bấm. Thêm câu kiểm thật thay vì
   * ép kiểu bằng `pet!`: ép kiểu thì nếu sau này nhánh JSX kia bị gỡ, lỗi
   * sẽ là một lệnh gọi /pets/undefined.
   */
  const findMatches = async () => {
    if (!pet) return;
    setMatchLoading(true);
    setMatchError('');
    setMatches([]);
    try {
      const { data } = await api.findMatches(pet._id);
      setMatches(data.matches || []);
      setMatchDone(true);
    } catch (err) {
      const status = errorStatus(err);
      if (status === 429) setMatchError(t('match.limit'));
      else if (status === 504) setMatchError(t('match.busy'));
      else setMatchError(t('match.error'));
    } finally {
      setMatchLoading(false);
    }
  };

  // 403 nghĩa là trình duyệt này không giữ mã xác nhận của tin.
  const claimMessage = useCallback(
    (err: unknown) => {
      const status = errorStatus(err);
      return status === 403 ? t('claim.denied') : t('form.saveError');
    },
    [t],
  );

  /*
   * Trình duyệt này có quyền sửa/xoá tin hay không. Chép ĐÚNG luật của máy
   * chủ (assertMayModify) chứ không đoán:
   *
   *   1. đang đăng nhập bằng chính tài khoản đã đăng tin, hoặc
   *   2. giữ mã xác nhận của tin.
   *
   * KHÔNG ẩn nút khi thiếu quyền: người đăng tin từ máy khác, hoặc vừa xoá
   * dữ liệu trình duyệt, vẫn phải sửa được tin của chính mình. Thay vào đó
   * bấm nút thì hỏi mã trước — xem `moHoiMa`.
   */
  /*
   * Pet.owner có HAI DẠNG — xem ghi chú trong types.ts.
   *
   * Endpoint của trang này (GET /pets/:id) trả về chuỗi id thuần, nhưng bóc
   * ra cho cả hai dạng chứ không ép kiểu: nếu sau này read_a_pet có thêm
   * .populate(), phép so sánh ở đây vẫn đúng. Mà sai thì nó sai im lặng —
   * so một object với một chuỗi luôn ra false, nghĩa là chủ tin bị hỏi mã
   * xác nhận cho chính tin của mình.
   */
  const idChuTin =
    typeof pet?.owner === 'string' ? pet.owner : (pet?.owner?._id ?? '');
  const laChuTin = Boolean(idChuTin && auth.user && idChuTin === auth.user._id);
  const coQuyen = Boolean(claimCode) || laChuTin;

  const moHoiMa = (viec: ViecCanMa) => {
    setMaNhap('');
    setMaLoi('');
    setHoiMa(viec);
  };

  // Có quyền sẵn thì làm luôn, chưa có thì hỏi mã rồi mới làm.
  const canMa = (viec: ViecCanMa, lam: () => void) =>
    (coQuyen ? lam() : moHoiMa(viec));

  const deletePet = async () => {
    if (!pet) return;
    if (!window.confirm(t('detail.confirm'))) return;
    setDeleting(true);
    try {
      await api.deletePet(pet._id);
      showToast(t('delete.success'));
      navigate('/pets');
    } catch (err) {
      setDeleting(false);
      showToast(claimMessage(err), 'error');
    }
  };

  const datTrangThai = async (resolved: boolean) => {
    if (!pet) return;
    const hoi = resolved ? 'detail.resolveConfirm' : 'detail.unresolveConfirm';
    if (!window.confirm(t(hoi))) return;
    setResolving(true);
    try {
      const { data } = await api.updatePet(pet._id, { resolved });
      setPet(data);
      showToast(t(resolved ? 'detail.resolvedBanner' : 'detail.unresolved'));
    } catch (err) {
      showToast(claimMessage(err), 'error');
    } finally {
      setResolving(false);
    }
  };

  /*
   * Gửi mã người dùng vừa gõ.
   *
   * Máy chủ không có đường riêng nào để hỏi "mã này đúng chưa", nên mỗi việc
   * tự kiểm bằng chính lượt gọi của nó: xoá thì gọi xoá, đoàn tụ thì gọi
   * cập nhật. Sai mã là 403, không có gì xảy ra cả.
   *
   * Riêng "Chỉnh sửa" không có gì để gọi — nó chỉ chuyển trang — nên kiểm
   * bằng MỘT LƯỢT PUT RỖNG. Máy chủ lọc trắng từng trường được sửa, thân
   * rỗng thì không còn trường nào, nên lượt đó đi qua đúng cửa kiểm quyền
   * rồi trả về mà không đổi gì. Tin cũng không có mốc thời gian tự động nào
   * nên không để lại dấu vết.
   */
  const guiMa = async (e?: FormEvent<HTMLFormElement>) => {
    if (e) e.preventDefault();
    if (!pet) return;
    const ma = maNhap.trim().toUpperCase();
    if (!ma || dangKiem) return;

    setDangKiem(true);
    setMaLoi('');
    try {
      if (hoiMa === 'delete') {
        await api.deletePet(pet._id, ma);
        showToast(t('delete.success'));
        navigate('/pets');
        return;
      }

      if (hoiMa === 'edit') {
        await api.updatePet(pet._id, {}, ma);
      } else {
        const resolved = hoiMa === 'resolve';
        const { data } = await api.updatePet(pet._id, { resolved }, ma);
        setPet(data);
        showToast(t(resolved ? 'detail.resolvedBanner' : 'detail.unresolved'));
      }

      /*
       * Chỉ lưu mã SAU KHI máy chủ đã nhận. Lưu trước thì một mã sai nằm lại
       * trong máy, và từ đó mọi lượt sửa đều lặng lẽ gửi kèm mã sai đó.
       */
      claim.save(pet._id, ma);
      setClaimCode(ma);
      setHoiMa('');
      if (hoiMa === 'edit') navigate(`/pet/${pet._id}/edit`);
    } catch (err) {
      const status = errorStatus(err);
      /*
       * Dịch theo MÃ, không hiện thẳng câu của máy chủ.
       *
       * Ba tình huống 403 nói ba chuyện khác hẳn nhau, nên không gộp thành
       * một câu chung được: "Sai mã" thì gõ lại là xong, còn "tin không có
       * mã" nghĩa là GÕ TIẾP CŨNG VÔ ÍCH — tin đăng từ trước khi có cơ chế
       * mã thì không mã nào mở được.
       *
       * Trước đây lấy thẳng `message` của máy chủ. Phân biệt được ba tình
       * huống thật, nhưng câu đó luôn là tiếng Việt — người để giao diện
       * tiếng Anh vẫn nhận tiếng Việt.
       *
       * Vẫn rót về `message` khi gặp mã lạ: máy chủ cũ chưa cập nhật thì
       * người dùng đọc được câu tiếng Việt, vẫn hơn một ô trống.
       */
      const theoMa: Record<string, TranslationKey> = {
        OWNED_BY_OTHER: 'claim.err.ownedByOther',
        NO_CLAIM_CODE: 'claim.err.noCode',
        WRONG_CLAIM_CODE: 'claim.wrong',
      };
      const khoa = theoMa[errorCode(err)];
      setMaLoi(
        (khoa && t(khoa))
          || (status === 403 && errorMessage(err))
          || t('claim.wrong'),
      );
    } finally {
      setDangKiem(false);
    }
  };

  const sharePet = async () => {
    if (!pet) return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: pet.name || pet.breed, url });
      } else {
        await navigator.clipboard.writeText(url);
        showToast(t('detail.linkCopied'));
      }
    } catch {
      /* người dùng bấm huỷ */
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <Link to="/pets" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-600 transition-colors">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
        </svg>
        {t('detail.back')}
      </Link>

      {loading ? (
        <div className="mt-5 bg-card rounded-2xl border border-gray-100 overflow-hidden animate-pulse">
          <div className="aspect-video bg-gray-200" />
          <div className="p-6 space-y-4">
            <div className="h-6 bg-gray-200 rounded-full w-1/2" />
            <div className="h-4 bg-gray-200 rounded-full w-1/3" />
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="h-20 bg-gray-100 rounded-xl" />
              <div className="h-20 bg-gray-100 rounded-xl" />
            </div>
          </div>
        </div>
      ) : !pet ? (
        <div className="mt-6 text-center py-20">
          <p className="text-gray-500">{t('detail.notFound')}</p>
        </div>
      ) : (
        <div className="mt-5 bg-card rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="relative aspect-video bg-gray-100">
            <PetPhoto src={pet.image} alt={pet.breed} type={pet.type} resolved={pet.resolved} width={1200} />
            <span
              className={
                'absolute top-4 left-4 text-sm font-bold px-3 py-1.5 rounded-full shadow-md ' +
                (pet.resolved
                  ? 'bg-primary text-on-primary'
                  : pet.type === 'lost'
                    ? 'bg-lost text-on-brand'
                    : 'bg-found text-on-brand')
              }
            >
              {t(pet.resolved ? 'badge.resolved' : pet.type === 'lost' ? 'badge.lost' : 'badge.found')}
            </span>
            {/*
              Mã tin không hiện ở đây: trang này dành cho người đang tìm con
              vật, không phải cho việc tra cứu nội bộ. Chủ tin xem mã ở "Tin
              của tôi", quản trị viên xem ở trang quản trị.
            */}
          </div>

          {pet.resolved && (
            <div className="mx-6 mt-6 bg-primary-soft border border-primary-border rounded-xl px-4 py-3">
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-primary flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <p className="text-sm font-semibold text-primary">{t('detail.resolvedBanner')}</p>
                <div className="flex-1" />
                {/*
                  Đường lùi lại. Đánh dấu đoàn tụ là hẹn giờ xoá tin, nên bấm
                  nhầm mà không gỡ ra được thì người dùng mất tin vì một cú
                  chạm. Ai không giữ mã xác nhận thì máy chủ chặn, y như nút
                  Sửa và Xoá bên dưới.
                */}
                <button
                  type="button"
                  onClick={() => canMa('unresolve', () => datTrangThai(false))}
                  disabled={resolving}
                  className="text-xs font-semibold text-primary underline underline-offset-2 hover:text-primary-dark disabled:opacity-50 flex-shrink-0"
                >
                  {t('detail.unresolve')}
                </button>
              </div>
              <p className="text-xs text-primary mt-1.5 leading-relaxed">{t('detail.resolvedExpiry')}</p>
            </div>
          )}

          <div className="p-6">
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">{pet.name || pet.breed}</h1>
            <p className="text-gray-500 text-sm mt-1">
              {pet.species} · {pet.breed} · {formatDate(pet.date)}
            </p>

            <div className="grid grid-cols-2 gap-3 mt-5">
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-1">{t('detail.color')}</p>
                <p className="text-gray-800 font-semibold text-sm">{pet.color}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-1">{t('detail.area')}</p>
                <p className="text-gray-800 font-semibold text-sm">{pet.area}</p>
              </div>
            </div>

            {/*
              hasPoint(pet) gọi thẳng ở đây, không qua một biến boolean.

              hasPoint là type guard (xem map.ts), nên viết thế này thì trong
              cả khối dưới đây TypeScript biết pet.lat và pet.lng là số —
              directionsUrl nhận được luôn. Gói nó vào `const hasCoords =
              Boolean(...)` là mất đúng điều đó: còn lại một cờ true/false
              không mang theo thông tin gì về pet.
            */}
            {hasPoint(pet) && (
              <div className="mt-5">
                <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">{t('map.where')}</p>
                  <a
                    href={directionsUrl(pet.lat, pet.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 border border-gray-400 text-gray-600 px-3 py-1.5 rounded-lg text-xs font-semibold hover:border-accent hover:text-accent transition-all"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                    </svg>
                    {t('map.directions')}
                  </a>
                </div>
                {/*
                  key theo _id: đổi sang tin khác thì dựng lại hẳn bản đồ.
                  Không có nó thì Leaflet giữ nguyên khung nhìn của tin trước —
                  bản đồ chỉ đúng chỗ ở lần mở đầu tiên.
                */}
                <PetMap key={pet._id} pets={[pet]} height="h-56" />
                <p className="text-xs text-gray-500 mt-2 leading-relaxed">{t('map.approxNote')}</p>
              </div>
            )}

            {pet.description && (
              <div className="mt-5">
                <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-2">{t('detail.desc')}</p>
                <p className="text-gray-600 text-sm leading-relaxed">{pet.description}</p>
              </div>
            )}

            <div className="mt-5 bg-accent-soft border border-accent-border rounded-xl p-4">
              <p className="text-xs text-accent font-bold uppercase tracking-wide mb-1">{t('detail.contact')}</p>
              <a href={contactHref} className="text-gray-900 font-bold text-base hover:text-accent transition-colors">
                {pet.contact}
              </a>
            </div>

            {/* Cảnh báo đặt ngay dưới số liên hệ, đúng lúc người ta sắp gọi */}
            <div className="mx-6 mt-3 flex gap-2.5 bg-danger-soft border border-danger-border rounded-xl px-4 py-3">
              <svg className="w-4 h-4 text-danger shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M8.257 3.1c.765-1.36 2.72-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <p className="text-xs text-danger-dark leading-relaxed">{t('scam.warning')}</p>
            </div>

            {/* Chỉ chủ tin mới nhận được secretDetail từ server, nên chỉ họ thấy ô này */}
            {pet.secretDetail && (
              <div className="mx-6 mt-3 bg-secret-soft border border-secret-border rounded-xl px-4 py-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <svg className="w-3.5 h-3.5 text-secret-text" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <p className="text-xs font-bold text-secret-text uppercase tracking-wide">{t('secret.yours')}</p>
                </div>
                <p className="text-sm text-gray-900 font-medium">{pet.secretDetail}</p>
                <p className="text-xs text-secret-text mt-1.5 leading-relaxed">{t('secret.howToUse')}</p>
              </div>
            )}

            <div className="flex gap-3 mt-5 flex-wrap">
              <button
                type="button"
                onClick={sharePet}
                className="flex items-center gap-1.5 border-2 border-gray-400 text-gray-500 px-4 py-2.5 rounded-xl text-sm font-semibold hover:border-gray-500 hover:bg-gray-200 transition-all"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                </svg>
                {t('detail.share')}
              </button>

              {!pet.resolved && (
                <button
                  type="button"
                  onClick={() => canMa('resolve', () => datTrangThai(true))}
                  disabled={resolving}
                  className="flex items-center gap-1.5 border-2 border-primary-border text-primary px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-primary-soft disabled:opacity-50 transition-all"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {t('detail.resolve')}
                </button>
              )}

              <div className="flex-1" />

              {/*
                Có quyền sẵn thì đây là một LINK thật — chuột phải mở tab mới,
                bàn phím thấy nó là đường dẫn. Chưa có quyền thì phải là nút,
                vì bấm vào không đi đâu cả mà mở hộp hỏi mã.
              */}
              {coQuyen ? (
                <Link
                  to={`/pet/${pet._id}/edit`}
                  className="border-2 border-gray-400 text-gray-600 px-4 py-2.5 rounded-xl text-sm font-semibold hover:border-gray-500 hover:bg-gray-200 transition-all"
                >
                  {t('detail.edit')}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => moHoiMa('edit')}
                  className="border-2 border-gray-400 text-gray-600 px-4 py-2.5 rounded-xl text-sm font-semibold hover:border-gray-500 hover:bg-gray-200 transition-all"
                >
                  {t('detail.edit')}
                </button>
              )}
              <button
                type="button"
                onClick={() => canMa('delete', deletePet)}
                disabled={deleting}
                className="bg-danger text-on-danger px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-danger-dark disabled:opacity-50 transition-all"
              >
                {deleting ? t('detail.deleting') : t('detail.delete')}
              </button>
            </div>

            {/*
              Mã xác nhận chỉ hiện khi trình duyệt này có mã của tin, và phải
              bấm mới hiện. Người dùng bình thường không cần biết nó tồn tại —
              mã nằm sẵn trong localStorage và tự gắn vào mỗi lần sửa. Chỗ này
              dành cho đúng một việc: mang mã sang máy khác.
            */}
            {claimCode && (
              <div className="mt-4 pt-4 border-t border-gray-100">
                {!showCode ? (
                  <button
                    type="button"
                    onClick={() => setShowCode(true)}
                    className="text-xs font-semibold text-gray-500 hover:text-gray-600 transition-colors"
                  >
                    {t('claim.view')}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-gray-500">{t('claim.viewTitle')}</p>
                    <div className="flex items-center gap-3 flex-wrap">
                      {/*
                        select-all: bôi đen cả mã chỉ bằng một cú nhấp, phòng
                        khi trình duyệt không cho dùng clipboard.
                      */}
                      <code className="font-mono text-base font-bold tracking-[0.2em] text-gray-900 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 select-all">
                        {claimCode}
                      </code>
                      <button
                        type="button"
                        onClick={copyCode}
                        className="text-xs font-semibold text-accent hover:text-accent transition-colors"
                      >
                        {copied ? t('claim.copied') : t('claim.copy')}
                      </button>
                    </div>
                    <p className="text-xs text-gray-500 leading-relaxed">{t('claim.viewHint')}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* AI đối chiếu với các tin ngược loại để tìm tin có thể là cùng một con vật */}
      {pet && !pet.resolved && (
        <div className="mt-6 bg-card rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="text-sm font-bold text-gray-900">{t('match.title')}</p>
              <p className="text-xs text-gray-500 mt-0.5">{t('match.subtitle')}</p>
            </div>
            <button
              type="button"
              onClick={findMatches}
              disabled={matchLoading}
              className="flex items-center gap-2 bg-ai text-on-ai px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-ai-text disabled:opacity-50 transition-all shadow-sm"
            >
              {matchLoading && (
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
              )}
              {matchLoading ? t('match.searching') : t('match.action')}
            </button>
          </div>

          {matches.length > 0 && (
            <div className="mt-4 space-y-3">
              {matches.map((m) => (
                <Link
                  key={m.pet._id}
                  to={`/pet/${m.pet._id}`}
                  className="flex gap-3 items-start border border-gray-100 rounded-xl p-3 hover:border-ai-border hover:bg-ai-bg transition-all"
                >
                  {m.pet.image && (
                    <img src={m.pet.image} alt={m.pet.breed} className="w-20 h-20 rounded-lg object-cover flex-shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-gray-900">{m.pet.breed}</span>
                      <span className="text-xs text-gray-500">{m.pet.area}</span>
                      <span
                        className={
                          'ml-auto text-xs font-bold px-2 py-0.5 rounded-full ' +
                          (m.score >= 70 ? 'bg-ai-bg text-ai-text' : 'bg-gray-100 text-gray-500')
                        }
                      >
                        {m.score}%
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1 leading-relaxed">{m.reason}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {matches.length === 0 && matchDone && !matchError && (
            <p className="text-sm text-gray-500 mt-4 text-center py-3">{t('match.none')}</p>
          )}
          {matchError && <p className="text-sm text-danger mt-4 text-center">{matchError}</p>}
        </div>
      )}

      {/*
        Báo cáo tin xấu. Để cuối trang và cố ý nhạt màu: đây là lối thoát
        hiểm, không phải việc người xem bình thường cần làm.
      */}
      {pet && (
        <div className="text-center mt-6">
          {reported ? (
            <span className="inline-flex items-center gap-2 text-sm text-gray-500 px-4 py-2.5 rounded-full border border-gray-100">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
              {t('report.already')}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setShowReport(true)}
              className="inline-flex items-center gap-2 text-sm text-gray-500 px-4 py-2.5 rounded-full border border-gray-400 hover:text-danger hover:border-danger-border hover:bg-danger-soft transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2z" />
              </svg>
              {t('report.action')}
            </button>
          )}
        </div>
      )}

      {hoiMa && pet && (
        <div className="fixed inset-0 z-[1100] flex items-end sm:items-center justify-center">
          {/*
            Lớp phủ mờ, chạm vào là đóng. Là thẻ div chứ không phải nút nên
            trình đọc màn hình bỏ qua — giống hộp báo cáo, người dùng bàn
            phím đã có nút Huỷ ngay trong hộp.
          */}
          <div
            className="absolute inset-0 bg-scrim/50 backdrop-blur-sm"
            onClick={() => !dangKiem && setHoiMa('')}
            aria-hidden="true"
          />

          <form
            onSubmit={guiMa}
            className="relative bg-card w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-xl p-6"
          >
            <h3 className="font-bold text-lg text-gray-900">{t('claim.askTitle')}</h3>
            <p className="text-sm text-gray-500 mt-1 mb-4 leading-relaxed">{t('claim.askHint')}</p>

            {/*
              Mã máy chủ sinh ra là 10 ký tự HEX IN HOA. `uppercase` chỉ đổi
              cách hiện; chữ thường gõ vào vẫn được đổi sang hoa lúc gửi, và
              chính máy chủ cũng tự hoa lên lần nữa trước khi so.
            */}
            <input
              id="claimcode"
              name="claimcode"
              type="text"
              autoFocus
              autoComplete="off"
              spellCheck="false"
              maxLength={20}
              value={maNhap}
              onChange={(ev) => setMaNhap(ev.target.value)}
              placeholder={t('claim.askPh')}
              className="w-full border border-gray-400 rounded-xl px-4 py-2.5 text-base font-mono tracking-widest uppercase focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition"
            />

            {maLoi && <p className="text-xs text-danger mt-2 leading-relaxed">{maLoi}</p>}

            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={() => setHoiMa('')}
                disabled={dangKiem}
                className="flex-1 border border-gray-400 text-gray-600 rounded-xl py-2.5 text-sm font-semibold hover:border-gray-500 disabled:opacity-50 transition-all"
              >
                {t('claim.cancel')}
              </button>
              <button
                type="submit"
                disabled={!maNhap.trim() || dangKiem}
                className={
                  'flex-1 rounded-xl py-2.5 text-sm font-semibold disabled:opacity-40 transition-colors ' +
                  (hoiMa === 'delete'
                    ? 'bg-danger text-on-danger hover:bg-danger-dark'
                    : 'bg-action border border-action-border text-on-action hover:bg-action-dark')
                }
              >
                {dangKiem ? t('claim.checking') : t(NHAN_VIEC[hoiMa])}
              </button>
            </div>
          </form>
        </div>
      )}

      {showReport && pet && (
        <ReportDialog
          petId={pet._id}
          onClose={(sent) => {
            setShowReport(false);
            if (sent) setReported(true);
          }}
        />
      )}
    </div>
  );
}
