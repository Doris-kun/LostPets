// Token và thông tin tài khoản, giữ trong localStorage để F5 không mất phiên.
//
// Bản Vue dùng Vue.observable để thanh điều hướng tự cập nhật khi đăng nhập
// hoặc đăng xuất. React không có thứ tương đương sẵn, nên file này tự giữ một
// store nhỏ: một bộ đếm phiên bản, một danh sách người nghe, và hook useAuth
// ở cuối file nối chúng vào React qua useSyncExternalStore.
//
// Tự giữ store trong chính file này chứ không dựng một module store dùng
// chung: bản Vue cũng vậy — mỗi file một observable riêng — và mỗi store ở
// đây chỉ vài dòng, gom lại một chỗ chỉ thêm một lớp phải đi qua.

/*
 * ----------------------------------------------------------------------
 * localStorage là LỰA CHỌN CÓ Ý THỨC, không phải chỗ sót.
 *
 * Nhược điểm thì rõ và không bào chữa được: JavaScript trên trang đọc được
 * localStorage, nên một lỗ XSS ở bất cứ đâu trong web này là lấy được token.
 * Cách chặn triệt để là để token trong cookie `httpOnly` — JavaScript không
 * với tới được cookie đó.
 *
 * Vì sao vẫn chưa làm, ba lý do, theo thứ tự nặng dần:
 *
 *   1. Cookie thì trình duyệt TỰ gửi kèm mọi request sang miền đó, nên phải
 *      dựng thêm hàng rào CSRF (token chống giả mạo, hoặc SameSite đủ chặt)
 *      — thứ mà kiểu Authorization: Bearer hiện nay không cần tới.
 *   2. Front-end và back-end nằm ở HAI MIỀN khác nhau (Vercel và Render).
 *      Cookie qua miền khác phải SameSite=None, tức là bắt buộc Secure, và
 *      CORS phải bật credentials ở cả hai đầu. Sai một mắt là phiên đăng
 *      nhập im lặng không giữ được — mà chỉ trên bản deploy, còn ở máy phát
 *      triển (cùng localhost) thì vẫn chạy ngon.
 *   3. App điện thoại gửi token bằng Bearer và giữ nó trong SecureStore —
 *      nó không dựng quanh cookie, nên back-end vẫn phải nhận Bearer dù web
 *      có đổi hay không. Đổi riêng web là nuôi HAI cơ chế xác thực song song
 *      thay vì một.
 *
 * Thiệt hại đã bị chặn bớt bằng ba thứ có sẵn:
 *
 *   - Token sống 7 ngày, KHÔNG phải vĩnh viễn.
 *   - `tokenVersion` bên back-end: đổi hoặc đặt lại mật khẩu là mọi token đã
 *     phát chết ngay, nên người bị chiếm tài khoản có đường tự cứu.
 *   - Mọi request có đăng nhập đều đọc lại tài khoản từ database rồi đối
 *     chiếu, nên thu hồi quyền có tác dụng tức thì chứ không đợi token hết
 *     hạn. Xem back-end/api/middleware/auth.js.
 *
 * Nói cách khác: chỗ này đánh đổi "chịu được XSS" lấy "một cơ chế xác thực
 * cho cả web lẫn app". Ai định đổi sang cookie thì phải đổi CẢ BA chỗ —
 * back-end, web, app — và làm CSRF cùng lúc, chứ không đổi riêng file này.
 */
import { useSyncExternalStore } from 'react';
import type { User } from './types';

const TOKEN_KEY = 'auth:token';
const USER_KEY = 'auth:user';

const read = (key: string): string | null => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const write = (key: string, value: string | null): void => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* chế độ ẩn danh */ }
};

/*
 * User | null, không phải User.
 *
 * JSON.parse trả về any, nên không khai gì thì storedUser là any và cả
 * state.user cũng thành any — mọi chỗ đọc user.name mà không hỏi đã đăng
 * nhập chưa đều lọt. Đó đúng là loại lỗi hay gặp nhất ở đây: trang hồ sơ
 * mở lúc chưa đăng nhập.
 *
 * Ép thành User sau JSON.parse là nói dối có chủ ý và phải nói rõ: thứ đọc
 * lên từ localStorage là ảnh chụp từ một phiên bản web nào đó trước đây,
 * không có gì bảo đảm nó đủ trường. Vì vậy User.emailVerified khai tuỳ
 * chọn — xem ghi chú trong types.ts.
 */
