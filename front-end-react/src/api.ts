import axios from 'axios';
import type { AxiosRequestConfig } from 'axios';
import claim from './claim';
import auth from './auth';
import { showToast } from './toast';
import { t } from './i18n';
import type {
  AdminReportPage,
  AdminStats,
  AnalyzeResult,
  AuthProviders,
  AuthResult,
  ChatMessage,
  ChatReply,
  CleanupResult,
  MapPage,
  MatchResult,
  Pet,
  PetPage,
  PetQuery,
  ReportReason,
  User,
} from './types';

/*
 * Thân của lệnh sửa tin: FormData khi có đổi ảnh, object khi chỉ đổi chữ.
 *
 * Giống mobile/src/api.ts. Back-end nhận cả hai vì nó chạy qua multer; chỗ
 * gọi chọn dạng nào tuỳ việc, nên kiểu phải cho cả hai đi qua.
 */
type PetPayload = FormData | Record<string, unknown>;

const http = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000' });

// Đã đăng nhập thì mọi request tự kèm token, server dùng nó để biết ai đang gọi.
http.interceptors.request.use((config) => {
  if (auth.token) config.headers.Authorization = `Bearer ${auth.token}`;
  return config;
});

// Token hết hạn hoặc bị thu hồi thì xoá phiên và NÓI RA.
//
// Trước đây chỉ lặng lẽ gọi auth.logout(). Các trang gọi API đều bắt lỗi rồi
// hiện trang rỗng, nên người dùng thấy "Tin của tôi" không có gì và không
// hiểu vì sao — trông như web hỏng, trong khi thật ra họ vừa bị đăng xuất.
//
// Tình huống này thành thường gặp từ khi đặt lại mật khẩu huỷ mọi phiên đang
// mở: đổi mật khẩu xong là token đang cầm trong tay hết hiệu lực ngay.
//
// Máy chủ đã nói rõ lý do trong body; dùng lại câu của nó thay vì đoán.
http.interceptors.response.use(
  (res) => res,
  (err) => {
    if (axios.isAxiosError(err) && err.response?.status === 401 && auth.isLoggedIn()) {
      auth.logout();
      // errorMessage khai ở dưới file; xem ghi chú ở đó về việc vì sao không
      // đọc thẳng err.response.data.message.
      const message = errorMessage(err);
      showToast(message || t('auth.expired'), 'error');
    }
    /*
     * Ném lại NGUYÊN thứ bắt được, không bọc vào Error mới.
     *
     * Bọc lại là nuốt mất err.response, mà mọi trang đều đọc mã trạng thái
     * để phân biệt 403 với 404 và 409.
     */
    return Promise.reject(err);
  }
);

/*
 * Sửa và xoá cần mã xác nhận của tin đó. Không có mã thì server trả 403.
 *
 * `ma` là mã người dùng vừa GÕ TAY, dùng cho người sửa tin từ máy khác —
 * máy đó chưa có gì trong localStorage. Chỉ lưu lại sau khi server đã nhận,
 * nên mã sai không bao giờ nằm lại trong máy.
 */
const claimHeader = (id: string, ma?: string): AxiosRequestConfig => {
  const code = ma || claim.get(id);
  return code ? { headers: { 'x-claim-code': code } } : {};
};

/*
 * Ba hàm bóc lỗi, dùng chung cho mọi trang.
 *
 * TypeScript khai biến trong catch là unknown — đúng, vì JavaScript ném được
 * bất cứ thứ gì, kể cả một chuỗi. Nên `err.response?.status` là đọc mò, và
 * lúc có thứ gì khác axios ném vào đây thì chính khối catch sẽ vỡ.
 *
 * axios.isAxiosError là hàm thu hẹp kiểu của chính axios: qua được nó thì
 * TypeScript biết chắc đây là lỗi axios và có .response. Gom vào một chỗ để
 * mười mấy trang không phải mỗi nơi tự xoay một kiểu — bản .jsx cũ viết
 * `err.response && err.response.data && err.response.data.message` ở khoảng
 * hai mươi chỗ, mỗi chỗ một dạng.
 *
 * Giống mobile/src/api.ts.
 */
export const errorStatus = (err: unknown): number | undefined =>
  axios.isAxiosError(err) ? err.response?.status : undefined;

/** Nguyên văn câu máy chủ trả về trong thân lỗi. Chuỗi rỗng nếu không có. */
export const errorMessage = (err: unknown): string => {
  if (!axios.isAxiosError(err)) return '';
  const than: unknown = err.response?.data;
  if (!than || typeof than !== 'object') return '';
  const { message } = than as { message?: unknown };
  return typeof message === 'string' ? message : '';
};

/*
 * Mã lỗi máy đọc được, nếu máy chủ có gửi.
 *
 * Khác errorMessage ở chỗ: `message` là câu cho NGƯỜI đọc và luôn bằng tiếng
 * Việt, còn `code` là thứ web tra ra câu dịch của mình. Hiện thẳng `message`
 * thì người để giao diện tiếng Anh vẫn nhận tiếng Việt.
 */
