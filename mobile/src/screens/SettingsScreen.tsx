import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Alert, Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../context/auth';
import api from '../api';
import { clearPets } from '../cache';
import { forgetPushToken, getLastPushReason } from '../notify';
import type { MainTabParamList, Pet, RootStackParamList } from '../types';
import { useLanguage } from '../context/language';
import { useTheme } from '../context/theme';
import { iconSize, spacing } from '../theme';

/*
 * Cài đặt — nơi gom mọi thứ "chỉnh một lần rồi thôi".
 *
 * Trước đây ba nút ngôn ngữ, sáng/tối và tài khoản nằm chen chúc ở thanh đầu
 * trang chủ, chiếm chỗ của logo và slogan. Dọn hết vào đây.
 *
 * Bên web những mục này nằm trong menu avatar trên thanh điều hướng. Điện
 * thoại không có chỗ cho menu xổ xuống, nên làm hẳn một màn riêng — đó cũng
 * là lối quen thuộc của app điện thoại.
 */

const APP_VERSION = '1.0.0';

const LOGO_MARK = require('../../assets/logo-mark.png');
const LOGO_MARK_DARK = require('../../assets/logo-mark-dark.png');

type Props = {
  navigation: NativeStackScreenProps<RootStackParamList>['navigation'] &
    NativeStackScreenProps<MainTabParamList>['navigation'];
};

