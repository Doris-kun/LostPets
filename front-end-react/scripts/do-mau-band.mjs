/*
 * Đo màu ảnh dải nền (`public/band.jpg`) để chọn hai biến `band` và
 * `on-band` trong `tailwind.config.ts`.
 *
 * Chạy: node scripts/do-mau-band.mjs
 * Cần có ffmpeg trong PATH — chỉ dùng để giải nén JPEG ra điểm ảnh thô, nên
 * không đáng thêm một thư viện ảnh vào dependencies của web.
 *
 * VÌ SAO PHẢI CÓ SCRIPT NÀY: ảnh dải bị `object-cover` cắt khác nhau ở mỗi
 * bề ngang màn hình, nên chỗ chữ rơi vào không cố định. Lấy mã màu bằng mắt
 * ở một cỡ màn là bỏ sót đúng cái cỡ màn mà chữ rơi trúng chỗ tối nhất.
 * Script duyệt từ 320px tới 2560px và lấy ĐIỂM TỆ NHẤT, không lấy trung
 * bình: trung bình luôn đẹp hơn thực tế.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..');
const ANH = join(GOC, 'public', 'band.jpg');

// Đúng bằng width/height khai trong <img> ở Home.tsx.
const W = 1584;
const H = 672;

// Chữ trên dải: biến `on-band`. Truyền mã khác vào để thử trước khi sửa
// config, ví dụ: node scripts/do-mau-band.mjs '#101F2C'
const MA = (process.argv[2] ?? '#16293A').replace('#', '');
const CHU = [0, 2, 4].map((i) => parseInt(MA.slice(i, i + 2), 16));

let raw;
try {
  raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', ANH, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { maxBuffer: W * H * 3 + 1024 },
  );
} catch {
  console.error('Khong chay duoc ffmpeg. Cai ffmpeg roi chay lai.');
  process.exit(1);
}
if (raw.length !== W * H * 3) {
  console.error(`Anh khong phai ${W}x${H}. Sua lai hai hang so o dau tep, va sua ca width/height trong Home.tsx.`);
  process.exit(1);
}

const diem = (x, y) => {
  const i = (y * W + x) * 3;
  return [raw[i], raw[i + 1], raw[i + 2]];
};

const kenh = (c) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const sang = ([r, g, b]) => 0.2126 * kenh(r) + 0.7152 * kenh(g) + 0.0722 * kenh(b);
const tuongPhan = (a, b) => {
  const [x, y] = [sang(a), sang(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
const hex = ([r, g, b]) =>
  '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0').toUpperCase()).join('');

/*
 * Ô chữ, tính theo đúng các lớp Tailwind đang đặt trong Home.tsx. Đổi mấy
 * lớp đó thì phải sửa ở đây — nếu không, số đo ra là số của bố cục cũ.
 *
 * Bề rộng lấy dư 460px, dài hơn tiêu đề thật, để còn đúng cả khi dịch sang
 * tiếng Anh hay khi đổi tên trang.
 */
const oChu = (vw) => {
  const nho = vw < 640; // ngưỡng `sm:` của Tailwind
  const dem = nho ? 16 : 24; // px-4 / sm:px-6
  const khung = Math.min(1152, vw); // max-w-6xl, mx-auto
  const x0 = (vw - khung) / 2 + dem;
  const tren = nho ? 40 : 56; // pt-10 / sm:pt-14
  const caoChu = nho ? 36 + 6 + 20 : 40 + 6 + 20; // h1 + mt-1.5 + p
  const caoDai = tren + caoChu + (nho ? 128 : 160); // + pb-32 / sm:pb-40
  return { x0, x1: Math.min(vw, x0 + 460), y0: tren, y1: tren + caoChu, caoDai };
};

let teNhat = null;
let teNhatTP = Infinity;
let teNhatVw = 0;
let daoNen = null; // điểm TỐI hơn chữ: chữ đậm sẽ chìm
let truot = 0;
let soDiem = 0;
const dem = new Map();

for (let vw = 320; vw <= 2560; vw += 4) {
  const { x0, x1, y0, y1, caoDai } = oChu(vw);
  // object-cover: phóng cho phủ kín, giữ tỉ lệ.
  const tyLe = Math.max(vw / W, caoDai / H);
  // object-left: trục ngang neo mép trái, trục dọc vẫn căn giữa (0% 50%).
  const leTren = (caoDai - H * tyLe) / 2;

  for (let x = Math.round(x0); x < x1; x += 2) {
    for (let y = y0; y < y1; y += 2) {
      const sx = Math.round(x / tyLe);
      const sy = Math.round((y - leTren) / tyLe);
      if (sx < 0 || sx >= W || sy < 0 || sy >= H) continue;
      const mau = diem(sx, sy);
      dem.set(hex(mau), (dem.get(hex(mau)) ?? 0) + 1);
      /*
       * Đo theo DÒNG PHỤ chứ không theo tiêu đề, vì dòng phụ mới là chỗ
       * chặt nhất: nó là `text-sm` nên phải đạt 4,5:1 (tiêu đề là chữ lớn,
       * chỉ cần 3:1), và nó còn đặt `/90` nên màu chữ thật là màu đã pha
       * 90% với nền. Quên khoản pha này là đo ra số đẹp hơn thực tế.
       */
      const chuThat = CHU.map((c, i) => Math.round(c * 0.9 + mau[i] * 0.1));
      const tp = tuongPhan(chuThat, mau);
      soDiem += 1;
      if (tp < 4.5) truot += 1;
      if (sang(mau) < sang(chuThat)) daoNen = mau;
      else if (tp < teNhatTP) {
        teNhatTP = tp;
        teNhat = mau;
        teNhatVw = vw;
      }
    }
  }
}

const tong = [...dem.values()].reduce((a, b) => a + b, 0);
const hay = [...dem.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);

console.log(`Chu tren dai: ${hex(CHU)}\n`);
console.log('Mau hay gap nhat trong o chu — lay cai dau lam `band`:');
for (const [k, n] of hay) {
  const mau = [1, 3, 5].map((i) => parseInt(k.slice(i, i + 2), 16));
  console.log(`  ${k}  ${((n / tong) * 100).toFixed(1).padStart(5)}%  ${tuongPhan(CHU, mau).toFixed(2)}:1`);
}
console.log(`\nDiem te nhat trong o chu: ${hex(teNhat)}  ${teNhatTP.toFixed(2)}:1  (o man ${teNhatVw}px)`);
console.log(`Ty le diem duoi 4,5:1 — ${((truot / soDiem) * 100).toFixed(3)}%`);
console.log(teNhatTP >= 4.5 ? '  dat AA (>= 4,5:1)' : '  TRUOT AA — doi anh hoac doi `on-band`');
console.log(
  daoNen
    ? `\nCO diem TOI hon chu (${hex(daoNen)}): chu dam se chim o day, phai doi sang chu sang.`
    : '\nKhong diem nao trong o chu toi hon chu: chu dam luon an toan.',
);
