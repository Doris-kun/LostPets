import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { useLanguage } from './language';
import type { User } from '../types';

/*
 * Quản lý phiên đăng nhập: token và thông tin tài khoản.
 *
 * Tương đương front-end/src/auth.js bên web, nhưng khác hai chỗ:
 *
 *   1. Web đọc localStorage ra kết quả NGAY. Mobile dùng SecureStore phải
 *      CHỜ, nên lúc app vừa mở chưa biết đã đăng nhập hay chưa. Có thêm cờ
 *      `loading` để màn hình biết mà đừng vội kết luận là khách vãng lai.
 *
 *   2. Web dùng Vue.observable, mobile dùng Context — giống hệt cách
 *      context/language.js và context/theme.js đang làm.
 */

/*
 * ----------------------------------------------------------------------
 * Token nằm trong SecureStore, KHÔNG phải AsyncStorage.
 *
 * AsyncStorage không mã hoá gì cả: trên Android nó là một tệp
 * SharedPreferences đọc được bằng `adb backup` hoặc trên máy đã root, trên
 * iOS là một tệp trong hộp cát của app. Token thì sống bảy ngày và không có
 * cách nào rút lại trừ khi chủ tài khoản tự đổi mật khẩu — ai lấy được nó là
 * đăng được tin, sửa được tin, và đọc được đặc điểm bí mật của mọi tin họ.
 *
 * SecureStore đẩy xuống Keystore của Android và Keychain của iOS, nên giá
 * trị nằm trên ổ đĩa ở dạng đã mã hoá bằng khoá của chính thiết bị.
 *
 * Giá phải trả: không có multiGet/multiSet, nên mỗi lần là hai lượt chạm ổ
 * đĩa thay vì một. Chạy song song bằng Promise.all cho đỡ.
 *
 * Thứ KHÔNG đổi: mã xác nhận tin của khách vãng lai vẫn ở AsyncStorage
 * (claim.ts). Việc đó nên làm, nhưng là một đợt riêng — mã xác nhận có
 * đường đọc đồng bộ ở nhiều chỗ hơn.
 */

/*
 * Dấu hai chấm KHÔNG dùng được làm khoá của SecureStore.
 *
 * Tài liệu Expo nói rõ khoá chỉ nhận chữ, số, và ba dấu . - _ — nên khoá cũ
 * `auth:token` phải đổi thành `auth.token`. Giữ nguyên dấu hai chấm thì
 * SecureStore ném lỗi lúc ghi, mà chỗ ghi lại .catch(() => {}) để giao diện
 * không bị chặn, nên hỏng sẽ IM LẶNG: đăng nhập xong vẫn dùng được cả
 * phiên, chỉ là mở lại app thì mất phiên, và không một dòng lỗi nào.
 */
const TOKEN_KEY = 'auth.token';
const USER_KEY = 'auth.user';

// Khoá cũ trong AsyncStorage. Chỉ còn dùng để chuyển phiên sang một lần,
// xem docPhien() bên dưới.
const TOKEN_KEY_CU = 'auth:token';
const USER_KEY_CU = 'auth:user';

/*
 * SecureStore có dùng được trên máy này không.
 *
 * isAvailableAsync chỉ trả true trên Android và iOS. Trên web nó không có
 * (expo-secure-store không hỗ trợ web), mà app này có khai mục `web` trong
 * app.json nên vẫn chạy được bằng `expo start --web` lúc phát triển. Không
 * hỏi trước thì mở bản web là nổ ngay ở màn đầu tiên.
 *
 * Hỏi một lần rồi nhớ: câu trả lời không đổi giữa chừng một lần chạy.
 *
 * Nhớ LỜI HỨA chứ không nhớ kết quả. Hai chỗ đọc đầu tiên chạy song song
 * (Promise.all trong docPhien), nên nhớ kết quả thì cả hai đều thấy "chưa có"
 * và cùng đi hỏi — đúng một lần thừa, không sai nhưng cũng không cần.
 */
let khoAnHoi: Promise<boolean> | null = null;

const dungDuocKhoAn = (): Promise<boolean> => {
  if (!khoAnHoi) khoAnHoi = SecureStore.isAvailableAsync().catch(() => false);
  return khoAnHoi;
};

