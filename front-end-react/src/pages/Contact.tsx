import { openChat } from '../chat';
import { CONTACT_EMAIL } from '../contact';
import { useI18n } from '../i18n';
import type { Lang } from '../i18n';
import { showToast } from '../toast';

/*
 * Trang Liên hệ.
 *
 * Chỉ có hai kênh nên không dựng thành danh mục dài: trợ lý trả lời ngay cho
 * câu hỏi về cách dùng, email cho việc cần người thật xem — xoá tài khoản,
 * hỏi về dữ liệu, báo lỗi.
 *
 * Cố ý KHÔNG có số tổng đài. Website là đồ án của sinh viên, không có người
 * trực điện thoại; in một số ra rồi không ai nghe máy thì tệ hơn là không in.
 *
 * Chữ của trang này nằm NGAY ĐÂY chứ không trong i18n.ts, giống hệt bản Vue.
 * Đó là đoạn văn dài chỉ dùng đúng một chỗ — nhét vào từ điển chung thì nó
 * phình ra mà vẫn không ai tái sử dụng được.
 */
/*
 * Record<Lang, ...> bắt hai bản phải đủ trường như nhau.
 *
 * Thêm một dòng vào bản tiếng Việt mà quên bản tiếng Anh thì giờ là lỗi
 * lúc biên dịch, chứ không phải một chỗ trống trên trang mà chỉ người đổi
 * sang tiếng Anh mới thấy.
 */
interface NoiDungLienHe {
  title: string;
  intro: string;
  chatH: string;
  chatP: string;
  chatBtn: string;
  mailBtn: string;
  mailH: string;
  mailP: string;
  note: string;
  copied: string;
  /** Tiêu đề thư, nhét vào mailto nên phải encodeURIComponent trước. */
  mailSubject: string;
}

const CONTENT: Record<Lang, NoiDungLienHe> = {
  vi: {
    title: 'Liên hệ',
    intro: 'Có hai cách. Trợ lý trả lời ngay, email thì chậm hơn nhưng xử lý được việc cần người xem.',
    chatH: 'Hỏi trợ lý',
    chatP: 'Trả lời ngay, bất kể giờ nào. Trợ lý biết về cách dùng website — đăng tin, tìm kiếm, mã xác nhận, bản đồ. Đây là máy trả lời tự động, không phải người thật.',
    chatBtn: 'Mở trợ lý',
    mailBtn: 'Soạn thư',
    mailH: 'Gửi email',
    mailP: 'Dành cho việc cần người xem: yêu cầu xoá tài khoản, hỏi về dữ liệu của bạn, hoặc báo lỗi. Nhớ nói rõ email hoặc mã tin liên quan để tra cho nhanh.',
    note: 'Website là đồ án của sinh viên, không có tổng đài. Email thường được trả lời trong vài ngày.',
    copied: 'Đã sao chép địa chỉ email.',
    mailSubject: 'LostPets — liên hệ',
  },
  en: {
    title: 'Contact',
    intro: 'Two ways. The assistant answers immediately; email is slower but reaches a person.',
    chatH: 'Ask the assistant',
    chatP: 'Answers straight away, any time of day. It knows how the site works — posting, searching, claim codes, the map. It is an automated assistant, not a person.',
    chatBtn: 'Open the assistant',
    mailBtn: 'Write an email',
    mailH: 'Send an email',
    mailP: 'For anything that needs a person: deleting your account, questions about your data, or reporting a bug. Mention the email address or listing code involved so it can be found quickly.',
    note: 'This site is a student project and has no phone support. Email is usually answered within a few days.',
    copied: 'Email address copied.',
    mailSubject: 'LostPets — contact',
  },
};

export default function Contact() {
  const { lang } = useI18n();
  // lang chỉ còn là 'vi' hoặc 'en' (xem Lang trong i18n.ts) nên không cần
  // đường lui `|| CONTENT.vi` nữa.
  const c = CONTENT[lang];

  const mailtoLink = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(c.mailSubject)}`;

  const chepEmail = async () => {
    // Không chặn thẻ a: vẫn để mailto chạy cho ai có trình gửi thư.
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      showToast(c.copied);
    } catch {
      /* chế độ ẩn danh hoặc trình duyệt cũ: bỏ qua, địa chỉ vẫn hiện trên nút */
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold text-gray-900">{c.title}</h1>
      <p className="text-gray-600 leading-relaxed mt-3">{c.intro}</p>

      <div className="mt-8 grid sm:grid-cols-2 gap-4">
        {/*
          Trợ lý. Nói thẳng đây là máy trả lời, không phải người — hứa có người
          trực rồi để người ta chờ mới là thứ làm mất lòng tin.
        */}
        <div className="bg-card rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col hover:shadow-md transition-shadow">
          <div className="w-11 h-11 rounded-xl bg-accent-soft flex items-center justify-center">
            <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.9 9.9 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </div>
          <h2 className="font-bold text-gray-900 mt-4">{c.chatH}</h2>
          <p className="text-sm text-gray-500 leading-relaxed mt-2 flex-1">{c.chatP}</p>
          {/*
            Cam, cùng màu với nút "Đăng tin" trên thanh đầu. Trước đây nút này
            xanh đen: trên cùng một trang có hai hành động chính mang hai màu
            khác nhau, mà không màu nào là màu của web.
          */}
          <button
            type="button"
            onClick={openChat}
            className="mt-5 w-full bg-action text-on-action border-2 border-action-border rounded-xl py-2.5 text-sm font-bold hover:bg-action-dark transition-colors"
          >
            {c.chatBtn}
          </button>
        </div>

        {CONTACT_EMAIL && (
          <div className="bg-card rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col hover:shadow-md transition-shadow">
            <div className="w-11 h-11 rounded-xl bg-accent-soft flex items-center justify-center">
              <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <h2 className="font-bold text-gray-900 mt-4">{c.mailH}</h2>
            <p className="text-sm text-gray-500 leading-relaxed mt-2 flex-1">{c.mailP}</p>

            {/*
              Bấm vừa mở trình gửi thư vừa chép địa chỉ. Máy chưa cấu hình
              trình gửi thư thì mailto im lặng không làm gì — đã gặp thật khi
              thử — nên phải có toast báo đã chép, để người dùng không đứng
              nhìn màn hình tự hỏi mình vừa bấm hụt chỗ nào.

              Nhãn nút là HÀNH ĐỘNG, không phải địa chỉ. Để nguyên địa chỉ làm
              nhãn thì nút bị kéo dài và phải break-all, nhìn như vỡ — mà hai
              thẻ cạnh nhau lại lệch hẳn khuôn.

              Địa chỉ nằm TRÊN nút chứ không phải dưới. Để dưới thì nó đẩy nút
              lên cao hơn nút của thẻ bên cạnh, hai nút lệch hàng ngay — vì mọi
              thứ sau đoạn mô tả đều bị dồn xuống đáy thẻ theo cụm.
            */}
            <p className="text-xs text-gray-500 text-center mt-4 break-all select-all">{CONTACT_EMAIL}</p>
            <a
              href={mailtoLink}
              onClick={chepEmail}
              className="mt-2.5 w-full border-2 border-accent text-accent rounded-xl py-2.5 text-sm font-bold text-center hover:bg-accent-soft hover:border-accent transition-colors"
            >
              {c.mailBtn}
            </a>
          </div>
        )}
      </div>

      <p className="text-sm text-gray-500 leading-relaxed mt-8 text-center">{c.note}</p>
    </div>
  );
}
