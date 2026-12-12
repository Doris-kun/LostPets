import { useEffect, useRef, useState } from 'react';
import { Alert, Text, TextInput, TouchableOpacity, View } from 'react-native';
import type { ComponentProps } from 'react';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import api, { errorStatus } from '../api';
import type { RootStackParamList } from '../types';
import { useAuth } from '../context/auth';
import { useLanguage } from '../context/language';
import { useTheme } from '../context/theme';

/*
 * Phần dùng chung của hai màn Đăng nhập và Đăng ký.
 *
 * Trước đây hai việc này nằm chung MỘT màn, đổi qua lại bằng hai tab ở đầu.
 * Người dùng thấy rối nên tách đôi cho giống web — mỗi việc một màn, mỗi màn
 * một tiêu đề, chuyển qua lại bằng dòng chữ ở cuối.
 *
 * Tách đôi thì có bốn thứ cả hai màn đều cần. Để nguyên trong từng màn là
 * chép hai lần, mà chép hai lần thì sửa một bên quên bên kia:
 *
 *   Field          ô nhập kèm nhãn
 *   VerifyNotice   khối "cần xác minh email": ô gõ mã + nút gửi lại thư
 *   loiTheoMa      tra câu lỗi theo mã HTTP
 *   useVeTrangChu  đăng nhập xong thì về trang chủ
 */

// Khớp với MIN_PASSWORD_LENGTH bên back-end
export const MIN_PASSWORD = 6;

type KhoaCau = Parameters<ReturnType<typeof useLanguage>['t']>[0];

/*
 * ĐĂNG NHẬP XONG THÌ VỀ TRANG CHỦ — mọi lối vào, không riêng một lối.
 *
 * Canh vào chính trạng thái phiên chứ không gọi chuyển màn trong hàm bấm nút.
 * Nhờ vậy lối nào cũng ăn: email, Google, Facebook, hay bất cứ cách nào thêm
 * về sau. Trước đây câu chuyển màn nằm trong hàm bấm nút đăng nhập bằng email,
 * nên đăng nhập bằng Google thì phiên đã lưu xong mà màn hình vẫn đứng im —
 * người dùng tưởng hỏng rồi bấm lại.
 *
 * Về Trang chủ chứ KHÔNG quay lại màn trước. Màn trước thường là Cài đặt —
 * nơi người ta tình cờ đi qua để bấm nút Đăng nhập, không phải nơi họ muốn
 * tới. Đăng nhập xong việc đầu tiên ai cũng làm là xem tin.
 *
 * navigate (không phải push) nên Trang chủ vốn nằm sẵn dưới đáy chồng màn hình
 * sẽ được dùng lại, và màn này bị gỡ khỏi chồng — bấm Back không quay ngược
 * vào trang đăng nhập nữa.
 *
 * Nhớ lại trạng thái lúc mới mở màn, chỉ chuyển khi nó CHUYỂN từ chưa đăng
 * nhập sang đã đăng nhập. Nếu không, lỡ ai mở màn này trong lúc đang đăng nhập
 * sẵn thì nó nhảy đi ngay, nhìn như app giật.
 */
/*
 * Nhận kiểu điều hướng CÓ KÈM tên route, chứ không phải kiểu chung.
 *
 * Viết `NativeStackNavigationProp<RootStackParamList>` thì tên route mặc định
 * thành cả liên hợp khoá, và `setParams` của nó nhận `Partial<unknown>` —
 * không khớp với `setParams` của một màn cụ thể (nhận đúng `undefined`). Cho
 * tên route thành tham số kiểu thì mỗi chỗ gọi tự điền tên của mình.
 */
export function useVeTrangChu<K extends keyof RootStackParamList>(
  navigation: NativeStackNavigationProp<RootStackParamList, K>,
) {
  const { isLoggedIn } = useAuth();
  const daDangNhapTuDau = useRef(isLoggedIn);

  useEffect(() => {
    if (isLoggedIn && !daDangNhapTuDau.current) {
      navigation.navigate('Tabs', { screen: 'Home' });
    }
  }, [isLoggedIn, navigation]);
}

