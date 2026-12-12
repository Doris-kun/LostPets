// Nạp một script bên ngoài, mỗi địa chỉ chỉ nạp đúng một lần.
//
// SDK của Google và Facebook không đưa vào bundle được, phải lấy từ máy chủ của
// họ. Nạp sẵn trong index.html thì mọi người vào trang chủ đều phải tải hai
// SDK đó dù chẳng mấy ai bấm đăng nhập — nên chỉ nạp khi thật sự cần tới.
/*
 * Promise<void> chứ không Promise<unknown>: chỗ gọi chỉ cần biết SDK đã
 * tải xong, không có giá trị nào trả về. Khai unknown thì mỗi chỗ gọi lại
 * phải tự ép kiểu một lần cho một thứ vốn không có gì.
 */
const pending = new Map<string, Promise<void>>();

export default function loadScript(src: string): Promise<void> {
  /*
   * Dấu `!` sau get(): has() vừa trả true nên chắc chắn có, nhưng kiểu của
   * Map.get là `Promise<void> | undefined` — TypeScript không nối được hai
   * câu lệnh này với nhau. Đây là một trong vài chỗ `!` đúng là thứ nên
   * dùng, vì điều kiện đã kiểm ngay dòng trên.
   */
  if (pending.has(src)) return pending.get(src)!;

  const promise = new Promise<void>((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = src;
    tag.async = true;
    tag.onload = () => resolve();
    tag.onerror = () => {
      // Xoá khỏi bộ nhớ đệm để lần bấm sau còn thử lại được. Giữ lại một lời
      // hứa đã hỏng thì mất mạng một lần là hỏng vĩnh viễn tới khi tải lại trang.
      pending.delete(src);
      reject(new Error(`Không tải được ${src}`));
    };
    document.head.appendChild(tag);
  });

  pending.set(src, promise);
  return promise;
}
