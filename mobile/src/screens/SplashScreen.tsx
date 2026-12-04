import { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, Text, View } from 'react-native';
import { useLanguage } from '../context/language';
import { useTheme } from '../context/theme';

/*
 * Màn chào khi mở app.
 *
 * Có hai lớp splash, đừng nhầm:
 *
 *   1. Splash GỐC của hệ điều hành — cấu hình trong app.json, là một ảnh tĩnh.
 *      Nó hiện ngay từ lúc chạm icon, trong lúc mã JavaScript còn đang nạp.
 *      Không làm hiệu ứng gì được vì lúc đó app chưa chạy.
 *      (Chạy bằng Expo Go thì lớp này là logo của Expo, không đổi được.)
 *
 *   2. Màn này — do app tự vẽ, chạy NGAY SAU lớp 1, nên làm hiệu ứng thoải mái.
 *
 * LỚP 1 KHÔNG CÒN LOGO. app.json chỉ khai `backgroundColor`, không khai
 * `image` — expo-splash-screen khi đó sinh ra một drawable TRONG SUỐT, nên
 * lớp gốc còn mỗi màu nền. Logo chỉ hiện một lần duy nhất, ở lớp 2.
 *
 * Đó là cách thứ ba, sau khi hai cách trước đều bị người dùng đọc ra thành
 * "logo hiện hai lần":
 *
 *   lần 1  hai lớp dùng chung ảnh, lớp 2 chạy tiếp từ đúng cỡ và đúng chỗ
 *          của icon lớp 1 (START_SCALE 0.655, START_SHIFT 52 — hai số ĐO
 *          được từ tài nguyên prebuild). Về hình học thì khớp, nhưng mắt
 *          vẫn bắt được khoảnh khắc đổi tay giữa hai lớp.
 *   lần 2  ghim nền lớp 1 lại một màu để hết nháy màu. Hết nháy màu thật,
 *          nhưng logo vẫn hiện hai lần vì icon lớp 1 vẫn còn đó.
 *   lần 3  gỡ hẳn icon lớp 1. Không còn gì để nối thì không còn mối nối.
 *
 * Hai luật dưới đây vẫn còn hiệu lực:
 *
 *   a. Cùng MÀU NỀN. Vẫn là luật khó nhất dù logo đã bỏ, vì hai lớp đọc
 *      được hai thứ KHÁC NHAU và không lớp nào đọc được thứ của lớp kia:
 *
 *        lớp 1  chạy trước cả JavaScript, trước cả khi app kịp sống. Nó chỉ
 *               đọc được tài nguyên của hệ điều hành, tức là cài đặt sáng/tối
 *               của ĐIỆN THOẠI — không bao giờ đọc được lựa chọn trong app.
 *               Nên app.json CỐ Ý chỉ khai MỘT màu nền, không khai khối
 *               `dark`. Xem đoạn "Vì sao lớp 1 ghim một màu" bên dưới.
 *
 *        lớp 2  là React, đọc được lựa chọn trong app — thứ lớp 1 không với
 *               tới, vì nó nằm trong ổ đĩa của app mà lúc đó app chưa chạy.
 *
 *      Từng thử ép lớp 2 theo một màu cố định cho khớp lớp 1. Hỏng cả hai
 *      chiều: cố định navy thì người để app sáng bị chào bằng màn tối, cố
 *      định trắng thì người để app TỐI bị chào bằng màn trắng — chói mắt, và
 *      đó chính là lỗi vừa báo.
 *
 *      Nên lớp 2 đi theo lựa chọn trong app, đúng thứ nó đọc được, còn lớp 1
 *      thì GHIM MỘT MÀU — xem đoạn ngay dưới.
 *
 *   b. Logo ở lớp 2 phải hiện SẴN, không được mờ dần hay nở ra. Trước đây nó
 *      bắt đầu từ opacity 0 và scale 0.88: lớp 1 tắt là logo biến mất một
 *      nhịp rồi mới bung trở lại — người dùng đọc ra thành hai lần hiện.
 *      Giờ chỉ slogan và hai gạch màu là hiện dần.
 *
 *   LUẬT CŨ ĐÃ BỎ, ghi lại để đừng ai khai `image` lại:
 *
 *      Hồi lớp 1 còn ảnh, ảnh đó BẮT BUỘC chỉ được có vòng tròn, không có
 *      chữ. Từ Android 12 màn chào của hệ điều hành cắt ảnh theo mặt nạ
 *      HÌNH TRÒN chỉ để lộ 2/3 tấm — đưa logo-full.png vào thì vòng tròn
 *      sống sót còn chữ "LostPets" bên dưới bị cắt cụt, nhìn như ảnh hỏng.
 *      Luật đó vẫn đúng với Android, chỉ là app không còn đưa ảnh nào vào
 *      lớp 1 nữa nên không phải tuân theo.
 *
 * ----------------------------------------------------------------------
 * Vì sao chế độ tối dùng ẢNH KHÁC
 *
 * logo-full.png đã nướng sẵn chữ LostPets màu navy đậm vào ảnh. Màu đó đẹp
 * trên nền trắng nhưng gần như không đọc được trên nền tối, mà chữ nằm trong
 * ảnh thì không đổi màu được.
 *
 * Nên chế độ tối dùng logo-dark.png — bản riêng, chữ màu kem nổi rõ trên nền
 * tối. Nền xám than của ảnh gốc đã được tách thành trong suốt nên nó ăn theo
 * nền màn hình, không để lại khối chữ nhật.
 *
 * ----------------------------------------------------------------------
 * MÀU NỀN LỚP 1 PHẢI BẰNG `background` CỦA BẢNG SÁNG
 *
 * app.json khai #F7F7F3 — đúng mã `surface` trong theme.ts, và cũng đúng nền
 * trang của web. Ba chặng liền một mạch, không chặng nào lệch:
 *
 *   lớp gốc #F7F7F3  ->  lớp React colors.surface #F7F7F3  ->  nền trang #F7F7F3
 *
 * LẤY `surface` CHỨ KHÔNG `background`, dù cái tên nghe ngược. Trong app này
 * `background` là màu THẺ (PetCard, bảng lọc, hộp thoại đều dùng nó), còn
 * `surface` mới là nền trang của các màn chính. Xem khối ghi chú về hai khoá
 * đó trong theme.ts.
 *
 * Trước đây lớp gốc để #FFFFFF trong khi nền app là #F7F7F3, nên có một bậc
 * nhảy nhỏ lúc bàn giao. Nhỏ thật, nhưng nhỏ mới là vấn đề: một bước nhảy hơn
 * một nấc kéo ngang hết màn hình thì mắt đọc ra đường nối bị hở chứ không đọc
 * ra "sang lớp khác" — đúng cái bẫy đã gặp ở mép dưới ba khung kể chuyện bên
 * web. ĐỔI `background` trong theme.ts thì phải đổi cả app.json theo.
 *
 * KHÔNG dùng #F9F0E3. Đó là kem của ba khung kể chuyện bên web, không phải
 * nền trang; lấy nó thì màn chào kem mà app lại #F7F7F3, lại sinh ra đúng cái
 * bậc nhảy vừa bỏ.
 *
 * Vì sao LỚP 1 GHIM MỘT MÀU, không khai khối `dark`
 *
 * Đã từng khai. Khối `dark` trong app.json làm prebuild đẻ ra
 * values-night/colors.xml, và Android chọn tệp đó theo cài đặt của MÁY.
 * Hậu quả: lớp 1 đi theo máy trong khi lớp 2 đi theo app — hai lớp nghe hai
 * người khác nhau, nên ai để máy tối mà chưa vào Cài đặt của app (app mặc
 * định SÁNG) sẽ thấy navy rồi mới sang màu nền sáng.
 *
 * Đó là trường hợp ĐÔNG NHẤT, vì app không đọc cài đặt máy nên người dùng
 * phải tự vào chọn thì app mới tối. Ghim một màu thì mọi người để app ở mặc
 * định đều thấy liền mạch, bất kể máy để gì.
 *
 * Cái giá: ai đã cố ý chọn chế độ tối TRONG app sẽ thấy một nháy sáng ở
 * đầu rồi mới vào nền tối. Đổi một cú flip hiếm lấy một cú flip hiếm hơn —
 * và cú này kết thúc ĐÚNG màu người dùng chọn, còn cú kia thì không.
 *
 * Xoá hẳn cả hai cú thì phải cho app mặc định đi theo cài đặt máy, mà đó là
 * điều yêu cầu ban đầu đã loại: app chỉ dùng màu người dùng chọn trong app.
 *
 * -----------------------------------------------------------------------
 * Vì sao bọc trong Modal?
 *
 * Trước đây màn này là một View phủ lên bằng position: 'absolute'. Cách đó
 * phụ thuộc vào khung cha và vào thứ tự xếp lớp (zIndex trên iOS, elevation
 * trên Android) — sai một mắt xích là nó rơi xuống dưới hoặc bị danh sách đâm
 * xuyên lên, đúng như lỗi đã gặp.
 *
 * Modal thì khác hẳn: hệ điều hành mở hẳn một CỬA SỔ RIÊNG đè lên toàn bộ app.
 * Không còn khái niệm khung cha hay thứ tự lớp nữa, nên không thể dính vào
 * trang chủ được.
 */

