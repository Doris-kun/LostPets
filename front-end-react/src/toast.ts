// Hàng đợi thông báo ngắn hiện ở góc màn hình.
//
// Bản Vue dùng Vue.observable. Ở đây tự giữ store nhỏ, cùng khuôn với auth.ts
// — xem ghi chú đầu file đó về việc vì sao ảnh chụp là một con số.
import { useSyncExternalStore } from 'react';
import type { ToastType } from './types';

/*
 * type khai kiểu ToastType chứ không để TypeScript tự đoán ra 'success'.
 *
 * Tự đoán thì kiểu của trường này là đúng chuỗi 'success', và gán 'error'
 * vào nó bị từ chối — đúng ngược với việc hàm showToast làm.
 */
export const toastStore: { show: boolean; message: string; type: ToastType } = {
  show: false,
  message: '',
  type: 'success',
};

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

/*
 * ReturnType<typeof setTimeout> chứ không number.
 *
 * Trong trình duyệt setTimeout trả về number, nhưng tsconfig khai cả kiểu
 * của node (cho mấy bài test đọc mã nguồn) và bản node trả về Timeout.
 * Viết number là tsc đỏ, mà bản dựng vẫn xanh.
 */
let timer: ReturnType<typeof setTimeout> | null = null;

export function showToast(
  message: string,
  type: ToastType = 'success',
  duration = 3000,
): void {
  if (timer) clearTimeout(timer);
  toastStore.message = message;
  toastStore.type = type;
  toastStore.show = true;
  bao();
  timer = setTimeout(() => {
    toastStore.show = false;
    bao();
  }, duration);
}

/** Đọc thông báo đang hiện trong một component, vẽ lại khi nó đổi. */
export function useToast(): { show: boolean; message: string; type: ToastType } {
  useSyncExternalStore(theoDoi, () => phienBan, () => phienBan);

  return { show: toastStore.show, message: toastStore.message, type: toastStore.type };
}
