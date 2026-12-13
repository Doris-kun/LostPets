import { useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import api, { errorMessage, errorStatus } from '../api';
import type { RootStackParamList } from '../types';
import { useLanguage } from '../context/language';
import { useTheme } from '../context/theme';
import { iconSize } from '../theme';

/*
 * Quên mật khẩu — tương đương ForgotPassword.vue và ResetPassword.vue bên web.
 *
 * MỘT MÀN, HAI BƯỚC
 *
 * Bên web là hai trang vì web có thanh địa chỉ: gõ /reset-password?token=...
 * là tới thẳng trang thứ hai. Trên điện thoại không có thanh địa chỉ, và hai
 * bước này không bao giờ xuất hiện cùng lúc — hoặc người dùng vừa bấm "Quên
 * mật khẩu", hoặc họ vừa bấm đường dẫn trong thư. Nên một màn với hai dạng là
 * đủ, và đỡ một file.
 *
 * Có token (mở từ đường dẫn trong thư) -> ô đặt mật khẩu mới.
 * Không có token                       -> ô nhập email.
 */

const MIN_PASSWORD = 6; // khớp với MIN_PASSWORD_LENGTH bên back-end

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

export default function ForgotPasswordScreen({ navigation, route }: Props) {
  const { t } = useLanguage();
  const { colors } = useTheme();

  const token = route.params?.token;
  const isReset = !!token;

  useLayoutEffect(() => {
    navigation.setOptions({ title: t(isReset ? 'forgot.resetTitle' : 'forgot.title') });
  }, [navigation, t, isReset]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  /*
   * Đang ở bước nào của đường GÕ MÃ TAY.
   *
   *   'email'  ô nhập email, bấm gửi
   *   'ma'     ô gõ mã 6 số + mật khẩu mới
   *
   * Chỉ có nghĩa khi KHÔNG có token. Mở từ đường dẫn trong thư thì đi
   * thẳng vào ô đặt mật khẩu, không qua bước nào.
   */
  const [buoc, setBuoc] = useState<'email' | 'ma'>('email');
  const [code, setCode] = useState('');

  /*
   * Còn bao nhiêu giây nữa mới cho gửi lại mã.
   *
   * Back-end có bộ đếm chặn gửi quá nhiều. Không khoá nút lại thì người
   * dùng sốt ruột bấm liên tục, bị khoá, rồi ngồi chờ lâu hơn hẳn so với
   * việc đợi lá thư đầu tiên.
   */
  const [choGiay, setChoGiay] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  /*
   * Đã gửi xong hay chưa.
   *
   * Gửi xong thì THAY HẲN cái form bằng một câu, không để nguyên ô và thêm
   * dòng báo bên dưới: người dùng nhìn thấy ô nhập còn đó rất dễ bấm Gửi lần
   * nữa, mà back-end có bộ đếm chặn — bấm vài lần là bị khoá, trong khi lá
   * thư đầu tiên vẫn đang trên đường tới.
   */
  const [sent, setSent] = useState(false);

  /*
   * Đổi chế độ thì dọn sạch trạng thái cũ.
   *
   * ĐÂY LÀ MỘT LỖI THẬT đã xảy ra, không phải phòng xa. React Navigation DÙNG
   * LẠI cùng một màn khi đường dẫn sâu trỏ về đúng route đang mở — nó chỉ đổi
   * tham số chứ không dựng lại component. Nên:
   *
   *   1. Người dùng bấm "Quên mật khẩu", nhập email -> sent = true
   *   2. Bấm đường dẫn trong thư -> cùng màn đó, giờ CÓ token
   *   3. sent vẫn còn true từ bước 1, mà giờ là chế độ đặt lại
   *   4. -> hiện thẳng "Đã đổi mật khẩu" dù người dùng chưa gõ gì
   *
   * Họ tưởng xong rồi, đi đăng nhập bằng mật khẩu mới — mật khẩu chưa bao giờ
   * được đặt, nên không vào được, và không hiểu vì sao.
   */
  /* Đồng hồ đếm ngược cho nút gửi lại. Dọn khi rời màn. */
  useEffect(() => {
    if (choGiay <= 0) return undefined;
    const id = setTimeout(() => setChoGiay((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [choGiay]);

  useEffect(() => {
    setSent(false);
    setError('');
    setPassword('');
    setConfirm('');
  }, [token]);

  const askLink = async () => {
    const value = email.trim();
    if (!value) {
      setError(t('auth.err.noEmail'));
      return;
    }

    setBusy(true);
    setError('');
    try {
      await api.forgotPassword({ email: value });
      /*
       * Sang thẳng bước gõ mã, KHÔNG hiện một màn "đã gửi" rồi bắt quay
       * lại. Mã nằm trong thư, người dùng mở thư ra là gõ được ngay —
       * chèn thêm một màn ở giữa chỉ tốn một lần bấm.
       */
      setBuoc('ma');
      setChoGiay(60);
    } catch (err) {
      /*
       * 503 = máy chủ chưa khai báo phần gửi thư.
       *
       * Tách riêng vì đây KHÔNG phải lỗi của người dùng, mà họ lại là người
       * đứng nhìn. Gộp vào "có lỗi xảy ra" thì họ thử lại mãi một việc không
       * bao giờ chạy được.
       */
      setError(t(errorStatus(err) === 503 ? 'forgot.err.off' : 'forgot.err.failed'));
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async () => {
    if (password.length < MIN_PASSWORD) {
      setError(t('auth.err.short'));
      return;
    }

    /*
     * Kiểm độ dài TRƯỚC rồi mới kiểm khớp nhau.
     *
     * Gõ "123" vào cả hai ô thì hai lỗi cùng đúng, nhưng chỉ nên báo một.
     * Báo "quá ngắn" hữu ích hơn — người dùng sửa xong là qua được, còn báo
     * "không giống nhau" thì họ gõ lại y hệt và vẫn bị chặn.
     */
    if (password !== confirm) {
      setError(t('forgot.err.mismatch'));
      return;
    }

    setBusy(true);
    setError('');
    try {
      await api.resetPassword({ token: token as string, password });
      setSent(true);
    } catch (err) {
      // 400 = đường dẫn hết hạn hoặc đã dùng rồi. Back-end cho mỗi đường dẫn
      // sống một lần: dùng xong là xoá, nên bấm lại link cũ sẽ rơi vào đây.
      setError(t(errorStatus(err) === 400 ? 'forgot.err.expired' : 'forgot.err.failed'));
    } finally {
      setBusy(false);
    }
  };

  /*
   * Đặt lại mật khẩu bằng MÃ GÕ TAY.
   *
   * Cùng endpoint với đường dẫn trong thư, chỉ khác thân gửi lên:
   * { email, code, password } thay cho { token, password }. Back-end tự
   * phân biệt — xem authController.resetPassword.
   */
  const luuBangMa = async () => {
    const ma = code.replace(/\s/g, '');

    // Kiểm dạng mã TRƯỚC khi gọi máy chủ: gõ thiếu một số mà vẫn gửi đi
    // thì tốn một lần thử trong bộ đếm chặn của back-end.
    if (!/^\d{6}$/.test(ma)) {
      setError(t('forgot.codeFormat'));
      return;
    }
    if (password.length < MIN_PASSWORD) {
      setError(t('auth.err.short'));
      return;
    }
    if (password !== confirm) {
      setError(t('forgot.err.mismatch'));
      return;
    }

    setBusy(true);
    setError('');
    try {
      await api.resetPassword({ email: email.trim(), code: ma, password });
      setSent(true);
    } catch (err) {
      // 400 = mã sai hoặc hết hạn. Máy chủ trả sẵn câu giải thích, lấy
      // nguyên câu đó vì nó phân biệt được "sai" với "hết hạn".
      const tuMayChu = errorMessage(err);
      setError(
        (errorStatus(err) === 400 && tuMayChu) || t('forgot.err.failed'),
      );
    } finally {
      setBusy(false);
    }
  };

  /*
   * Đang ở ô gõ mã. Chỉ đúng khi KHÔNG có token — mở từ đường dẫn trong
   * thư thì đi thẳng vào ô đặt mật khẩu, không qua bước gõ mã.
   */
  const goMa = !isReset && buoc === 'ma';

  /* Hai đường đều kết thúc bằng việc đặt mật khẩu mới. */
  const dangDatMatKhau = isReset || goMa;

  /* ---- Xong việc: thay hẳn form bằng một câu ---- */
  if (sent) {
    return (
      <ScrollView className="flex-1 bg-background" contentContainerClassName="p-lg">
        <View className="items-center pt-xl">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-surface-tint">
            <Ionicons name="checkmark" size={iconSize.successSm} color={colors.resolved} />
          </View>

          <Text className="mt-lg text-center text-[16px] font-extrabold text-text">
            {/*
              Luôn là "đã đổi mật khẩu". Trước đây màn này còn gánh thêm vai
              "đã gửi thư", nhưng nay gửi xong thì sang thẳng ô gõ mã chứ
              không dừng lại ở một màn thông báo.
            */}
            {t('forgot.doneTitle')}
          </Text>
          <Text className="mt-sm text-center text-[13px] leading-[20px] text-text-soft">
            {t('forgot.doneText')}
          </Text>

          <TouchableOpacity
            className="mt-lg min-h-11 items-center justify-center rounded-md border border-action-border bg-action px-lg"
            onPress={() => navigation.navigate('Login')}
            activeOpacity={0.85}
          >
            <Text className="text-[14px] font-bold text-on-action">{t('auth.loginAction')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerClassName="p-lg" keyboardShouldPersistTaps="handled">
        <Text className="text-[13.5px] leading-[21px] text-text-soft">
          {/* eslint-disable-next-line no-nested-ternary */}
          {t(isReset ? 'forgot.resetIntro' : goMa ? 'forgot.sentText' : 'forgot.intro')}
        </Text>

        {/* Ô GÕ MÃ, chỉ ở bước này. Đặt TRƯỚC ô mật khẩu vì đó là thứ
            người dùng vừa đi lấy từ hộp thư. */}
        {goMa && (
          <>
            <Text className="mb-1.5 mt-lg text-[13px] font-semibold text-text">
              {t('forgot.code')}
            </Text>
            <TextInput
              className="rounded-md border border-border-strong px-md py-[11px] text-[18px] tracking-[4px] text-text"
              value={code}
              onChangeText={setCode}
              placeholder={t('forgot.codePh')}
              accessibilityLabel={t('forgot.code')}
              placeholderTextColor={colors.textMuted}
              /* Bàn phím số: mã chỉ có chữ số, bày bàn phím chữ ra là bắt
                 người dùng tự đi tìm. maxLength chặn gõ thừa ngay tại chỗ. */
              keyboardType="number-pad"
              maxLength={6}
              autoCapitalize="none"
              autoCorrect={false}
              /* Android tự điền mã từ tin nhắn/thư nếu khai đúng loại. */
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
            />
            <Text className="mt-1.5 text-[11.5px] leading-[17px] text-text-muted">
              {t('forgot.codeHint')}
            </Text>
          </>
        )}

        <Text className="mb-1.5 mt-lg text-[13px] font-semibold text-text">
          {t(dangDatMatKhau ? 'forgot.newLabel' : 'auth.email')}
        </Text>

        {dangDatMatKhau ? (
          <>
            <TextInput
              className="rounded-md border border-border-strong px-md py-[11px] text-[14px] text-text"
              value={password}
              onChangeText={setPassword}
              placeholder={t('auth.passwordPh')}
              accessibilityLabel={t('auth.password')}
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              autoCapitalize="none"
              /*
                'new-password' chứ không phải 'password': đây là mật khẩu MỚI.
                Khai sai thì trình quản lý điền đè mật khẩu cũ vào — mà mật
                khẩu cũ chính là thứ người dùng đang muốn bỏ đi.

                Khai đúng thì nó còn gợi ý một mật khẩu mạnh và tự lưu lại.
              */
              autoComplete="new-password"
              textContentType="newPassword"
            />

            {/*
              Ô nhập lại. Mật khẩu bị che nên người dùng không đọc lại được
              thứ mình vừa gõ — gõ nhầm một ký tự là họ đặt phải một mật khẩu
              không hề biết, rồi không đăng nhập được và phải làm lại từ đầu.

              Khác với màn Đăng nhập: ở đó gõ sai thì chỉ việc gõ lại, không
              mất gì. Ở đây gõ sai là HỎNG THẬT, vì mật khẩu sai đó đã được
              lưu và đường dẫn trong thư thì dùng một lần rồi hết hạn.
            */}
            <Text className="mb-1.5 mt-md text-[13px] font-semibold text-text">
              {t('forgot.confirmLabel')}
            </Text>
            <TextInput
              className="rounded-md border border-border-strong px-md py-[11px] text-[14px] text-text"
              value={confirm}
              onChangeText={setConfirm}
              placeholder={t('forgot.confirmPh')}
              accessibilityLabel={t('forgot.confirmLabel')}
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={savePassword}
            />
          </>
        ) : (
          <TextInput
            className="rounded-md border border-border-strong px-md py-[11px] text-[14px] text-text"
            value={email}
            onChangeText={setEmail}
            placeholder={t('auth.emailPh')}
            accessibilityLabel={t('auth.email')}
            placeholderTextColor={colors.textMuted}
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            // Email không bao giờ viết hoa chữ đầu, mà iOS thì tự viết hoa —
            // hỏng chuỗi ngay từ ký tự đầu tiên.
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="send"
            onSubmitEditing={askLink}
          />
        )}

        {!!error && <Text className="mt-sm text-[12.5px] text-danger">{error}</Text>}

        <TouchableOpacity
          className={`mt-lg min-h-11 items-center justify-center rounded-md border border-action-border bg-action py-3 ${
            busy ? 'opacity-50' : ''
          }`}
          /* eslint-disable-next-line no-nested-ternary */
          onPress={isReset ? savePassword : goMa ? luuBangMa : askLink}
          disabled={busy}
          activeOpacity={0.85}
        >
          {busy ? (
            <ActivityIndicator color={colors.onAction} size="small" />
          ) : (
            <Text className="text-[14px] font-bold text-on-action">
              {t(dangDatMatKhau ? 'forgot.saveAction' : 'forgot.sendAction')}
            </Text>
          )}
        </TouchableOpacity>

        {/*
          Nói trước rằng câu trả lời sẽ GIỐNG NHAU dù email có tài khoản hay
          không. Back-end cố ý vậy để trang này không thành công cụ dò xem ai
          có tài khoản. Không nói trước thì người gõ nhầm email ngồi chờ mãi
          một lá thư không bao giờ tới mà tưởng mình gõ đúng.
        */}
        {/*
          Hai lối thoát ở bước gõ mã.

          "Gửi lại mã" khoá 60 giây: back-end có bộ đếm chặn gửi quá nhiều,
          bấm liên tục là bị khoá rồi phải chờ lâu hơn hẳn.

          "Dùng email khác" cho người gõ nhầm địa chỉ — không có lối này thì
          họ phải thoát màn rồi vào lại từ đầu.
        */}
        {goMa && (
          <View className="mt-md flex-row items-center justify-between">
            <TouchableOpacity
              className="min-h-11 justify-center"
              onPress={askLink}
              disabled={busy || choGiay > 0}
              activeOpacity={0.7}
            >
              <Text
                className={`text-[13px] font-semibold ${
                  choGiay > 0 ? 'text-text-muted' : 'text-primary'
                }`}
              >
                {choGiay > 0 ? t('forgot.resendIn', { s: choGiay }) : t('forgot.resend')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              className="min-h-11 justify-center"
              onPress={() => {
                setBuoc('email');
                setCode('');
                setPassword('');
                setConfirm('');
                setError('');
              }}
              activeOpacity={0.7}
            >
              <Text className="text-[13px] font-semibold text-primary">{t('forgot.changeEmail')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {!isReset && !goMa && (
          <Text className="mt-lg text-center text-[11.5px] leading-[17px] text-text-muted">
            {t('forgot.note')}
          </Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
