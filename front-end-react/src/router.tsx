import { lazy } from 'react';
import type { ReactNode } from 'react';
import { createBrowserRouter, Navigate, useLocation, useRouteError } from 'react-router-dom';
import App from './App';
import NotFound from './pages/NotFound';
import auth from './auth';

/*
 * Mỗi trang là một TỆP RỜI, chỉ tải khi người dùng bấm sang.
 *
 * Bản Vue dùng `component: () => import('./views/Home.vue')`. Giữ đúng lối đó
 * chứ không nhập thẳng, vì hai lý do:
 *
 *   1. Người vào xem một tin không phải tải cả trang Quản trị và trang Đăng
 *      tin. Gộp hết vào một tệp thì mở trang chủ cũng tải luôn mọi thứ —
 *      Vite đã cảnh báo đúng chỗ này khi thử gộp.
 *
 *   2. Cả đoạn tự tải lại khi thiếu tệp ở dưới CHỈ có nghĩa khi tệp bị tách
 *      rời. Nhập thẳng thì đoạn đó thành mã chết, và tới lúc ai đó tách lại
 *      thì không còn ai nhớ vì sao cần nó.
 *
 * NotFound thì nhập thẳng: nó vừa là một tuyến đường, vừa là thứ hiện ra khi
 * tải tệp hỏng. Để nó nằm trong một tệp rời thì lúc mạng hỏng, chính trang
 * báo lỗi cũng không tải được.
 */