export default function SettingsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { t, lang, setLang } = useLanguage();
  const { colors, isDark, scheme, setScheme } = useTheme();
  const { user, isLoggedIn, isAdmin, logout } = useAuth();

  /*
   * Tin của chính mình, chỉ để đếm ba con số trong mục Tài khoản.
   *
   * null = CHƯA BIẾT (đang tải, hoặc chưa đăng nhập). Phân biệt với mảng rỗng
   * là "đã tải xong, không có tin nào" — hai thứ đó phải hiện khác nhau: chưa
   * biết thì gạch ngang, không có tin thì số 0.
   */
  const [tinCuaToi, setTinCuaToi] = useState<Pet[] | null>(null);
  const [loiThongKe, setLoiThongKe] = useState(false);

  /*
   * useFocusEffect chứ không useEffect: quay lại màn này sau khi đăng tin hay
   * đánh dấu đoàn tụ thì ba con số phải đúng ngay, không đợi mở lại app.
   *
   * Cờ `bo` chặn việc ghi vào state của một màn đã rời đi — rời màn giữa lúc
   * đang gọi mạng là chuyện thường.
   */
  useFocusEffect(
    useCallback(() => {
      if (!isLoggedIn) {
        setTinCuaToi(null);
        setLoiThongKe(false);
        return undefined;
      }
      let bo = false;
      setLoiThongKe(false);
      api
        .myPets()
        .then(({ data }) => {
          if (!bo) setTinCuaToi(data.pets || []);
        })
        .catch(() => {
          if (!bo) setLoiThongKe(true);
        });
      return () => {
        bo = true;
      };
    }, [isLoggedIn]),
  );

  /*
   * Đang gửi lại thư xác minh. Chỉ để đổi chữ trên nút — back-end có bộ đếm
   * chặn gửi quá nhiều, nên bấm liên tục là bị khoá một lúc.
   */
  const [resending, setResending] = useState(false);

  /*
   * Vì sao thông báo đẩy chưa chạy. Chuỗi rỗng = không có gì để báo.
   *
   * Có mục này vì MỌI đường hỏng trong notify.ts đều im lặng — cố ý im lặng,
   * để mất mạng không làm sập app. Nhưng hậu quả là chuỗi thông báo đẩy chết
   * suốt nhiều ngày mà không ai biết: người dùng bật quyền, thấy app không
   * báo gì, rồi tưởng mọi thứ đang chạy.
   *
   * Đọc lại mỗi lần quay về màn này chứ không chỉ lần đầu: lúc mở app lần đầu
   * có thể chưa đăng nhập, mà đăng ký mã thiết bị chỉ chạy sau khi đăng nhập.
   */
  const [pushReason, setPushReason] = useState<ReturnType<typeof getLastPushReason>>('');

  useFocusEffect(
    useCallback(() => {
      setPushReason(getLastPushReason());
    }, []),
  );

  const resendVerify = async () => {
    if (!user?.email) return;

    setResending(true);
    try {
      await api.resendVerification({ email: user.email });
      Alert.alert(t('verify.resentTitle'), t('verify.resentText'));
    } catch {
      // Nuốt lỗi và vẫn báo "đã gửi": back-end cố ý trả cùng một câu dù email
      // có tài khoản hay không, để chỗ này không thành công cụ dò. Mình báo
      // khác đi lúc hỏng thì tự phá mất điều đó.
      Alert.alert(t('verify.resentTitle'), t('verify.resentText'));
    } finally {
      setResending(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(t('auth.welcome', { name: user?.name || '' }), t('auth.logoutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('auth.logout'),
        style: 'destructive',
        onPress: () => {
          /*
           * Gỡ máy này khỏi danh sách nhận thông báo TRƯỚC khi đăng xuất.
           *
           * Thứ tự quan trọng: đường /auth/push-token đòi đăng nhập, mà
           * logout() xoá thẻ đăng nhập ngay lập tức. Gọi sau thì lệnh xoá nhận
           * 401 và mã vẫn nằm lại trên server — người dùng tiếp theo đăng nhập
           * trên cùng máy này sẽ nhận thông báo của người trước.
           *
           * KHÔNG chờ nó xong mới đăng xuất: bấm Đăng xuất mà màn hình đứng
           * im chờ mạng là cảm giác app treo. Đăng xuất ngay, lệnh xoá chạy
           * tiếp phía sau — forgetPushToken đã nuốt sẵn mọi lỗi mạng.
           */
          forgetPushToken();

          /*
           * Xoá danh sách đã nhớ tạm.
           *
           * Danh sách tin vốn công khai, ai xem cũng được — nên đây không
           * phải chuyện lộ dữ liệu. Nhưng máy vừa đổi người dùng mà mở ra
           * vẫn nguyên màn hình của người trước thì trông như chưa đăng
           * xuất xong.
           */
          clearPets();

          logout();
        },
      },
    ]);
  };

  return (
    <ScrollView
      className="flex-1 bg-surface"
      // contentContainerStyle chưa nhận className. insets.top là số đo của
      // máy nên dù sao cũng phải tính lúc chạy.
      contentContainerStyle={{
        paddingHorizontal: spacing.lg,
        paddingTop: insets.top + spacing.lg,
        paddingBottom: spacing.xl,
      }}
    >
      <Text className="mb-lg text-2xl font-extrabold tracking-[-0.4px] text-text">
        {t('tab.settings')}
      </Text>

      {/* ---- Tài khoản ---- */}
      <Text className="mt-lg mb-sm text-[11px] font-bold tracking-[0.6px] text-text-muted">{t('settings.account')}</Text>

      {isLoggedIn ? (
        <View className="rounded-lg bg-background p-lg">
          <View className="flex-row items-center">
            {/* Vòng tròn chữ cái đầu, thay cho ảnh đại diện mà app chưa có */}
            <View className="h-[46px] w-[46px] items-center justify-center rounded-full bg-primary">
              <Text className="text-[19px] font-extrabold text-on-primary">
                {(user?.name || '?').trim().charAt(0).toUpperCase()}
              </Text>
            </View>

            <View className="ml-md flex-1">
              <Text className="text-base font-extrabold text-text">{user?.name}</Text>
              <Text className="mt-0.5 text-[12.5px] text-text-muted" numberOfLines={1}>
                {user?.email}
              </Text>
            </View>

            {isAdmin && (
              <View className="rounded-full bg-surface-tint px-2 py-[3px]">
                <Text className="text-[10px] font-extrabold tracking-[0.5px] text-teal-text">
                  ADMIN
                </Text>
              </View>
            )}
          </View>

          {/*
            BA CON SỐ HOẠT ĐỘNG, lấy đúng của trang /profile bên web.

            Tính tại chỗ từ danh sách tin của chính mình chứ không gọi một
            API đếm riêng: back-end không có endpoint đếm, mà `/pets/mine`
            thì đã trả về đủ danh sách rồi. Web cũng làm đúng vậy.

            CHƯA TẢI XONG thì hiện dấu gạch, KHÔNG hiện số 0. Hiện 0 là nói
            sai sự thật — người dùng tưởng tin của mình mất hết.
          */}
          <Text className="mt-lg mb-sm text-[11px] font-bold tracking-[0.6px] text-text-muted">
            {t('profile.stats')}
          </Text>

          {loiThongKe ? (
            <Text className="text-[12.5px] text-text-muted">{t('profile.statsError')}</Text>
          ) : (
            <View className="flex-row">
              <ConSo nhan={t('mine.total')} so={tinCuaToi ? tinCuaToi.length : null} mau="text-text" />
              <ConSo
                nhan={t('mine.open')}
                so={tinCuaToi ? tinCuaToi.filter((p) => !p.resolved).length : null}
                mau="text-accent-text"
              />
              <ConSo
                nhan={t('mine.resolved')}
                so={tinCuaToi ? tinCuaToi.filter((p) => p.resolved).length : null}
                mau="text-primary"
              />
            </View>
          )}

          {/*
            Lối vào trang quản trị. Giấu với người thường CHỈ để cho gọn mắt —
            chặn thật nằm ở back-end (requireAdmin), nên lộ nút ra cũng không
            vào được.
          */}
          {isAdmin && (
            /* Cùng khuôn với nút Đăng xuất để hai nút xếp thẳng hàng */
            <TouchableOpacity
              className="mt-lg min-h-11 items-center justify-center rounded-md border-[1.5px] border-primary py-3"
              onPress={() => navigation.navigate('Admin')}
              activeOpacity={0.8}
            >
              <Text className="text-[14px] font-bold text-primary">{t('admin.link')}</Text>
            </TouchableOpacity>
          )}

          {/*
            Dải nhắc xác minh, chỉ hiện khi back-end nói RÕ là chưa xác minh.

            Từ back-end PR #104 đây là đường HIẾM: chưa xác minh thì không đăng
            nhập được, nên gần như không phiên nào rơi vào đây. Vẫn giữ vì còn
            hai trường hợp thật — phiên đăng nhập từ trước PR đó, và máy chủ
            chưa khai thiết lập gửi thư (lúc đó đăng ký vẫn trả token như cũ).
            Chỗ xin gửi lại thư CHÍNH là ở màn đăng nhập, xem LoginScreen.

            Kiểm === false chứ không phải !emailVerified: bản app cũ lưu user
            vào ổ đĩa khi back-end chưa có trường này, nên người đang đăng nhập
            sẵn đọc lên undefined. Kiểm lỏng thì họ bị nhắc xác minh dù đã xác
            minh từ lâu, và không có cách nào làm dải đó biến mất.

            Có dải này vì thư xác minh lạc vào hộp thư rác là hết đường gửi
            lại — người dùng không tự đoán ra địa chỉ trang web được. Bản web
            vừa vá đúng chỗ này ở PR #102.
          */}
          {user?.emailVerified === false && (
            <View className="mt-lg rounded-md border-[1.5px] border-secret-border bg-secret-bg p-md">
              <Text className="text-[13px] font-extrabold text-secret-text">
                {t('verify.needTitle')}
              </Text>
              <Text className="mt-sm text-[12px] leading-[18px] text-text-soft">
                {t('verify.needText')}
              </Text>

              <TouchableOpacity
                className={`mt-md min-h-11 items-center justify-center rounded-md border border-action-border bg-action ${
                  resending ? 'opacity-50' : ''
                }`}
                onPress={resendVerify}
                disabled={resending}
                activeOpacity={0.85}
              >
                <Text className="text-[13px] font-bold text-on-action">
                  {t(resending ? 'verify.sending' : 'verify.resend')}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/*
            Vì sao thông báo chưa tới. Chỉ hiện khi THẬT SỰ có lý do — chạy
            trơn tru thì không bày thêm một dòng chữ không ai cần đọc.
          */}
          {!!pushReason && (
            <View className="mt-lg rounded-md border border-border-light bg-surface-tint p-md">
              <Text className="text-[12px] font-extrabold text-text-muted">
                {t('push.offTitle')}
              </Text>
              <Text className="mt-sm text-[12px] leading-[18px] text-text-soft">
                {t(`push.${pushReason}`)}
              </Text>
            </View>
          )}

          <TouchableOpacity
            className="mt-lg min-h-11 items-center justify-center rounded-md border-[1.5px] border-border-strong py-3"
            onPress={handleLogout}
            activeOpacity={0.8}
          >
            <Text className="text-[14px] font-bold text-danger">{t('auth.logout')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View className="rounded-lg bg-background p-lg">
          <Text className="text-[15px] font-extrabold text-text">{t('auth.guestTitle')}</Text>
          <Text className="mt-1.5 text-[13px] leading-[19px] text-text-muted">
            {t('auth.guestText')}
          </Text>

          <TouchableOpacity
            className="mt-lg min-h-11 items-center justify-center rounded-md border border-action-border bg-action"
            onPress={() => navigation.navigate('Login')}
            activeOpacity={0.85}
          >
            <Text className="text-[14px] font-bold text-on-action">{t('auth.login')}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ---- Hiển thị ---- */}
      <Text className="mt-lg mb-sm text-[11px] font-bold tracking-[0.6px] text-text-muted">{t('settings.display')}</Text>

      <View className="rounded-lg bg-background p-lg">
        <Row label={t('settings.language')}>
          <Choice label="Tiếng Việt" active={lang === 'vi'} onPress={() => setLang('vi')} />
          <Choice label="English" active={lang === 'en'} onPress={() => setLang('en')} />
        </Row>

        <View className="my-md h-px bg-border-light" />

        <Row label={t('settings.theme')}>
          <Choice
            label={t('settings.themeLight')}
            active={scheme === 'light'}
            onPress={() => setScheme('light')}
          />
          <Choice
            label={t('settings.themeDark')}
            active={scheme === 'dark'}
            onPress={() => setScheme('dark')}
          />
        </Row>
      </View>

      {/* ---- Trợ giúp ---- */}
      {/*
        Trợ lý dọn từ nút nổi ở trang chủ về đây.

        Nút nổi chỉ là một bóng chat tròn, nhìn vào không biết bấm thì ra gì.
        Đặt vào Cài đặt thành hẳn một mục có tên và có mô tả thì người cần giúp
        đỡ sẽ tìm thấy — vì Cài đặt chính là chỗ người ta mở ra khi bí.
      */}
      {/*
        Một dòng duy nhất dẫn sang màn Liên hệ.

        Trước đây chỗ này là một thẻ lồng thẻ: tiêu đề "Trung tâm trợ giúp",
        bên trong một ô nữa dẫn thẳng vào trợ lý. Nhưng trợ lý chỉ là MỘT
        trong hai kênh — địa chỉ email thì nằm tận cuối trang Chính sách bảo
        mật, chỗ không ai nghĩ tới khi muốn gửi thư. Gom cả hai về màn Liên hệ
        rồi thì ở đây chỉ cần một đường dẫn, cùng kiểu với dòng Chính sách bảo
        mật bên dưới.
      */}
      <Text className="mt-lg mb-sm text-[11px] font-bold tracking-[0.6px] text-text-muted">{t('settings.help')}</Text>

      <TouchableOpacity
        // 44 là mức tối thiểu cho một vùng chạm trên iOS (Android là 48dp)
        className="min-h-[52px] flex-row items-center gap-md rounded-lg bg-background px-md py-sm"
        onPress={() => navigation.navigate('Contact')}
        activeOpacity={0.7}
      >
        <Ionicons name="headset-outline" size={iconSize.xl} color={colors.primary} />

        <View className="flex-1">
          <Text className="text-[14px] font-bold text-text">{t('settings.contact')}</Text>
          <Text className="mt-px text-[12px] text-text-muted">{t('settings.contactSub')}</Text>
        </View>

        <Ionicons name="chevron-forward" size={iconSize.lg} color={colors.textMuted} />
      </TouchableOpacity>

      {/* ---- Giới thiệu ---- */}
      <Text className="mt-lg mb-sm text-[11px] font-bold tracking-[0.6px] text-text-muted">{t('settings.about')}</Text>

      {/*
        Chính sách bảo mật đặt ngay trên khối giới thiệu.

        Không phải để cho đủ mục: app xin máy ảnh, thư viện ảnh và vị trí —
        ba quyền nhạy cảm — nên người dùng phải tra được ở đâu đó rằng mỗi
        quyền dùng vào việc gì. Meta cũng bắt buộc có đường dẫn chính sách
        công khai mới cho chuyển ứng dụng Facebook sang chế độ Live.
      */}
      <TouchableOpacity
        // 44 là mức tối thiểu cho một vùng chạm trên iOS (Android là 48dp)
        className="mb-md min-h-[52px] flex-row items-center gap-md rounded-lg bg-background px-md"
        onPress={() => navigation.navigate('Privacy')}
        activeOpacity={0.7}
      >
        <Ionicons name="shield-checkmark-outline" size={iconSize.xl} color={colors.tealText} />
        {/* flex-1 ở chính dòng chữ, không thì mũi tên nằm sát chữ */}
        <Text className="flex-1 text-[14px] font-bold text-text">{t('settings.privacy')}</Text>
        <Ionicons name="chevron-forward" size={iconSize.md} color={colors.textMuted} />
      </TouchableOpacity>

      <View className="items-center rounded-lg bg-background px-lg py-xl">
        {/* resizeMode không có lớp tiện ích tương đương */}
        <Image
          source={isDark ? LOGO_MARK_DARK : LOGO_MARK}
          className="h-14 w-14"
          style={{ resizeMode: 'contain' }}
        />
        <Text className="mt-sm text-[17px] font-extrabold text-text">LostPets</Text>
        <Text className="mt-[3px] text-[12.5px] text-text-muted">{t('brand.slogan')}</Text>
        <Text className="mt-md text-[11.5px] text-text-muted">
          {t('settings.version')} {APP_VERSION}
        </Text>
      </View>
    </ScrollView>
  );
}

// Một dòng cài đặt: nhãn bên trái, các lựa chọn bên phải.
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-[14px] font-semibold text-text">{label}</Text>
      <View className="flex-row gap-sm">{children}</View>
    </View>
  );
}

function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      className={`rounded-full border-[1.5px] px-md py-[7px] ${
        active ? 'border-primary bg-primary' : 'border-border-strong'
      }`}
      onPress={onPress}
      // Nút cao 30, nới 7 trên 7 dưới cho đủ 44 (chỉ nới dọc)
      hitSlop={{ top: 7, bottom: 7 }}
      activeOpacity={0.8}
    >
      <Text
        className={`text-[12.5px] font-bold ${active ? 'text-on-primary' : 'text-text-soft'}`}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/*
 * Một con số hoạt động, kèm nhãn dưới chân.
 *
 * `so` nhận null nghĩa là CHƯA BIẾT — hiện dấu gạch chứ không hiện 0. Hiện 0
 * lúc chưa tải xong là nói sai sự thật: người dùng đang có tin mà nhìn thấy
 * "0 tin" sẽ tưởng tin của mình mất hết.
 *
 * Ba ô chia đều bằng flex-1 nên chúng thẳng hàng dù con số dài ngắn khác nhau.
 */
function ConSo({ nhan, so, mau }: { nhan: string; so: number | null; mau: string }) {
  return (
    <View className="flex-1">
      <Text className={`text-[22px] font-extrabold ${mau}`}>{so === null ? '–' : so}</Text>
      <Text className="mt-0.5 text-[11.5px] text-text-muted">{nhan}</Text>
    </View>
  );
}