/*
 * Giữ logo đứng yên bao lâu trước khi rút đi.
 *
 * Hạ từ 1100 xuống 450. Cả màn chào trước đây ngốn 2,2 giây cố định — và đó
 * là 2,2 giây người dùng KHÔNG làm gì được, cộng thêm vào mọi thứ chậm khác.
 * Nay còn chừng 1,57 giây, vẫn đủ một nhịp để nhận ra logo chứ không hụt.
 *
 * Không rút ngắn thêm nữa: dưới khoảng 300ms thì logo chớp một cái rồi biến,
 * nhìn như app lỗi chứ không ra màn chào.
 */
const HOLD_MS = 450;

// logo-full.png gốc 471x590, logo-dark.png gốc 471x591 — cùng tỉ lệ nên dùng
// chung một bề ngang. Giữ đúng tỉ lệ để chữ và hình không bị bóp méo.
const LOGO_WIDTH = 220;
const LOGO_HEIGHT = Math.round((LOGO_WIDTH * 590) / 471);

/*
 * Hai số cho HIỆU ỨNG VÀO của logo.
 *
 * Trước đây đây là hai số ĐO ĐƯỢC: 0.655 và 52dp, tính ra từ đúng cỡ và đúng
 * chỗ mà Android đặt icon ở lớp chào gốc, để vòng tròn của lớp này chạy tiếp
 * từ icon đó thành một mạch liền. Người dùng vẫn đọc ra "logo hiện hai lần",
 * nên nay ICON CỦA LỚP GỐC ĐÃ BỊ GỠ HẲN — app.json không khai `image` nữa,
 * expo-splash-screen sinh ra một drawable trong suốt, lớp gốc còn mỗi nền
 * nền. Xem đoạn "Vì sao lớp gốc không còn logo" ở đầu file.
 *
 * Không còn icon nào để chạy tiếp, nên hai số cũ mất hết căn cứ: giữ 0.655
 * với 52dp thì logo bắt đầu nhỏ xíu ở thấp rồi trượt lên — chạy tiếp từ một
 * thứ không tồn tại, nhìn còn lạ hơn.
 *
 * Hai số dưới đây KHÔNG đo được từ đâu cả, vì không còn gì để đo. Chúng là
 * lựa chọn thẩm mỹ: nở nhẹ và nhích lên một chút cho logo "vào" chứ không
 * bật ra. Đổi chúng không làm hỏng gì — chỉ đổi cảm giác lúc mở app.
 */
