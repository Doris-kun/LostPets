// Cấu hình Jest cho bản React.
//
// Chép từ bản Vue và giữ nguyên chủ ý của nó: KHÔNG dựng bộ công cụ render
// component. Phần đáng canh nhất không nằm trong giao diện mà nằm trong mấy
// module thuần, không JSX — làm nhiễu toạ độ trước khi gửi ra ngoài, thu ảnh,
// tính khoảng cách, giữ phiên đăng nhập. Thêm cả @testing-library chỉ để chụp
// vài cái nút là đổi lấy một đống phụ thuộc mà không canh thêm được gì quan
// trọng.
//
// Nhờ vậy 47 test của bản Vue chạy được nguyên vẹn trên bản React: chúng gọi
// đúng những tên hàm mà bản React giữ lại.
//
// export default chứ không module.exports: package.json khai "type": "module".
export default {
  // jsdom vì mã có đụng tới localStorage, fetch và window.
  testEnvironment: 'jsdom',
  // Chỉ còn ts/tsx: không tệp .js nào dưới src hay tests nữa.
  testMatch: ['<rootDir>/tests/**/*.test.?(ts|tsx)'],
  // CSS không phải JavaScript. map.ts nhập leaflet.css, mà Jest thì đem
  // mọi thứ đi phân tích như JS nếu không khai gì.
  /*
   * Nhập mà không ghi đuôi ("./api") thì Jest thử lần lượt theo danh sách
   * này. ts/tsx đứng TRƯỚC js/jsx: giờ dưới src/ không còn tệp .js nào, mà
   * vẫn giữ js/jsx trong danh sách vì mấy thư viện trong node_modules đều
   * là .js — bỏ chúng đi là Jest không nhập nổi react hay axios nữa.
   */
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  moduleNameMapper: {
    '\\.(css|less|scss|sass)$': '<rootDir>/tests/stub-css.ts',
    /*
     * Lối tắt `@/` trỏ vào src.
     *
     * Khai ở đây cho ĐỦ BA CHỖ, cùng với vite.config.ts (bản dựng) và
     * tsconfig.json (tsc và trình soạn thảo). Thiếu riêng chỗ này thì
     * `npm run build` xanh còn `npx jest` đỏ, nhìn như hỏng bộ test chứ
     * không phải thiếu khai đường dẫn. Chưa tệp nào dùng lối tắt này nên
     * chưa ai dính.
     */
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transform: {
    '^.+\\.(js|jsx|ts|tsx)$': 'babel-jest',
  },
  // Cùng lý do với back-end: mỗi worker là một tiến trình, mà máy phát triển
  // chỉ có 7,7 GB RAM.
  maxWorkers: 3,
};
