# Cùng phiên bản Node với CI (.github/workflows/ci.yml). Vite 7 đòi Node 20.19
# trở lên; node:18 trước đây build vẫn qua nhưng là chạy ngoài phạm vi hỗ trợ.
FROM node:24-alpine AS build

WORKDIR /app

# npm ci chứ không npm install: cài đúng theo package-lock.json, giống CI.
COPY package*.json ./
RUN npm ci

COPY . .

# KHÔNG khai ARG/ENV VITE_API_URL ở đây.
#
# Địa chỉ API nằm trong .env.production, Vite tự đọc lúc build. Trước đây chỗ
# này có `ARG VITE_API_URL=http://localhost:3000` kèm `ENV VITE_API_URL=...`.
# Biến môi trường thật luôn thắng tệp .env, nên khi Render không truyền biến
# đó vào (trên Render chỉ còn tên cũ VUE_APP_API_URL), bản deploy nhận
# localhost:3000 và mọi lượt gọi API từ web thật đều đi vào máy người xem.
#
# Muốn build trỏ sang back-end khác thì sửa .env.production, hoặc build ngoài
# Docker với `VITE_API_URL=... npm run build`.
RUN npm run build

FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