/*
 * Tra câu lỗi theo mã HTTP.
 *
 * `laDangKy` đổi nghĩa của 400: lúc đăng ký thì 400 hầu như luôn là mật khẩu
 * quá ngắn, lúc đăng nhập thì là thiếu ô.
 *
 * 403 KHÔNG nằm ở đây — nó là "mật khẩu đúng nhưng chưa xác minh email", chỗ
 * gọi phải bắt riêng để hiện VerifyNotice thay vì một câu lỗi đỏ.
 *
 * status có thể là undefined khi không gọi tới được máy chủ, nên chỗ gọi tra
 * bằng `?? 0` — không mã HTTP nào là 0 cả, luôn rơi về câu lỗi mạng.
 */
export function loiTheoMa(status: number | undefined, laDangKy: boolean): KhoaCau {
  const bang: Record<number, KhoaCau> = {
    400: laDangKy ? 'auth.err.short' : 'auth.err.missing',
    401: 'auth.err.wrong',
    409: 'auth.err.taken',
    429: 'auth.err.tooMany',
    503: 'auth.err.off',
  };
  return bang[status ?? 0] ?? 'auth.err.network';
}

/*
 * Ô nhập kèm nhãn.
 *
 * ComponentProps<typeof TextInput> lấy thẳng kiểu từ chính TextInput, nên
 * không phải chép tay danh sách prop và cũng không bao giờ lạc hậu.
 */
export function Field({
  label,
  hint,
  ...props
}: ComponentProps<typeof TextInput> & { label: string; hint?: string }) {
  const { colors } = useTheme();

  return (
    <View className="mb-lg">
      <Text className="mb-1.5 text-[13px] font-semibold text-text">{label}</Text>
      {/*
        accessibilityLabel lấy luôn chữ đang hiện phía trên.

        Chữ đó KHÔNG tự gắn vào ô nhập — React Native không có <label for> như
        web. Trình đọc màn hình đọc được placeholder, nhưng placeholder biến
        mất ngay khi gõ ký tự đầu tiên, nên người dùng mất luôn manh mối mình
        đang ở ô nào. Đặt trước {...props} để chỗ gọi vẫn ghi đè được.
      */}
      <TextInput
        className="rounded-md border-[1.5px] border-border-strong px-md py-3 text-[15px] text-text"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={label}
        {...props}
      />
      {!!hint && <Text className="mt-1.5 text-[12px] text-text-muted">{hint}</Text>}
    </View>
  );
}

/*
 * Khối "cần xác minh email" — THAY CHỖ của câu lỗi đỏ, không phải thêm vào
 * bên cạnh.
 *
 * Đây không phải lỗi của người dùng: họ gõ đúng hết, chỉ là còn một bước chưa
 * làm. Tô đỏ như lỗi thì họ đi dò lại mật khẩu. Dùng bộ màu secret (vàng cam)
 * vì nó mang nghĩa "đọc kỹ chỗ này", đúng vai.
 */