export const errorCode = (err: unknown): string => {
  if (!axios.isAxiosError(err)) return '';
  const than: unknown = err.response?.data;
  if (!than || typeof than !== 'object') return '';
  const { code } = than as { code?: unknown };
  return typeof code === 'string' ? code : '';
};

export default {
  getPets: (params?: PetQuery) => http.get<PetPage>('/pets', { params }),
  // Bản đồ có endpoint riêng vì nó cần mọi tin khớp bộ lọc cùng lúc, chỉ lấy
  // những trường vẽ ra được, và chỉ lấy tin đã ghim vị trí.
  getMapPets: (params?: PetQuery) => http.get<MapPage>('/pets/map', { params }),
  // Kèm mã xác nhận để server biết người xem có phải chủ tin không —
  // chủ tin thì nhận thêm trường đặc điểm bí mật.
  getPet: (id: string) => http.get<Pet>(`/pets/${id}`, claimHeader(id)),
  /*
   * FormData, không phải object: tin đăng có kèm ảnh.
   *
   * Kết quả có thêm claimCode — back-end trả mã xác nhận ĐÚNG MỘT LẦN ở
   * đây. Khai rõ ra để chỗ gọi không quên lưu nó lại; quên là người đăng
   * mất quyền sửa tin của mình vĩnh viễn.
   */
  createPet: (data: FormData) => http.post<Pet>('/pets', data),
  updatePet: (id: string, data: PetPayload, ma?: string) =>
    http.put<Pet>(`/pets/${id}`, data, claimHeader(id, ma)),
  deletePet: (id: string, ma?: string) =>
    http.delete<{ message: string }>(`/pets/${id}`, claimHeader(id, ma)),
  reportPet: (id: string, data: { reason: ReportReason; note?: string }) =>
    http.post<{ message: string }>(`/pets/${id}/report`, data),
  analyzeImage: (data: FormData) => http.post<AnalyzeResult>('/ai/analyze-image', data),
  // Đối chiếu nhiều ảnh nên lâu hơn hẳn các request khác, cho hạn rộng ra.
  findMatches: (id: string) =>
    http.get<MatchResult>(`/ai/match/${id}`, { timeout: 120000 }),
  chat: (messages: ChatMessage[]) =>
    http.post<ChatReply>('/ai/chat', { messages }, { timeout: 60000 }),

  register: (data: { name: string; email: string; password: string }) =>
    http.post<AuthResult>('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    http.post<AuthResult>('/auth/login', data),
  forgotPassword: (data: { email: string }) =>
    http.post<{ message: string }>('/auth/forgot-password', data),
  /*
   * HAI dạng, viết thành liên hợp chứ không gộp thành ba trường tuỳ chọn.
   *
   * Đặt lại mật khẩu đi theo một trong hai đường: đường dẫn trong thư (có
   * token) hoặc mã 6 số gõ tay (có email + code). Gộp thành
   * { token?, email?, code?, password } thì gửi token KÈM code cũng lọt, mà
   * gửi thiếu cả hai cũng lọt — đúng hai lỗi mà kiểu này sinh ra để chặn.
   */
  resetPassword: (
    data:
      | { token: string; password: string }
      | { email: string; code: string; password: string },
  ) => http.post<{ message: string }>('/auth/reset-password', data),
  // Hai dạng, cùng một lẽ với resetPassword ở trên: đường dẫn trong thư mang
  // token, còn mã 6 số gõ tay thì đi kèm email để máy chủ biết hỏi ai.
  verifyEmail: (data: { token: string } | { email: string; code: string }) =>
    http.post<AuthResult>('/auth/verify-email', data),
  resendVerification: (data: { email: string }) =>
    http.post<{ message: string }>('/auth/resend-verification', data),
  me: () => http.get<User>('/auth/me'),
  authProviders: () => http.get<AuthProviders>('/auth/providers'),
  googleLogin: (data: { credential: string }) =>
    http.post<AuthResult>('/auth/google', data),
  facebookLogin: (data: { accessToken: string }) =>
    http.post<AuthResult>('/auth/facebook', data),
  // { pets, total } giống getPets, không phải mảng trần — xem list_my_pets
  // trong back-end/api/controllers/petController.js.
  myPets: () => http.get<PetPage>('/pets/mine'),

  adminStats: () => http.get<AdminStats>('/admin/stats'),
  adminPets: (params?: PetQuery) => http.get<PetPage>('/admin/pets', { params }),
  adminDeletePet: (id: string) => http.delete<{ message: string }>(`/admin/pets/${id}`),
  adminCleanup: () => http.post<CleanupResult>('/admin/cleanup'),
  adminReports: (params?: { page?: number }) =>
    http.get<AdminReportPage>('/admin/reports', { params }),
  adminDismissReport: (id: string) =>
    http.delete<{ message: string }>(`/admin/reports/${id}`),
};
