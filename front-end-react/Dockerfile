FROM node:18-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Vite đọc biến môi trường có tiền tố VITE_ lúc BUILD, không phải lúc chạy.
# Đổi URL API thì phải build lại image, không sửa được bằng env lúc docker run.
#
# GIÁ TRỊ MẶC ĐỊNH PHẢI LÀ ĐỊA CHỈ THẬT, không phải localhost. Lý do, đo được
# trên chính bản đang chạy:
#
#   Dòng ENV dưới đây tạo ra một biến môi trường THẬT, mà Vite cho biến môi
#   trường thật quyền cao hơn mọi tệp .env. Nên nó đè luôn lên
#   .env.production — nơi đã khai đúng địa chỉ. Để mặc định là localhost thì
#   ai build image mà không truyền --build-arg sẽ ra một bản web gọi
#   http://localhost:3000, tức gọi vào máy của chính người đang xem trang.
#
#   Đó không phải giả thuyết: bản deploy ở lostpets-1.onrender.com từng nướng
#   đúng chuỗi baseURL:"http://localhost:3000" vào bundle vì chuyện này.
#
# Đã thử hai lần dựng để chắc: không đặt biến thì ra địa chỉ thật (lấy từ
# .env.production); đặt biến thành localhost thì ra localhost.
#
# Địa chỉ này TRÙNG với VITE_API_URL trong .env.production — đổi một bên thì
# phải đổi bên kia. Cố ý chép hai lần chứ không để Dockerfile tự đọc tệp .env:
# như vậy mỗi dòng đứng một mình vẫn đúng, không phụ thuộc vào thứ tự ưu tiên
# nào cả. Địa chỉ vốn công khai, đã nằm sẵn trong bundle cho mọi người đọc.
ARG VITE_API_URL=https://lostpets-kz3s.onrender.com
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