export function VerifyNotice({ email }: { email: string }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { login } = useAuth();
  const [resending, setResending] = useState(false);
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  /*
   * Gõ mã rồi bấm Xác minh.
   *
   * Xác minh xong là ĐĂNG NHẬP LUÔN, không bắt quay lại gõ mật khẩu: máy
   * chủ trả kèm token mới ở chính phản hồi này (vai trò nằm trong token, mà
   * xác minh xong mới là lúc quyền quản trị được cấp). Bỏ token đó đi rồi
   * bắt người ta đăng nhập lại là thêm một bước không để làm gì.
   *
   * login() đổi trạng thái phiên, và useVeTrangChu ở màn gọi sẽ tự đưa họ
   * về trang chủ — không gọi chuyển màn ở đây.
   */
  const xacMinh = async () => {
    // Nút đã disabled khi chưa đủ 6 số, nên câu này không bao giờ chạy tới.
    // Giữ lại vì nó là thứ duy nhất còn đứng nếu ai gỡ `disabled` đi; và im
    // lặng chứ không hiện lỗi, vì "mới gõ 4 số" không phải một cái sai để báo.
    if (code.length !== 6) return;

    setChecking(true);
    setError('');
    try {
      const { data } = await api.verifyEmail({ email, code });
      /*
       * Hỏi lại cho chắc có cả token lẫn user.
       *
       * Hai trường này khai TUỲ CHỌN trong AuthResult, vì cùng một kiểu đó
       * dùng cho cả phản hồi đăng ký — nơi chỉ có verifyRequired và email.
       * Không hỏi thì login(undefined, undefined) chạy qua, và phiên dựng ra
       * là một phiên rỗng: isLoggedIn true mà mọi request đều 401.
       */
      if (!data.token || !data.user) {
        setError(t('verify.errCode'));
        return;
      }
      login(data.token, data.user);
    } catch (err) {
      // 400 là mã sai hoặc hết hạn; mọi mã khác là lỗi mạng hay máy chủ.
      setError(errorStatus(err) === 400 ? t('verify.errCode') : t('auth.err.network'));
    } finally {
      setChecking(false);
    }
  };

  const resend = async () => {
    setResending(true);
    // Mã cũ chết ngay khi thư mới được gửi, nên xoá luôn ô gõ và câu lỗi —
    // để lại là người dùng bấm Xác minh với một mã đã hết hiệu lực.
    setCode('');
    setError('');
    try {
      await api.resendVerification({ email });
    } catch {
      // Nuốt lỗi và vẫn báo "đã gửi": back-end cố ý trả cùng một câu dù email
      // có tài khoản hay không, để chỗ này không thành công cụ dò. Báo khác đi
      // lúc hỏng là tự phá mất điều đó.
    } finally {
      setResending(false);
      Alert.alert(t('verify.resentTitle'), t('verify.resentText'));
    }
  };

  return (
    <View className="mt-md rounded-md border-[1.5px] border-secret-border bg-secret-bg p-md">
      <Text className="text-[13px] font-extrabold text-secret-text">{t('verify.blockTitle')}</Text>
      <Text className="mt-sm text-[12px] leading-[18px] text-text-soft">
        {t('verify.blockText', { email })}
      </Text>

      {/*
        Ô gõ mã, nằm TRƯỚC nút gửi lại thư.

        Người đọc khối này vừa nhận thư xong và đang có mã trong tay —
        việc tiếp theo của họ là gõ nó vào. Nút gửi lại là đường lui cho
        người KHÔNG thấy thư, nên nó đứng sau.
      */}
      <View className="mt-md">
        <Text className="mb-1.5 text-[12px] font-semibold text-text">
          {t('verify.codeLabel')}
        </Text>
        <TextInput
          className="min-h-11 rounded-md border border-border-strong bg-surface px-3 text-[16px] tracking-[4px] text-text"
          value={code}
          onChangeText={(v) => {
            // Chỉ nhận chữ số: người ta hay chép mã kèm khoảng trắng từ ứng
            // dụng thư, và gạch hay dấu cách lẫn vào là mã trông đúng mà sai.
            setCode(v.replace(/\D/g, '').slice(0, 6));
            setError('');
          }}
          placeholder={t('verify.codePlaceholder')}
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          // Android tự điền mã từ tin nhắn/thư nếu khai đúng loại.
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={6}
          accessibilityLabel={t('verify.codeLabel')}
        />

        {!!error && (
          <Text className="mt-sm text-[12px] leading-[18px] text-danger">{error}</Text>
        )}

        <TouchableOpacity
          className={`mt-md min-h-11 items-center justify-center rounded-md bg-primary ${
            checking || code.length !== 6 ? 'opacity-50' : ''
          }`}
          onPress={xacMinh}
          disabled={checking || code.length !== 6}
          activeOpacity={0.85}
        >
          <Text className="text-[14px] font-bold text-on-primary">
            {t(checking ? 'verify.checking' : 'verify.submit')}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        className={`mt-md min-h-11 items-center justify-center rounded-md border border-action-border bg-action ${
          resending ? 'opacity-50' : ''
        }`}
        onPress={resend}
        disabled={resending}
        activeOpacity={0.85}
      >
        <Text className="text-[13px] font-bold text-on-action">
          {t(resending ? 'verify.sending' : 'verify.resend')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

/*
 * Dòng chữ cuối màn để sang màn kia — "Chưa có tài khoản? Đăng ký".
 *
 * Đây là thứ THAY CHỖ hai cái tab cũ. Tab đặt lựa chọn lên đầu màn, trước cả
 * khi người dùng kịp đọc màn này là gì; dòng chữ ở cuối thì chỉ mời sang màn
 * kia sau khi họ đã nhìn qua màn này và thấy không phải thứ mình cần.
 */
export function ChuyenMan({ hoi, nhan, onPress }: { hoi: string; nhan: string; onPress: () => void }) {
  return (
    <TouchableOpacity
      className="mt-md min-h-11 flex-row items-center justify-center"
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text className="text-[13px] text-text-muted">{hoi} </Text>
      <Text className="text-[13px] font-bold text-primary">{nhan}</Text>
    </TouchableOpacity>
  );
}