/*
 * Một lớp mỏng: SecureStore nếu có, không thì AsyncStorage.
 *
 * Đường lui về AsyncStorage CHỈ chạy ở chỗ SecureStore không tồn tại, tức
 * là bản web lúc phát triển. Trên điện thoại thật thì nó không bao giờ được
 * dùng tới — nếu không, đổi cả file này thành vô nghĩa.
 */
const kho = {
  async doc(key: string): Promise<string | null> {
    if (await dungDuocKhoAn()) return SecureStore.getItemAsync(key);
    return AsyncStorage.getItem(key);
  },
  async ghi(key: string, value: string): Promise<void> {
    if (await dungDuocKhoAn()) return SecureStore.setItemAsync(key, value);
    return AsyncStorage.setItem(key, value);
  },
  async xoa(key: string): Promise<void> {
    if (await dungDuocKhoAn()) return SecureStore.deleteItemAsync(key);
    return AsyncStorage.removeItem(key);
  },
};

/*
 * Đọc phiên của lần chạy trước, và chuyển phiên cũ sang nếu cần.
 *
 * Bước chuyển KHÔNG phải để cho đẹp. Thiếu nó thì bản cập nhật này đẩy mọi
 * người đang đăng nhập ra ngoài: token của họ nằm ở AsyncStorage dưới khoá
 * cũ, mà chỗ đọc mới thì tìm trong SecureStore dưới khoá mới. Họ sẽ thấy app
 * tự đăng xuất sau khi cập nhật và tưởng là lỗi.
 *
 * Xoá khoá cũ ngay sau khi chuyển. Để lại thì bản sao KHÔNG mã hoá vẫn nằm
 * nguyên đó, và cả việc làm này thành bằng không.
 */
async function docPhien(): Promise<{ token: string | null; user: string | null }> {
  const [token, user] = await Promise.all([kho.doc(TOKEN_KEY), kho.doc(USER_KEY)]);
  if (token) return { token, user };

  const cu = Object.fromEntries(await AsyncStorage.multiGet([TOKEN_KEY_CU, USER_KEY_CU]));
  const tokenCu = cu[TOKEN_KEY_CU];
  const userCu = cu[USER_KEY_CU] ?? null;
  if (!tokenCu) return { token: null, user: null };

  try {
    await kho.ghi(TOKEN_KEY, tokenCu);
    if (userCu) await kho.ghi(USER_KEY, userCu);
    await AsyncStorage.multiRemove([TOKEN_KEY_CU, USER_KEY_CU]);
  } catch {
    // Chuyển không xong thì cứ để khoá cũ nằm đó và thử lại lần mở sau.
    // Vẫn trả token ra: đẩy người ta ra ngoài là cái giá đắt hơn nhiều.
  }

  return { token: tokenCu, user: userCu };
}

/*
 * ----------------------------------------------------------------------
 * Phần cầu nối với api.js
 *
 * api.js là một module thường, không phải component, nên KHÔNG gọi được hook
 * để lấy token ra. Mà mỗi request lại cần kèm token.
 *
 * Giải pháp: giữ thêm một bản token ở cấp module ngay tại đây. Provider cập
 * nhật nó mỗi khi đăng nhập hoặc đăng xuất, api.js chỉ việc đọc.
 *
 * Chiều phụ thuộc chỉ đi MỘT HƯỚNG: api.js -> file này. File này tuyệt đối
 * không import api.js, nếu không hai file sẽ gọi vòng tròn lẫn nhau.
 */
let currentToken: string | null = null;
let handleUnauthorized: () => void = () => {};

export const getToken = (): string | null => currentToken;

// api.js gọi hàm này khi server trả 401 — token hết hạn hoặc bị thu hồi.
export const reportUnauthorized = () => handleUnauthorized();

export interface AuthValue {
  token: string | null;
  user: User | null;
  /** true = chưa đọc xong ổ đĩa. KHÁC với "đã đọc xong và không ai đăng nhập". */
  loading: boolean;
  isLoggedIn: boolean;
  isAdmin: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // AuthProvider nằm TRONG LanguageProvider (xem App.tsx) nên gọi được hook này.
  const { t } = useLanguage();

  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  // Chưa đọc xong ổ đĩa. Khác với "đã đọc xong và không có ai đăng nhập".
  const [loading, setLoading] = useState(true);