const START_SCALE = 0.92;
const START_SHIFT = 12;

export default function SplashScreen({ onFinish }: { onFinish: () => void }) {
  const { t } = useLanguage();

  /*
   * Lấy cả màu lẫn cờ giảm chuyển động từ useTheme.
   *
   * Lấy màu ở đây AN TOÀN, dù màn này nằm trong Modal — một cây giao diện
   * riêng ở tầng hệ điều hành, gắn rồi thì không nhận giá trị mới nữa. An
   * toàn vì ThemeProvider chặn không vẽ gì cho tới khi đọc xong ổ đĩa, nên
   * lúc màn chào gắn vào thì chế độ sáng/tối đã biết chắc, không còn đổi.
   *
   * Trước khi có cái chặn đó thì đúng là không lấy được: màn chào vẽ ra ở
   * khoảnh khắc đầu tiên, lúc chưa đọc xong lựa chọn của người dùng, nên nó
   * lấy nhầm mặc định rồi kẹt màu sai suốt thời gian hiện.
   */
  const { colors, isDark, reduceMotion } = useTheme();

  /*
   * useRef chứ không useState: giá trị animation đổi 60 lần mỗi giây.
   * Dùng state thì mỗi khung hình là một lần render lại — giật ngay.
   * Animated.Value đổi thẳng ở tầng native, không đụng tới React.
   */
  /*
   * Bắt đầu ở đúng chỗ màn chào gốc để nó lại: cùng cỡ, cùng vị trí, HIỆN ĐỦ.
   *
   * Không có opacity ở đây là cố ý — xem luật (b) ở đầu file. Logo chỉ được
   * phóng và trượt, không được mờ đi rồi hiện lại, vì mờ là mắt đọc ra thành
   * hai lần xuất hiện.
   */
  const logoScale = useRef(new Animated.Value(START_SCALE)).current;
  const logoShift = useRef(new Animated.Value(START_SHIFT)).current;
  const tailOpacity = useRef(new Animated.Value(0)).current;

  // Độ mờ của TOÀN BỘ nội dung, dùng ở bước cuối để rút đi.
  // Nền nằm ngoài, giữ đặc từ đầu đến cuối.
  const contentOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    /*
     * Bật "giảm chuyển động": bỏ hết hiệu ứng, chỉ giữ tấm biển đứng yên.
     *
     * Đặt thẳng mọi giá trị về trạng thái cuối — logo đúng cỡ đúng chỗ, hai
     * gạch và slogan hiện đủ — rồi đợi một nhịp cho người ta đọc kịp, xong
     * tắt. Không phóng, không trượt, không mờ dần.
     *
     * Vẫn phải đợi HOLD_MS chứ không gọi onFinish() ngay: tắt phụt một cái
     * thì người dùng thấy màn hình chớp, cũng là một loại chuyển động đột
     * ngột — đúng thứ họ bật tuỳ chọn này để tránh.
     *
     * setTimeout chứ không Animated.delay: Animated.delay vẫn dựng cả bộ máy
     * animation lên chỉ để không làm gì, mà ở đây không có gì để chạy cả.
     */
    if (reduceMotion) {
      logoScale.setValue(1);
      logoShift.setValue(0);
      tailOpacity.setValue(1);

      const hen = setTimeout(onFinish, HOLD_MS + 320);
      return () => clearTimeout(hen);
    }

    Animated.sequence([
      /*
        Nối liền từ màn chào gốc: vòng tròn phóng và trượt lên đúng chỗ của
        nó. Logo KHÔNG mờ đi rồi hiện lại — nó đã nằm sẵn đó, chỉ di chuyển.
        Xem luật (d) ở đầu file.
      */
      Animated.parallel([
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(logoShift, {
          toValue: 0,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // Hai gạch màu và slogan theo sau, trễ một nhịp cho có lớp lang.
      Animated.timing(tailOpacity, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),

      Animated.delay(HOLD_MS),

      // Nội dung rút đi, kèm phóng to nhẹ cho đỡ cụt
      Animated.parallel([
        Animated.timing(contentOpacity, {
          toValue: 0,
          duration: 340,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(logoScale, {
          toValue: 1.08,
          duration: 340,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]).start(({ finished }) => {
      // Chỉ gọi khi chạy hết. Bị ngắt giữa chừng (app xuống nền) thì bỏ qua.
      if (finished) onFinish();
    });
  }, [logoScale, logoShift, tailOpacity, contentOpacity, reduceMotion, onFinish]);

  return (
    <Modal
      visible
      // animationType="none": Modal không tự làm hiệu ứng. Để nó tự mờ đi thì
      // trang chủ phía sau lại lộ ra giữa chừng — đúng cái lỗi cần tránh.
      animationType="none"
      // Android: cho cửa sổ trùm lên cả thanh trạng thái, không chừa vệt xám.
      statusBarTranslucent
      // Android có nút Back vật lý. Không bắt thì bấm Back lúc đang chào là
      // thoát app. Để hàm rỗng nghĩa là bỏ qua, màn chào tự tắt theo hiệu ứng.
      onRequestClose={() => {}}
    >
      {/*
        View thường, KHÔNG phải Animated.View: nền này không bao giờ mờ.

        Mọi thứ xếp theo dòng chảy bình thường, không position: 'absolute' ở
        bất cứ đâu. Đơn giản thì không có chỗ cho lỗi vị trí chen vào.
      */}
      {/*
        MÀU Ở ĐÂY LẤY THẲNG TỪ useTheme(), KHÔNG QUA LỚP TIỆN ÍCH.

        Không qua lớp tiện ích: màn chào vẽ ra ở khoảnh khắc đầu tiên của app,
        trước khi ThemeProvider kịp báo cho NativeWind biết chế độ nào. Mà nó
        lại nằm trong Modal — một cây giao diện riêng ở tầng hệ điều hành —
        nên đã gắn rồi thì không nhận lại giá trị mới nữa, kẹt màu sai suốt
        thời gian hiện.

        Các màn khác không dính vì chúng vẽ sau khi mọi thứ đã yên vị. Bảng
        lọc cũng là Modal và vẫn đúng, vì nó chỉ mở khi người dùng bấm.
      */}
      <View
        className="flex-1 items-center justify-center"
        style={{ backgroundColor: colors.surface }}
      >
        {/* opacity do Animated giữ, đổi từng khung hình -> phải ở style */}
        <Animated.View className="items-center" style={{ opacity: contentOpacity }}>
          <Animated.Image
            source={
              isDark
                ? require('../../assets/logo-dark.png')
                : require('../../assets/logo-full.png')
            }
            /*
              Kích thước logo là hằng số tính sẵn ở đầu file, không phải lớp
              tiện ích cố định.

              translateY đứng TRƯỚC scale trong mảng: React Native nhân ma
              trận theo đúng thứ tự này, nên phóng trước rồi mới dời. Nhờ vậy
              START_SHIFT là 52dp thật, không bị nhân với tỉ lệ phóng.
            */
            style={{
              width: LOGO_WIDTH,
              height: LOGO_HEIGHT,
              resizeMode: 'contain',
              transform: [{ translateY: logoShift }, { scale: logoScale }],
            }}
          />

          <Animated.View className="mt-lg items-center" style={{ opacity: tailOpacity }}>
            {/* Hai gạch nhỏ lấy đúng cặp màu hai nửa của logo */}
            <View className="flex-row gap-1.5">
              {/* Hai màu này giống nhau ở cả hai chế độ nên class hoá cũng
                  đúng, nhưng để cùng một lối với phần trên cho khỏi rối. */}
              <View className="h-1 w-[26px] rounded-sm" style={{ backgroundColor: colors.orange }} />
              <View className="h-1 w-[26px] rounded-sm" style={{ backgroundColor: colors.teal }} />
            </View>

            <Text className="mt-md text-[14px]" style={{ color: colors.textMuted }}>
              {t('brand.slogan')}
            </Text>
          </Animated.View>
        </Animated.View>
      </View>
    </Modal>
  );
}
