# Front-end — React 19 + Vite + TypeScript

Giao diện web của LostPets. Tài liệu chính của dự án nằm ở
[`../README.md`](../README.md) và [`../CONTRIBUTING.md`](../CONTRIBUTING.md);
file này chỉ nói những thứ riêng của thư mục này.

## Chạy

```bash
npm install
npm run dev        # http://localhost:8080
```

Cần back-end chạy ở `http://localhost:3000` trước, không thì danh sách tin trống.

| Lệnh | Làm gì |
|---|---|
| `npm run dev` | máy chủ phát triển, cổng 8080 |
| `npm run build` | dựng bản production vào `dist/` |
| `npm run preview` | xem thử bản vừa dựng |
| `npm test` | chạy Jest |
| `npm run typecheck` | kiểm kiểu bằng `tsc --noEmit` |

> Bản Vue cũ dùng `npm run serve`. Vite không có lệnh đó — gõ vào chỉ nhận
> "Missing script".

> **`npm test` KHÔNG kiểm kiểu.** Jest biên dịch qua Babel, mà Babel chỉ
> bóc phần khai kiểu đi rồi chạy — nó không kiểm gì cả. Cả `npm run build`
> cũng vậy, vì Vite cũng dùng cách đó. Nghĩa là một tệp sai kiểu vẫn qua
> được cả test lẫn bản dựng. Phải chạy `npm run typecheck` riêng, và chạy
> nó trước khi đẩy code.

## Biến môi trường

Vite **chỉ** đọc biến có tiền tố `VITE_`, và đọc qua `import.meta.env` chứ
không qua `process.env`. Đặt tên kiểu `VUE_APP_*` thì nó bỏ qua, không báo lỗi
gì.

| Biến | Dùng ở đâu |
|---|---|
| `VITE_API_URL` | `src/api.ts` — địa chỉ back-end. Bản production đọc từ `.env.production` (`https://lostpets-kz3s.onrender.com`); chỉ rơi về `http://localhost:3000` khi chạy `npm run dev`. Đừng khai lại biến này ở Dockerfile hay Render — biến môi trường thật đè lên tệp .env |
| `VITE_GOOGLE_CLIENT_ID` | `src/components/SocialLogin.tsx` |
| `VITE_FACEBOOK_APP_ID` | `src/components/SocialLogin.tsx` |

`.env.production` dùng lúc build bản thật. Muốn đổi khi chạy ở máy thì tạo
`.env.local` — tệp đó đã bị `.gitignore` chặn.

**Mấy biến này nhúng vào bundle LÚC BUILD, không đọc lúc chạy.** Đổi giá trị
trên Render thì phải build lại mới có tác dụng.

> Nút đăng nhập Google/Facebook chỉ hiện khi **đủ cả hai phía**: front-end có
> mã ứng dụng (bảng trên), và back-end có `GOOGLE_CLIENT_ID` / `FACEBOOK_APP_ID`.
> Thiếu bên nào thì nút lặng lẽ ẩn đi, **không báo lỗi gì** — phần đăng nhập
> bằng mật khẩu vẫn chạy nên nhìn qua tưởng mọi thứ bình thường.

## Cấu trúc

```
index.html              điểm vào của Vite, KHÔNG nằm trong public/
public/                 chép nguyên vào dist/
  logo.png              thanh điều hướng và icon tab trỏ tới đây
  .well-known/
    assetlinks.json     để đường dẫn trong email mở thẳng app Android
src/
  main.tsx              createRoot + RouterProvider
  App.tsx               khung: thanh điều hướng, chân trang, Toast, ChatWidget
  router.tsx            16 tuyến đường, chặn quyền, tự tải lại khi thiếu tệp
  types.ts              kiểu dùng chung, đối chiếu với model của back-end
  pages/                16 trang
  components/           9 component
  api.ts  auth.ts  i18n.ts  toast.ts  chat.ts  map.ts  geocode.ts ...
tests/                  Jest, 51 bài
tsconfig.json           strict: true, allowJs: false
```

Toàn bộ `src/` và `tests/` là TypeScript — `allowJs` đã tắt, nên thêm một
tệp `.js` vào đây là nó nằm ngoài tầm kiểm của `tsc` mà không ai báo.

`tailwind.config.ts` và `vite.config.ts` cũng là TypeScript, nhưng vì lý do
khác nhau: `vite.config.ts` thì Vite hỗ trợ sẵn, còn `tailwind.config.ts`
là vì `src/map.ts` nhập bảng màu từ đó (xem phần dưới) — để nó là `.js`
thì cả bảng màu vào tới mã nguồn dưới dạng `any`. `jest.config.js`,
`babel.config.js` và `postcss.config.js` vẫn là `.js`: không tệp nào trong
`src/` nhập chúng, nên để `.ts` chỉ thêm một bước nạp mà không được gì.

## Vài chỗ đáng biết trước khi sửa

**Store không dùng Context.** `auth.ts`, `i18n.ts`, `toast.ts` và `chat.ts` tự
giữ store ở cấp module rồi nối vào React bằng `useSyncExternalStore`. Nhờ vậy
mã **không phải component** vẫn gọi được — bộ chặn lỗi của axios gọi `t()` để
dịch câu thông báo. Bọc Provider thì giá trị nằm trong cây React, ngoài cây
không với tới.

**Mỗi trang là một tệp rời** (`React.lazy`). Đoạn tự tải lại khi thiếu tệp
trong `router.tsx` chỉ có nghĩa khi tệp bị tách như vậy — nhập thẳng là biến
nó thành mã chết.

**Leaflet điều khiển bằng lệnh.** Trong `PetMap.tsx` và `MapPicker.tsx`, đối
tượng bản đồ nằm trong `ref` chứ không trong state, và `map.remove()` trong
phần dọn là bắt buộc — React 19 chạy effect hai lần ở chế độ phát triển, thiếu
dọn là hai bản đồ chồng lên nhau.

**Jest cố ý không dựng component.** 51 test chỉ phủ các module thuần. Test
xanh nghĩa là "dựng được và phần logic đúng", không nói gì về giao diện — phần
đó phải mở trình duyệt ra xem.

**Bảng màu có một nguồn duy nhất: `tailwind.config.ts`.** Bản đồ vẽ bằng
HTML thô nối chuỗi nên lớp tiện ích của Tailwind không với tới, vì vậy
`src/map.ts` nhập `BIEN_MAU` từ chính tệp cấu hình đó. Viết cứng mã màu ở
map.ts thì đổi bảng màu xong bản đồ vẫn giữ màu cũ, mà phải mở đúng trang
bản đồ mới thấy.

## Nguồn ảnh

`public/hero.jpg` và `public/hero-small.jpg` — ảnh bìa trang đón khách — **do
AI sinh ra**, không phải ảnh chụp thật và không lấy từ kho ảnh nào.

Ghi lại ở đây vì đây là đồ án: người chấm có quyền hỏi bản quyền từng tấm ảnh,
mà một tấm ảnh không rõ gốc thì không trả lời được. Ảnh do AI sinh không vướng
bản quyền của ai, nhưng chỉ khi nói rõ nó là ảnh AI — để lập lờ thì người xem
mặc định đó là ảnh chụp thật.

Hai tệp là cùng một ảnh ở hai cỡ: bản 1376×768 cho màn rộng, bản 768×428 cho
màn nhỏ, khai qua `srcSet` trong `pages/Landing.tsx`.