  // Đọc phiên của lần chạy trước. Chạy đúng một lần lúc app mở.
  useEffect(() => {
    let ignore = false;

    docPhien()
      .then((saved) => {
        if (ignore) return;
        if (!saved.token) return;

        currentToken = saved.token;
        setToken(saved.token);

        try {
          setUser(JSON.parse(saved.user || 'null'));
        } catch {
          // Dữ liệu hỏng thì bỏ qua phần thông tin, token vẫn dùng được.
          // Màn hình nào cần tên thì gọi /auth/me lấy lại.
        }
      })
      .catch(() => {
        // Không đọc được thì coi như chưa đăng nhập.
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  /*
   * Đã báo "hết phiên" chưa, để không hiện ba hộp thoại chồng nhau khi vài
   * lượt gọi cùng nhận 401 một lúc. Đăng nhập lại thì xoá dấu, vì lần sau là
   * một phiên khác.
   */
  const daBao = useRef(false);

  const login = useCallback((nextToken: string, nextUser: User) => {
    daBao.current = false;
    currentToken = nextToken;
    setToken(nextToken);
    setUser(nextUser);

    // Không await: giao diện phải đổi ngay, ghi ổ đĩa chậm vài mili giây
    // cũng không ai chờ.
    //
    // SecureStore không có multiSet nên đây là hai lượt ghi, chạy song song.
    Promise.all([
      kho.ghi(TOKEN_KEY, nextToken),
      kho.ghi(USER_KEY, JSON.stringify(nextUser)),
    ]).catch(() => {});
  }, []);

  const logout = useCallback(() => {
    currentToken = null;
    setToken(null);
    setUser(null);
    /*
     * Xoá CẢ khoá cũ trong AsyncStorage.
     *
     * Bình thường docPhien() đã xoá chúng lúc mở app. Nhưng nếu lượt chuyển
     * đó hỏng giữa đường — ghi được vào SecureStore mà xoá khoá cũ thì
     * không — thì token cũ vẫn nằm đó, và đăng xuất xong mở lại app là
     * docPhien() tìm thấy nó rồi ĐĂNG NHẬP LẠI cho người vừa bấm đăng xuất.
     */
    Promise.all([
      kho.xoa(TOKEN_KEY),
      kho.xoa(USER_KEY),
      AsyncStorage.multiRemove([TOKEN_KEY_CU, USER_KEY_CU]),
    ]).catch(() => {});
  }, []);

  // Nối hàm đăng xuất vào cái móc mà api.js sẽ giật khi gặp 401.
  // Đặt trong effect để luôn trỏ tới bản logout mới nhất.
  useEffect(() => {
    /*
     * Bị đăng xuất ÉP BUỘC thì phải nói ra.
     *
     * Trước đây chỗ này chỉ gọi logout(): người dùng đang xem dở bỗng thành
     * khách, không một lời giải thích, và họ sẽ tưởng app lỗi. Chuyện này nay
     * xảy ra thật chứ không còn hiếm — back-end huỷ mọi phiên cũ sau khi đổi
     * mật khẩu (PR #94), nên đổi mật khẩu trên web là máy này bị đẩy ra ngay.
     *
     * Hai điều kiện trước khi báo:
     *
     *   1. Phải ĐANG có phiên. Khách vãng lai gặp 401 là chuyện bình thường
     *      của vài đường API, báo cho họ thì vừa sai vừa khó hiểu.
     *   2. Chỉ báo MỘT lần. Mở một màn là vài lượt gọi chạy song song, hỏng
     *      cùng lúc thì không được đổ ra ba cái hộp thoại chồng lên nhau.
     */
    handleUnauthorized = () => {
      if (!currentToken) return;
      if (daBao.current) return;
      daBao.current = true;

      logout();
      Alert.alert(t('auth.expiredTitle'), t('auth.expiredText'));
    };

    return () => {
      handleUnauthorized = () => {};
    };
  }, [logout, t]);

  const value = useMemo(
    () => ({
      token,
      user,
      loading,
      isLoggedIn: Boolean(token),
      isAdmin: user?.role === 'admin',
      login,
      logout,
    }),
    [token, user, loading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  // Gọi hook này ở component nằm ngoài AuthProvider thì context là null, và
  // lỗi thật sẽ hiện ra ở dòng `const { user } = ...` rất khó hiểu.
  if (!context) throw new Error('useAuth phải nằm trong <AuthProvider>');

  return context;
}
