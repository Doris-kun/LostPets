// Tin đã lưu của người đang đăng nhập: tập mã tin, dùng chung cho mọi nút
// "Lưu tin" trên web — thẻ ở trang danh sách, trang chi tiết, trang Tin đã lưu.
//
// Giữ ở một store chung chứ không để mỗi nút tự hỏi máy chủ: trang danh sách
// có hàng chục thẻ, mỗi thẻ một lượt gọi thì mở trang là bắn hàng chục request.
// Ở đây tải MỘT lần cho mỗi tài khoản, rồi mọi nút đọc chung.
//
// Cùng kiểu với auth.js: một bộ đếm phiên bản + useSyncExternalStore.
import { useEffect, useSyncExternalStore } from 'react';
import api from './api';
import auth, { useAuth } from './auth';

const state = {
  ids: new Set(),
  // Tải cho token nào. Đổi tài khoản thì token đổi và phải tải lại — không
  // thì người thứ hai thấy dấu "đã lưu" của người thứ nhất.
  taiChoToken: null,
  dangTai: null,
};

let phienBan = 0;
const nguoiNghe = new Set();
const bao = () => {
  phienBan += 1;
  nguoiNghe.forEach((goi) => goi());
};
const theoDoi = (goi) => {
  nguoiNghe.add(goi);
  return () => nguoiNghe.delete(goi);
};

function xoaHet() {
  if (state.ids.size === 0 && state.taiChoToken === null) return;
  state.ids = new Set();
  state.taiChoToken = null;
  state.dangTai = null;
  bao();
}

// Tải danh sách mã một lần cho token hiện tại. Gọi nhiều lần cùng lúc thì
// dùng chung một lượt tải.
export function taiMaDaLuu() {
  const token = auth.token;
  if (!token) {
    xoaHet();
    return Promise.resolve();
  }
  if (state.taiChoToken === token) return state.dangTai || Promise.resolve();

  state.taiChoToken = token;
  state.dangTai = api
    .savedPets()
    .then(({ data }) => {
      if (auth.token !== token) return; // đã đăng xuất / đổi tài khoản giữa chừng
      state.ids = new Set((data.pets || []).map((p) => String(p._id)));
      bao();
    })
    .catch(() => {
      // Hỏng thì cho lần sau thử lại, đừng ghim "đã tải" với một tập rỗng.
      if (state.taiChoToken === token) state.taiChoToken = null;
    })
    .finally(() => {
      state.dangTai = null;
    });
  return state.dangTai;
}

// Trang Tin đã lưu tự tải danh sách đầy đủ; gọi hàm này để mọi nút khác
// trên web khớp theo đúng danh sách đó.
export function datMaDaLuu(ids) {
  state.ids = new Set(ids.map(String));
  state.taiChoToken = auth.token;
  bao();
}

/**
 * Lưu hoặc bỏ lưu. Đổi giao diện NGAY rồi mới gọi máy chủ; máy chủ từ chối
 * thì trả lại như cũ và ném lỗi để nơi gọi báo cho người dùng.
 */
export async function doiTrangThaiLuu(petId) {
  const id = String(petId);
  const dangLuu = state.ids.has(id);

  const moi = new Set(state.ids);
  if (dangLuu) moi.delete(id);
  else moi.add(id);
  state.ids = moi;
  bao();

  try {
    if (dangLuu) await api.unsavePet(id);
    else await api.savePet(id);
    return !dangLuu;
  } catch (err) {
    const tra = new Set(state.ids);
    if (dangLuu) tra.add(id);
    else tra.delete(id);
    state.ids = tra;
    bao();
    throw err;
  }
}

// Đọc thẳng, không qua React — cho test và cho chỗ chỉ cần hỏi một lần.
export const coLuu = (petId) => state.ids.has(String(petId));

/**
 * Hook cho nút lưu: biết tin nào đã lưu, và tự tải danh sách khi đăng nhập.
 */
export function useSaved() {
  useSyncExternalStore(theoDoi, () => phienBan, () => phienBan);
  const { token } = useAuth();

  useEffect(() => {
    if (token) taiMaDaLuu();
    else xoaHet();
  }, [token]);

  return { daLuu: coLuu };
}
