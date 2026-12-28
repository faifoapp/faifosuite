/** The guide of the outbox and its dialog; change it with ./routes.ts and ./record.tsx. */
export const outboxGuide = {
  vi: {
    title: 'Hộp thư đi',
    source: `Hộp thư đi cho biết từng email hệ thống gửi ra đang ở đâu: chờ gửi, đã gửi hay gửi lỗi. Thư được tạo từ nghiệp vụ, bạn không soạn thư tại đây.

## Tìm và lọc

Ô tìm kiếm nhận tên mẫu email và tên bản ghi liên quan. Chọn một trạng thái để thu hẹp danh sách, ví dụ **Gửi lỗi** để xem thư cần xử lý.

## Xử lý thư chưa tới

1. Bấm vào một dòng để xem người nhận, thời điểm và số lần thử.
2. Với thư **Gửi lỗi** hoặc **Chờ thử lại**, chọn **Gửi lại**. Nếu vẫn lỗi, nhờ quản trị viên kiểm tra máy chủ gửi thư và mẫu email.
3. Với thư **Đang chờ**, chọn **Hủy gửi** nếu không muốn gửi nữa. Thư đang gửi hoặc đã gửi thì không hủy được.

Gửi lại và hủy gửi cần quyền riêng; nếu không thấy nút, tài khoản của bạn chưa có quyền đó.

## Nội dung được giữ kín

Tiêu đề, nội dung email và người nhận ẩn (BCC) không hiện ở đây, vì thư có thể chứa liên kết đặt lại mật khẩu hoặc thông tin riêng của khách.`,
  },
  en: {
    title: 'Outbox',
    source: `The outbox shows where each email the system sends has got to: waiting, sent or failed. Business actions create the emails; you do not write them here.

## Search and filter

Search takes the email template's name and the related record's name. Choose a status to narrow the list, such as **Failed** for the emails that need attention.

## Handle an email that did not arrive

1. Click a row for its recipients, times and number of attempts.
2. For a **Failed** or **Retry pending** email, choose **Send again**. If it fails again, ask an administrator to check the mail server and the template.
3. For a **Queued** email, choose **Cancel sending** if it should not go out. An email that is being sent or was sent cannot be cancelled.

Sending again and cancelling each need their own permission; a missing button means your account does not have it.

## Private content

The subject, the body and hidden recipients (BCC) are not shown, because an email may carry a password reset link or a customer's private details.`,
  },
}
