// Mẩu thay thế cho mọi tệp CSS khi chạy test.
//
// map.ts nhập 'leaflet/dist/leaflet.css'. Jest không biết CSS là gì nên đem
// tệp đó phân tích như JavaScript và vỡ ngay dấu chấm đầu tiên. Webpack lúc
// build thì có loader lo việc này, còn Jest thì phải tự khai.
//
// Test ở đây không kiểm giao diện nên không cần nội dung CSS thật.
//
// export default chứ không module.exports: tệp này đã là .ts và
// package.json khai "type": "module", nên module.exports không tồn tại.
// Jest chỉ cần nó là một module hợp lệ — tệp CSS luôn được nhập cho tác
// dụng phụ, không chỗ nào đọc giá trị bên trong.
export default {};
