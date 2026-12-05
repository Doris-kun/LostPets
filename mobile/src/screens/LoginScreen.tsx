import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import api, { errorEmail, errorStatus, needsVerification } from '../api';
import SocialLogin from '../components/SocialLogin';
import {
  ChuyenMan,
  Field,
  VerifyNotice,
  loiTheoMa,
  useVeTrangChu,
} from '../components/AuthShared';
import type { RootStackParamList } from '../types';
import { useAuth } from '../context/auth';
import { useLanguage } from '../context/language';
import { useTheme } from '../context/theme';
import { spacing } from '../theme';

/*
 * Màn ĐĂNG NHẬP.
 *
 * Trước đây đăng nhập và đăng ký chung một màn, đổi bằng hai tab ở đầu. Lý do
 * hồi đó: điện thoại không có thanh địa chỉ nên không gõ thẳng /login được,
 * tách đôi thì phải chuyển màn qua lại chỉ để đổi một lựa chọn.
 *
 * Người dùng thấy cách đó rối, nên nay tách đôi cho giống web. Đổi lại thì mỗi
 * màn gọn hẳn: một tiêu đề nói rõ đang làm gì, và chỉ những ô thuộc về việc
 * đó. Chỗ chuyển sang màn kia dời xuống cuối, nơi nó là lời mời chứ không phải
 * một lựa chọn chắn ngay trước mặt.
 *
 * Mã xác nhận (claim code) VẪN DÙNG ĐƯỢC song song. Back-end cho sửa/xoá nếu
 * là chủ tài khoản HOẶC cầm đúng mã, nên người ngại đăng ký vẫn đăng bài bình
 * thường như trước — đó là ý của dòng chữ cuối màn.
 */

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { login } = useAuth();

  useVeTrangChu(navigation);

  const [form, setForm] = useState({ email: '', password: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  /*
   * Địa chỉ đang chờ xác minh. Chuỗi rỗng = không có gì chờ.
   *
   * Giữ địa chỉ chứ không giữ một cờ true/false, vì nút "Gửi lại thư" cần đúng
   * địa chỉ đó — và nó đến từ MÁY CHỦ, nơi đã chuẩn hoá chữ thường và cắt
   * khoảng trắng, chứ không phải từ ô nhập.
   */
  const [needVerify, setNeedVerify] = useState('');

  const update = (key: 'email' | 'password', value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const handleSubmit = async () => {
    const email = form.email.trim();
    const { password } = form;

    /*
     * Kiểm tra trước ở máy để báo nhanh, đỡ phải đợi một vòng gọi máy chủ.
     * Back-end vẫn kiểm lại lần nữa — không bao giờ tin dữ liệu từ máy khách.
     *
     * Thiếu ĐÚNG MỘT ô thì gọi thẳng tên ô đó ra, người dùng biết ngay phải
     * sửa chỗ nào. Thiếu cả hai thì quay về câu chung.
     */
    const missing: Parameters<typeof t>[0][] = [];
    if (!email) missing.push('auth.err.noEmail');
    if (!password) missing.push('auth.err.noPassword');

    if (missing.length > 0) {
      setError(t(missing.length === 1 ? missing[0] : 'auth.err.missing'));
      return;
    }

    setSending(true);
    setError('');
    setNeedVerify('');

    try {
      const { data } = await api.login({ email, password });

      if (needsVerification(data)) {
        setNeedVerify(data.email || email);
        return;
      }

      // Có đủ phiên — useVeTrangChu thấy phiên đổi sẽ lo phần chuyển màn.
      // needsVerification đã loại hết trường hợp thiếu, nên hai dấu ! ở đây là
      // nói với TypeScript điều nó không tự suy ra qua lời gọi hàm.
      login(data.token!, data.user!);
    } catch (err) {
      const status = errorStatus(err);

      /*
       * 403 = mật khẩu ĐÚNG nhưng chưa xác minh email.
       *
       * Phải tách hẳn khỏi 401. Trước đây bảng tra không có 403 nên nó rơi
       * xuống câu mặc định "Không gọi được máy chủ, kiểm tra kết nối" — người
       * dùng gõ đúng mật khẩu mà app bảo họ đi kiểm wifi. Họ sẽ tắt bật mạng
       * chứ không đời nào đoán ra là phải đi mở hộp thư.
       *
       * Thân lỗi có sẵn email nên nút gửi lại không phải đoán.
       */
      if (status === 403) {
        setNeedVerify(errorEmail(err) || email);
        return;
      }

      setError(t(loiTheoMa(status, false)));
    } finally {
      /*
       * finally chứ không phải đặt trong từng nhánh: bất kỳ đường nào thoát
       * khỏi try mà không ném lỗi — như nhánh needsVerification ở trên — cũng
       * phải tắt nút quay, nếu không nó quay vĩnh viễn.
       */
      setSending(false);
    }
  };

  return (
    /*
     * KeyboardAvoidingView: bàn phím hiện lên thì đẩy nội dung lên theo.
     * Thiếu nó thì ô Mật khẩu nằm khuất dưới bàn phím, gõ không thấy chữ.
     */
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        // contentContainerStyle chưa nhận className
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl * 2 }}
        keyboardShouldPersistTaps="handled"
      >
        {/*
          Tiêu đề nằm TRONG màn chứ không chỉ dựa vào thanh tiêu đề của
          navigator. Thanh đó chữ nhỏ và nằm sát mép trên; câu phụ đề thì
          không có chỗ nào để đặt ngoài đây.
        */}
        <View className="mb-lg">
          <Text className="text-[22px] font-extrabold text-text">{t('auth.login')}</Text>
          <Text className="mt-1 text-[13px] leading-[19px] text-text-muted">
            {t('auth.loginSubtitle')}
          </Text>
        </View>

        <Field
          label={t('auth.email')}
          value={form.email}
          onChangeText={(v) => update('email', v)}
          placeholder={t('auth.emailPh')}
          keyboardType="email-address"
          // Bàn phím điện thoại mặc định viết hoa chữ đầu và tự sửa chính tả.
          // Với email thì cả hai đều phá hỏng những gì người dùng gõ.
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
        />

        {/*
          current-password, KHÔNG phải 'password' chung chung.

          Thiếu hai dòng này thì trình quản lý mật khẩu không nhận ra đây là ô
          mật khẩu: nó không gợi ý gì khi đăng nhập. Người dùng phải gõ tay —
          mà gõ tay thì họ chọn mật khẩu dễ nhớ, tức là mật khẩu yếu.

          Giờ hai việc đã tách thành hai màn nên mỗi màn khai cứng một giá trị
          đúng của mình, không phải đổi theo tab như trước nữa.

          textContentType là tên của iOS, autoComplete là tên của Android —
          phải khai cả hai, mỗi hệ đọc một cái.
        */}
        <Field
          label={t('auth.password')}
          value={form.password}
          onChangeText={(v) => update('password', v)}
          placeholder={t('auth.passwordPh')}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
        />

        {!!needVerify && <VerifyNotice email={needVerify} />}

        {!!error && <Text className="mb-md text-[13px] leading-[19px] text-danger">{error}</Text>}

        <TouchableOpacity
          className={`min-h-[54px] items-center justify-center rounded-md border border-action-border bg-action py-4 ${
            sending ? 'opacity-60' : ''
          }`}
          onPress={handleSubmit}
          disabled={sending}
          activeOpacity={0.85}
        >
          {/*
            Lúc đang chờ thì kèm CHỮ bên cạnh vòng quay, không để mỗi vòng quay.

            Vòng quay đứng một mình thì trình đọc màn hình chỉ đọc được "nút" —
            cùng đúng loại lỗi mà đợt trợ năng vừa rồi đã vá ở nút X trên thẻ
            bản đồ. Có chữ thì vừa đọc được, vừa khớp với web.
          */}
          {sending ? (
            <View className="flex-row items-center gap-sm">
              <ActivityIndicator color={colors.onAction} />
              <Text className="text-[15px] font-bold text-on-action">{t('auth.loggingIn')}</Text>
            </View>
          ) : (
            <Text className="text-[15px] font-bold text-on-action">{t('auth.loginAction')}</Text>
          )}
        </TouchableOpacity>

        <ChuyenMan
          hoi={t('auth.noAccount')}
          nhan={t('auth.register')}
          onPress={() => navigation.navigate('Register')}
        />

        <TouchableOpacity
          className="mt-sm min-h-11 items-center justify-center"
          onPress={() => navigation.navigate('ForgotPassword')}
          activeOpacity={0.7}
        >
          <Text className="text-[13px] font-semibold text-primary">{t('auth.forgot')}</Text>
        </TouchableOpacity>

        {/*
          Đặt DƯỚI phần email chứ không phải trên.

          Trên web nút mạng xã hội hay nằm trên cùng, nhưng ở đây đăng nhập
          bằng email là cách DUY NHẤT chắc chắn chạy được — hai nút kia còn tuỳ
          back-end có bật không. Để thứ chắc chắn chạy lên trước.
        */}
        <SocialLogin />

        <Text className="mt-lg text-center text-[12.5px] leading-[19px] text-text-muted">
          {t('auth.optionalNote')}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
