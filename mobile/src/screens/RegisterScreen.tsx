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
  MIN_PASSWORD,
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
 * Màn ĐĂNG KÝ. Tách ra từ màn chung cũ — xem ghi chú ở LoginScreen.
 *
 * KHÔNG có dòng "Quên mật khẩu?" ở đây: người đang TẠO tài khoản thì chưa có
 * mật khẩu nào để mà quên, bày dòng đó ra chỉ làm họ phân vân mình có bỏ sót
 * bước nào không.
 */

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

export default function RegisterScreen({ navigation }: Props) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { login } = useAuth();

  useVeTrangChu(navigation);

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [needVerify, setNeedVerify] = useState('');

  const update = (key: 'name' | 'email' | 'password', value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const handleSubmit = async () => {
    const name = form.name.trim();
    const email = form.email.trim();
    const { password } = form;

    // Thiếu đúng một ô thì gọi thẳng tên ô đó ra; thiếu từ hai ô trở lên thì
    // quay về câu chung, vì liệt kê hết ra chỉ dài dòng mà nhìn vào form cũng
    // thấy ngay là còn trống nhiều.
    const missing: Parameters<typeof t>[0][] = [];
    if (!name) missing.push('auth.err.noName');
    if (!email) missing.push('auth.err.noEmail');
    if (!password) missing.push('auth.err.noPassword');

    if (missing.length > 0) {
      setError(t(missing.length === 1 ? missing[0] : 'auth.err.missing'));
      return;
    }
    if (password.length < MIN_PASSWORD) {
      setError(t('auth.err.short'));
      return;
    }

    setSending(true);
    setError('');
    setNeedVerify('');

    try {
      const { data } = await api.register({ name, email, password });

      /*
       * Đăng ký KHÔNG còn chắc chắn trả token.
       *
       * Từ back-end PR #104, đăng ký thành công sẽ gửi thư xác minh rồi trả
       * { verifyRequired, email, message } — không có phiên nào cả. Chỉ khi máy
       * chủ chưa khai thiết lập gửi thư nó mới trả token như cũ.
       *
       * Trước đây chỗ này gọi thẳng login(data.token, data.user). Hậu quả:
       * login(undefined, undefined) -> isLoggedIn thành false -> không điều
       * hướng đi đâu, và người dùng ngồi nhìn nút quay mãi trong khi tài khoản
       * đã được tạo thật.
       *
       * needsVerification kiểm cả ba thứ chứ không chỉ verifyRequired: thiếu
       * token hay thiếu user thì cũng không dựng được phiên, dù máy chủ có nói
       * gì đi nữa.
       */
      if (needsVerification(data)) {
        setNeedVerify(data.email || email);
        return;
      }

      login(data.token!, data.user!);
    } catch (err) {
      const status = errorStatus(err);

      // 403 = tài khoản có rồi và mật khẩu đúng, chỉ chưa xác minh email.
      // Hiện khối xác minh thay vì câu lỗi đỏ — xem giải thích ở LoginScreen.
      if (status === 403) {
        setNeedVerify(errorEmail(err) || email);
        return;
      }

      setError(t(loiTheoMa(status, true)));
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl * 2 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="mb-lg">
          <Text className="text-[22px] font-extrabold text-text">{t('auth.registerAction')}</Text>
          <Text className="mt-1 text-[13px] leading-[19px] text-text-muted">
            {t('auth.registerSubtitle')}
          </Text>
        </View>

        <Field
          label={t('auth.name')}
          value={form.name}
          onChangeText={(v) => update('name', v)}
          placeholder={t('auth.namePh')}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
        />

        <Field
          label={t('auth.email')}
          value={form.email}
          onChangeText={(v) => update('email', v)}
          placeholder={t('auth.emailPh')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
        />

        {/*
          new-password, KHÔNG phải 'password' chung chung.

          Để chung chung thì trình quản lý mật khẩu tưởng đây là ô đăng nhập nên
          điền đè mật khẩu CŨ vào, người dùng không để ý là vừa tạo tài khoản
          mới bằng mật khẩu cũ. Khai new-password thì nó hỏi lưu mật khẩu mới,
          đúng việc đang xảy ra.
        */}
        <Field
          label={t('auth.password')}
          value={form.password}
          onChangeText={(v) => update('password', v)}
          placeholder={t('auth.passwordPh')}
          hint={t('auth.passwordHint')}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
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
          {/* Kèm chữ bên cạnh vòng quay — xem giải thích ở LoginScreen. */}
          {sending ? (
            <View className="flex-row items-center gap-sm">
              <ActivityIndicator color={colors.onAction} />
              <Text className="text-[15px] font-bold text-on-action">{t('auth.registering')}</Text>
            </View>
          ) : (
            <Text className="text-[15px] font-bold text-on-action">{t('auth.register')}</Text>
          )}
        </TouchableOpacity>

        <ChuyenMan
          hoi={t('auth.haveAccount')}
          nhan={t('auth.login')}
          onPress={() => navigation.navigate('Login')}
        />

        <SocialLogin />

        <Text className="mt-lg text-center text-[12.5px] leading-[19px] text-text-muted">
          {t('auth.optionalNote')}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
