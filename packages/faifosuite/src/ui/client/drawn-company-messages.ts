export const drawnCompanyMessages = {
  vi: {
    title: 'Công ty làm việc đã đổi',
    message:
      'Chưa lưu gì cả. Trang này đang mở cho công ty trước, còn bạn đã chuyển sang công ty khác ở tab khác. Hãy chép lại nội dung đang nhập nếu cần, rồi tải lại trang.',
    inline: 'Chưa lưu: công ty làm việc đã đổi ở tab khác. Hãy tải lại trang rồi thử lại.',
    reload: 'Tải lại trang',
    stay: 'Ở lại trang này',
    uncheckedTitle: 'Chưa gửi được',
    unchecked:
      'Chưa lưu gì cả. Hệ thống chưa kiểm tra được công ty đang làm việc. Nội dung bạn nhập vẫn còn trên trang. Hãy kiểm tra kết nối rồi gửi lại.',
    again: 'Gửi lại',
    unknownTitle: 'Chưa rõ kết quả',
    unknown:
      'Lệnh đã gửi nhưng trang không nhận được kết quả, nên có thể đã lưu hoặc chưa. Nội dung bạn nhập vẫn còn trên trang. Hãy chép lại nếu cần, rồi tải lại trang để kiểm tra trước khi gửi lại.',
    deniedTitle: 'Bạn không có quyền làm thao tác này',
    denied:
      'Tài khoản của bạn không được cấp quyền cho thao tác này. Nội dung bạn nhập vẫn còn trên trang. Nếu đây là việc bạn cần làm, hãy đề nghị quản trị viên cấp thêm quyền.',
  },
  en: {
    title: 'The working company has changed',
    message:
      'Nothing was saved. This page is open for the previous company, and you have switched to another one in a different tab. Copy what you typed if you need it, then reload the page.',
    inline: 'Not saved: the working company was changed in another tab. Reload the page and try again.',
    reload: 'Reload page',
    stay: 'Stay on this page',
    uncheckedTitle: 'Not sent',
    unchecked:
      'Nothing was saved. The working company could not be checked. What you typed is still on the page. Check your connection, then send it again.',
    again: 'Send again',
    unknownTitle: 'Result unknown',
    unknown:
      'The change was sent, but the page did not receive the result, so it may or may not have been saved. What you typed is still on the page. Copy it if you need it, then reload the page to check before sending it again.',
    deniedTitle: 'You do not have permission to do this',
    denied:
      'Your account has not been granted this action. What you typed is still on the page. If you need to do this, ask an administrator for access.',
  },
} as const