let storedUser: User | null = null;
try {
  storedUser = JSON.parse(read(USER_KEY) || 'null') as User | null;
} catch {
  storedUser = null;
}

export const state: { token: string | null; user: User | null } = {
  token: read(TOKEN_KEY),
  user: storedUser,
};

/*
 * Phần nối với React.
 *
 * phienBan là một SỐ, không phải object. useSyncExternalStore so sánh ảnh
 * chụp bằng Object.is: trả về một object mới mỗi lần gọi là React thấy "đổi
 * rồi" ở mọi lần vẽ và quay vòng vô tận. Một con số tăng dần thì so sánh luôn
 * đúng, và nó cũng đủ để báo "có gì đó vừa đổi, đọc lại đi".
 */
let phienBan = 0;
/*
 * Set<() => void>: useSyncExternalStore gọi theoDoi và truyền vào một hàm
 * không tham số, không giá trị trả về. Khai rõ ra thì gọi goi(gi) hay đọc
 * giá trị trả về của nó đều bị chặn ngay.
 */
const nguoiNghe = new Set<() => void>();

const bao = (): void => {
  phienBan += 1;
  nguoiNghe.forEach((goi) => goi());
};

const theoDoi = (goi: () => void): (() => void) => {
  nguoiNghe.add(goi);
  return () => nguoiNghe.delete(goi);
};

const auth = {
  state,
  get token() { return state.token; },
  get user() { return state.user; },
  isLoggedIn() { return Boolean(state.token); },
  isAdmin() { return Boolean(state.user && state.user.role === 'admin'); },

  login(token: string, user: User): void {
    state.token = token;
    state.user = user;
    write(TOKEN_KEY, token);
    write(USER_KEY, JSON.stringify(user));
    bao();
  },

  // Cập nhật lại thông tin tài khoản mà KHÔNG đụng tới token.
  //
  // Cần vì bản sao tài khoản trong trình duyệt là ảnh chụp lúc đăng nhập và
  // trước đây không bao giờ được làm mới. Đổi vai trò ở nơi khác — xác minh
  // email trên điện thoại, được cấp quyền quản trị, bị gỡ quyền — thì máy này
  // vẫn hiện thông tin cũ cho tới khi đăng xuất rồi đăng nhập lại.
  setUser(user: User): void {
    state.user = user;
    write(USER_KEY, JSON.stringify(user));
    bao();
  },

  logout() {
    state.token = null;
    state.user = null;
    write(TOKEN_KEY, null);
    write(USER_KEY, null);
    bao();
  },
};

/*
 * Chữ cái đầu của tên, tối đa hai chữ: "Phạm Thái Nam" -> "PN".
 *
 * Nằm ở đây chứ không trong App.tsx vì hai chỗ cùng vẽ avatar: nút tài khoản
 * trên thanh menu và trang hồ sơ. Mỗi chỗ một bản thì sớm muộn hai avatar của
 * cùng một người ra hai chữ khác nhau.
 */
export function chuDau(name: string | null | undefined): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

/**
 * Đọc phiên đăng nhập trong một component, và vẽ lại khi nó đổi.
 *
 * Trả về giá trị đọc tại thời điểm vẽ chứ không trả về chính `auth`: trả về
 * `auth` thì component nào quên đọc qua hook vẫn chạy được lúc thử, rồi im
 * lặng không cập nhật khi người dùng đăng xuất ở tab khác.
 */
export function useAuth() {
  useSyncExternalStore(theoDoi, () => phienBan, () => phienBan);

  return {
    token: state.token,
    user: state.user,
    isLoggedIn: Boolean(state.token),
    isAdmin: Boolean(state.user && state.user.role === 'admin'),
  };
}

export default auth;
