#!/usr/bin/env bash
#
# Kiểm tra web thật đang chạy đúng. GitHub Actions chạy mỗi sáng
# (.github/workflows/kiem-tra-hang-ngay.yml); chạy tay được: bash scripts/kiem-tra-web.sh
#
# CHỈ ĐỌC, không ghi gì vào database, không gửi thư, không gọi Gemini.
# Mỗi mục dưới đây là một lỗi đã xảy ra thật hoặc một thứ mà hỏng thì không ai
# nhận ra cho tới khi người dùng báo.
#
# Không dùng `set -e`: muốn chạy hết mọi mục rồi báo một lượt, không dừng ở
# mục hỏng đầu tiên.
set -u

WEB_URL="${WEB_URL:-https://lostpets-1.onrender.com}"
API_URL="${API_URL:-https://lostpets-kz3s.onrender.com}"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

loi=0
dat()   { echo "  ✓ $1"; }
hong()  { echo "  ✗ $1"; loi=$((loi + 1)); }

# curl dùng chung. Render gói miễn phí ngủ sau 15 phút, lần gọi đầu mất chừng
# 50 giây để dậy — --max-time 120 kèm --retry để qua được lúc đó.
goi() {
  curl --silent --show-error --max-time 120 \
    --retry 3 --retry-delay 15 --retry-all-errors "$@"
}

echo "== Đánh thức hai dịch vụ"
goi -o /dev/null "$API_URL/auth/providers" || true
goi -o /dev/null "$WEB_URL/" || true

echo "== Back-end ($API_URL)"

code=$(goi -o "$TMP/providers.json" -w '%{http_code}' "$API_URL/auth/providers")
if [ "$code" = "200" ] && grep -q '"google":true' "$TMP/providers.json"; then
  dat "/auth/providers trả 200, đăng nhập Google đã cấu hình"
else
  hong "/auth/providers: HTTP $code, nội dung: $(head -c 200 "$TMP/providers.json")"
fi

code=$(goi -o "$TMP/pets.json" -w '%{http_code}' "$API_URL/pets?limit=1")
if [ "$code" = "200" ] && grep -q '"pets":\[' "$TMP/pets.json"; then
  dat "/pets trả 200, đọc được database"
else
  hong "/pets: HTTP $code — database hoặc back-end có vấn đề"
fi

# Gửi email RỖNG: back-end kiểm tra cấu hình thư TRƯỚC khi kiểm tra email,
# nên 400 "Thiếu email" nghĩa là đã cấu hình thư, 503 là chưa. Không thư nào
# được gửi đi. Thiếu cấu hình thư thì quên mật khẩu và xác minh email đều chết.
code=$(goi -o "$TMP/forgot.json" -w '%{http_code}' -X POST \
  -H 'Content-Type: application/json' -d '{}' "$API_URL/auth/forgot-password")
case "$code" in
  400) dat "Gửi thư đã cấu hình (quên mật khẩu, xác minh email)" ;;
  503) hong "Back-end CHƯA cấu hình gửi thư (thiếu BREVO_API_KEY hoặc SMTP_*)" ;;
  429) dat "Quên mật khẩu đang bị giới hạn tần suất (429) — bỏ qua mục này hôm nay" ;;
  *)   hong "/auth/forgot-password: HTTP $code bất thường" ;;
esac

echo "== Web ($WEB_URL)"

code=$(goi -o "$TMP/index.html" -w '%{http_code}' "$WEB_URL/")
if [ "$code" = "200" ]; then
  dat "Trang chủ trả 200"
else
  hong "Trang chủ: HTTP $code"
fi

# Lỗi 03/12/2026: Dockerfile đè VITE_API_URL thành localhost, bản deploy gọi
# API vào máy người xem. Build vẫn xanh, trang vẫn mở — chỉ đọc bundle mới thấy.
js=$(grep -o 'assets/index-[A-Za-z0-9_-]*\.js' "$TMP/index.html" | head -1)
if [ -z "$js" ]; then
  hong "Không tìm thấy tệp JS chính trong index.html"
else
  goi -o "$TMP/main.js" "$WEB_URL/$js"
  if grep -q 'localhost:3000' "$TMP/main.js"; then
    hong "Bundle $js gọi API vào localhost:3000 — VITE_API_URL sai lúc build"
  elif grep -q "${API_URL#https://}" "$TMP/main.js"; then
    dat "Bundle $js trỏ đúng back-end"
  else
    hong "Bundle $js không chứa địa chỉ back-end ${API_URL}"
  fi
fi

# Mở thẳng một đường dẫn con (dán link, F5) phải ra trang chứ không ra 404 của
# nginx — cần nginx.conf trả index.html cho mọi đường dẫn.
code=$(goi -o /dev/null -w '%{http_code}' "$WEB_URL/pets")
if [ "$code" = "200" ]; then
  dat "Mở thẳng /pets trả 200"
else
  hong "Mở thẳng /pets: HTTP $code — nginx chưa trả index.html cho đường dẫn con"
fi

# Android App Links: phải 200, đúng kiểu JSON và KHÔNG chuyển hướng, sai một
# trong ba là Android lặng lẽ thôi mở link bằng app.
read -r code ctype redirects < <(curl --silent --max-time 60 -o "$TMP/assetlinks.json" \
  -w '%{http_code} %{content_type} %{num_redirects}' \
  "$WEB_URL/.well-known/assetlinks.json")
if [ "$code" = "200" ] && [ "$redirects" = "0" ] && [[ "$ctype" == application/json* ]] \
   && grep -q 'sha256_cert_fingerprints' "$TMP/assetlinks.json"; then
  dat "assetlinks.json đúng (200, application/json, không chuyển hướng)"
else
  hong "assetlinks.json: HTTP $code, kiểu '$ctype', chuyển hướng $redirects lần"
fi

echo
if [ "$loi" -eq 0 ]; then
  echo "Tất cả ổn."
else
  echo "$loi mục hỏng."
  exit 1
fi