const Landing = lazy(() => import('./pages/Landing'));
const Home = lazy(() => import('./pages/Home'));
const PetDetail = lazy(() => import('./pages/PetDetail'));
const NewPet = lazy(() => import('./pages/NewPet'));
const EditPet = lazy(() => import('./pages/EditPet'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const MyPets = lazy(() => import('./pages/MyPets'));
const Profile = lazy(() => import('./pages/Profile'));
const Contact = lazy(() => import('./pages/Contact'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Admin = lazy(() => import('./pages/Admin'));

/*
 * Vào trang cần đăng nhập mà chưa đăng nhập thì đẩy sang /login, NHỚ đường cũ
 * để đăng nhập xong quay lại đúng chỗ.
 *
 * Bản Vue làm bằng router.beforeEach đọc meta.requiresAuth. React Router
 * không có hook chặn toàn cục tương đương, nên bọc từng tuyến đường cần chặn
 * vào component này.
 *
 * Đọc auth.isLoggedIn() chứ không đọc qua useAuth(): đây là một lần quyết
 * định lúc vào trang, không phải một giá trị cần vẽ lại. Dùng hook ở đây thì
 * lúc người dùng bấm Đăng xuất, component này vẽ lại và đá họ sang /login
 * ngay giữa chừng — mà App đã lo việc đó rồi, lo hai lần thì hai lần chuyển
 * trang chồng lên nhau.
 */
/*
 * ReactNode cho children, không phải JSX.Element.
 *
 * Bảng tuyến đường bọc cả <Suspense> lẫn component trang vào đây, mà
 * JSX.Element loại bỏ mảng và chuỗi — hẹp hơn thứ React thật sự nhận.
 */
interface CanQuyenProps {
  admin?: boolean;
  children: ReactNode;
}

function CanQuyen({ admin = false, children }: CanQuyenProps) {
  const location = useLocation();

  if (!auth.isLoggedIn()) {
    // fullPath của Vue = đường dẫn + query + hash.
    const duongCu = location.pathname + location.search + location.hash;
    return <Navigate to={`/login?next=${encodeURIComponent(duongCu)}`} replace />;
  }

  // Đã đăng nhập nhưng không phải quản trị viên: KHÔNG lộ trang, đẩy về trang
  // chủ. Hiện một câu "bạn không có quyền" cũng là nói cho người lạ biết ở
  // đây có một trang đáng để thử.
  if (admin && !auth.isAdmin()) return <Navigate to="/" replace />;

  return children;
}

/*
 * Deploy bản mới xong thì trang đang mở trong trình duyệt hỏng một nửa.
 *
 * Mỗi trang là một tệp rời, chỉ tải khi người dùng bấm sang. Tên tệp có kèm
 * mã băm nội dung, nên deploy bản mới là tên đổi và tệp cũ biến mất khỏi máy
 * chủ. Ai đang mở web từ trước thì vẫn giữ bản đồ tên CŨ trong bộ nhớ: trang
 * hiện tại chạy bình thường vì đã tải xong, nhưng bấm sang trang khác là đi
 * tìm một tệp không còn tồn tại.
 *
 * Triệu chứng: bấm "Đăng tin" và KHÔNG CÓ GÌ XẢY RA, không một dòng lỗi nào.
 *
 * Vue Router im lặng huỷ chuyến đi. React Router thì ném lỗi lên errorElement
 * — khác chỗ báo, nhưng cùng một lỗi và cùng một cách chữa: tải lại trang để
 * lấy index.html mới mang bản đồ tên mới.
 */
const KHOA_TAI_LAI = 'lostpets:tai-lai-vi-chunk-hong';
const CACH_NHAU_TOI_THIEU_MS = 10000;

const doc = (khoa: string): string | null => {
  // Cửa sổ ẩn danh hoặc trình duyệt chặn lưu trữ thì ném lỗi ngay ở đây.
  try { return sessionStorage.getItem(khoa); } catch { return null; }
};
const ghi = (khoa: string, giaTri: string): void => {
  try { sessionStorage.setItem(khoa, giaTri); } catch { /* không lưu được thì thôi */ }
};

/*
 * err là unknown: useRouteError trả về bất cứ thứ gì tuyến đường ném ra.
 *
 * Bản cũ đọc err.message thẳng và sống nhờ `err &&`. Nhưng một tuyến đường
 * ném ra chuỗi thì `err.message` là undefined, không phải chính chuỗi đó —
 * và lúc ấy nhánh tải lại trang không bao giờ chạy.
 */
const laLoiThieuTep = (err: unknown): boolean => {
  const m =
    err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  return /Loading chunk|Loading CSS chunk|ChunkLoadError|dynamically imported module/i.test(m);
};

function LoiTuyenDuong() {
  const err = useRouteError();

  if (laLoiThieuTep(err)) {
    // Chặn vòng lặp tải lại vô hạn: nếu vừa tải lại chưa tới 10 giây mà vẫn
    // hỏng thì máy chủ đang thiếu tệp thật, tải lại nữa cũng vậy.
    const lanTruoc = Number(doc(KHOA_TAI_LAI) || 0);
    if (Date.now() - lanTruoc >= CACH_NHAU_TOI_THIEU_MS) {
      ghi(KHOA_TAI_LAI, String(Date.now()));
      window.location.reload();
      return null;
    }
  }

  // Mọi lỗi khác, và cả trường hợp tải lại rồi vẫn hỏng: hiện trang 404 thay
  // vì để trắng màn. Người dùng còn đường quay về trang chủ.
  return <NotFound />;
}

/*
 * Bảng tuyến đường.
 *
 * ĐỦ CẢ 14 TUYẾN. Danh sách gốc nằm ở docs/chuyen-sang-react.md mục 4, và
 * khớp từng dòng với bảng dưới đây.
 *
 * Hai tuyến đáng để ý:
 *
 *   /privacy   KHÔNG đặt sau lớp chặn quyền nào. Meta đòi một đường dẫn chính
 *              sách bảo mật mở cho mọi người thì mới cho chuyển ứng dụng
 *              Facebook sang chế độ Live.
 *
 *   /admin     Chặn bằng <CanQuyen admin>. Không phải quản trị viên thì đẩy về
 *              trang chủ chứ KHÔNG hiện câu "bạn không có quyền" — câu đó là
 *              nói cho người lạ biết ở đây có một trang đáng để thử.
 */
const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <App />,
      errorElement: <LoiTuyenDuong />,
      children: [
        // "/" la trang don khach, danh sach tin o "/pets". Hai trang tra loi
        // hai cau hoi khac nhau: nguoi vao lan dau hoi cho nay la cho gi,
        // nguoi quay lai hoi co tin nao moi khong.
        { index: true, element: <Landing /> },
        { path: 'pets', element: <Home /> },
        { path: 'pet/:id', element: <PetDetail /> },
        { path: 'new', element: <NewPet /> },
        { path: 'pet/:id/edit', element: <EditPet /> },
        { path: 'login', element: <Login /> },
        { path: 'register', element: <Register /> },
        { path: 'forgot-password', element: <ForgotPassword /> },
        // Mã đặt lại đi qua QUERY, không qua đường dẫn — xem ghi chú trong
        // ResetPassword.tsx.
        { path: 'reset-password', element: <ResetPassword /> },
        { path: 'verify-email', element: <VerifyEmail /> },
        { path: 'contact', element: <Contact /> },
        /*
          PHẢI công khai, không đặt sau lớp chặn quyền nào: Meta đòi một đường
          dẫn chính sách bảo mật mở cho mọi người thì mới cho chuyển ứng dụng
          Facebook sang chế độ Live.
        */
        { path: 'privacy', element: <Privacy /> },
        {
          path: 'me',
          element: (
            <CanQuyen>
              <MyPets />
            </CanQuyen>
          ),
        },
        // Thêm sau đợt chuyển sang React, nên không có trong bảng 14 tuyến
        // của docs/chuyen-sang-react.md. Bản Vue không có trang này.
        {
          path: 'profile',
          element: (
            <CanQuyen>
              <Profile />
            </CanQuyen>
          ),
        },
        {
          path: 'admin',
          element: (
            <CanQuyen admin>
              <Admin />
            </CanQuyen>
          ),
        },
        // Mọi đường dẫn chưa chuyển đều rơi vào đây.
        { path: '*', element: <NotFound /> },
      ],
    },
  ],
  {
    /*
     * Thay cho `base: process.env.BASE_URL` của Vue Router.
     *
     * Dùng khi web không nằm ở gốc tên miền mà nằm trong một thư mục con.
     * Hiện tại nó là '/' nên không đổi gì, nhưng bỏ hẳn dòng này thì ngày nào
     * đó ai đặt `base` trong vite.config.ts sẽ thấy trang chủ chạy được còn
     * mọi đường dẫn khác ra 404 — mà không có lỗi nào chỉ về đây.
     *
     * React Router đòi basename không có dấu '/' ở cuối, còn Vite thì luôn
     * trả về có. Cắt đi, trừ trường hợp chuỗi chỉ có đúng một dấu '/'.
     */
    basename: (import.meta.env.BASE_URL || '/').replace(/(.)\/$/, '$1'),
  },
);

export { CanQuyen };
export default router;
