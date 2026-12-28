/** The guide of the page a person links their own outside account from; change it with ./shell.tsx. */
export const linkGuide = {
  vi: {
    title: 'Danh tính đăng nhập ngoài',
    source: `Màn này thêm một tài khoản bên ngoài làm cách đăng nhập cho chính bạn. Mật khẩu hiện tại vẫn dùng được.

## Liên kết

1. Chọn nhà cung cấp.
2. Trình duyệt chuyển sang trang của họ. Đăng nhập đúng tài khoản bạn muốn dùng.
3. Bạn quay lại **Hồ sơ của tôi**. Từ lần sau, nút của nhà cung cấp này trên màn đăng nhập sẽ mở tài khoản của bạn.

## Khi không liên kết được

- Danh sách trống: quản trị viên chưa bật nhà cung cấp nào.
- Tài khoản ngoài đã gắn với người khác, hoặc nhà cung cấp không cho tự liên kết: liên hệ quản trị viên.

Để gỡ một liên kết, nhờ quản trị viên thực hiện ở màn **Danh tính ngoài**.`,
  },
  en: {
    title: 'External sign-in identities',
    source: `This page adds an outside account as a way for you to sign in. Your current password keeps working.

## Link an account

1. Choose a provider.
2. The browser goes to their site. Sign in with the account you want to use.
3. You come back to **My profile**. From then on, this provider's button on the sign-in screen opens your account.

## When it cannot be linked

- An empty list: an administrator has not enabled any provider.
- The outside account belongs to someone else, or the provider does not allow linking: contact an administrator.

To remove a link, ask an administrator to do it on the **External identities** screen.`,
  },
} as const
