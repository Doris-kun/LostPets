import { langStore } from './i18n';

// Tra tên khu vực từ toạ độ, để ô "khu vực" tự điền khi người dùng bấm nút vị
// trí hoặc ghim lên bản đồ.
//
// Dùng Nominatim của OpenStreetMap: miễn phí, không cần khoá, và web này đã
// dùng ảnh nền bản đồ của họ rồi nên không thêm bên thứ ba nào mới.

const URL = 'https://nominatim.openstreetmap.org/reverse';

// CÙNG lưới làm nhiễu với tầng schema ở back-end (petModel.fuzz).
//
// Toạ độ gửi đi phải được làm tròn TRƯỚC khi rời khỏi trình duyệt. Nút "dùng
// vị trí của tôi" trả về toạ độ chính xác tới từng mét; gửi nguyên như vậy ra
// dịch vụ ngoài là tự phá nguyên tắc mà cả dự án đang giữ — database còn
// không lưu bản chính xác, thì không có lý do gì để một bên thứ ba thấy nó.
//
// Lưới 500m vẫn thừa sức cho ra đúng tên quận.
const FUZZ_GRID = 0.005;
const fuzz = (n: number): number =>
  Number((Math.round(n / FUZZ_GRID) * FUZZ_GRID).toFixed(6));

// Ghép tên khu vực từ các mảnh Nominatim trả về.
//
// Thứ tự ưu tiên đi từ đơn vị hành chính cấp quận/huyện xuống phường, vì ô
// "khu vực" là để người khác ước lượng chỗ nào — "Quận 3, TP.HCM" hữu ích hơn
// "Phường Võ Thị Sáu", mà cũng ít lộ hơn.
// Rút gọn tên tỉnh/thành cho khớp cách người ta viết, và cho khớp dữ liệu đã
// có trong database ("Quận 3, TP.HCM").
//
// Ô "khu vực" được lọc bằng so chuỗi, nên "Thành phố Hồ Chí Minh" và "TP.HCM"
// là hai thứ không tìm thấy nhau. Một bên tự điền dạng dài còn người dùng gõ
// dạng ngắn thì bộ lọc hỏng mà không ai hiểu vì sao.
function rutGonTinh(ten: string): string {
  if (/hồ chí minh/i.test(ten)) return 'TP.HCM';
  return ten.replace(/^(Thành phố|Tỉnh)\s+/i, '');
}

/*
 * Các mảnh địa chỉ Nominatim trả về.
 *
 * MỌI trường đều tuỳ chọn, và đó không phải cho chắc: Nominatim trả về
 * những trường khác nhau tuỳ nơi — địa chỉ ở Việt Nam sau 1/7/2025 không
 * còn trường quận nào cả. Khai bắt buộc thì TypeScript cho qua
 * address.district.toUpperCase(), rồi nó chết lúc chạy ở đúng những địa
 * chỉ mà trường đó vắng mặt.
 */
interface NominatimAddress {
  city_district?: string;
  district?: string;
  suburb?: string;
  quarter?: string;
  town?: string;
  village?: string;
  city?: string;
  state?: string;
}

function ghepTen(address: NominatimAddress = {}): string {
  // Từ 1/7/2025 Việt Nam bỏ cấp quận huyện, chạy chính quyền hai cấp: tỉnh và
  // phường/xã. Nominatim đã cập nhật theo, nên với địa chỉ ở Việt Nam nó chỉ
  // trả về phường (suburb) và thành phố — không còn trường quận nào cả.
  // Giữ city_district và district làm đường lui cho dữ liệu cũ hoặc nước khác.
  const cap2 = address.city_district || address.district || address.suburb
    || address.quarter || address.town || address.village;
  const tinh = address.city || address.state;
  return [cap2, tinh && rutGonTinh(tinh)].filter(Boolean).join(', ');
}

/**
 * Trả về tên khu vực, hoặc chuỗi rỗng nếu không tra được.
 *
 * KHÔNG ném lỗi. Chỗ gọi là lúc người dùng đang điền tin đăng — dịch vụ bản
 * đồ hỏng thì họ tự gõ khu vực như trước, chứ không được chặn họ đăng tin.
 */
export async function areaFromCoords(lat: number, lng: number): Promise<string> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '';
  const params = new URLSearchParams({
    format: 'jsonv2',
    lat: String(fuzz(lat)),
    lon: String(fuzz(lng)),
    // zoom 14 ra mức quận/huyện. Để mặc định thì ra cả số nhà.
    zoom: '14',
    'accept-language': langStore.lang === 'en' ? 'en' : 'vi',
  });

  try {
    // fetch chứ không dùng axios chung của web: thực thể axios đó tự gắn
    // Authorization vào mọi request, mà token đăng nhập thì tuyệt đối không
    // được gửi sang máy chủ của người khác.
    const res = await fetch(`${URL}?${params}`, {
      headers: { Accept: 'application/json' },
      credentials: 'omit',
    });
    if (!res.ok) return '';
    /*
     * unknown chứ không any: res.json() trả về any, và any thì lan ra mọi
     * chỗ nó đi qua — nhận any rồi đọc data.address.city.name cũng không ai
     * chặn. Hạ xuống unknown rồi mới bóc ra đúng một trường cần.
     */
    const data: unknown = await res.json();
    const address =
      data && typeof data === 'object'
        ? (data as { address?: NominatimAddress }).address
        : undefined;
    return ghepTen(address);
  } catch {
    return '';
  }
}

export default { areaFromCoords };
