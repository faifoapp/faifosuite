// The guide of a person's own page. It describes ./shell.tsx and the commands in ./routes.ts;
// change them together.
export const profileGuide = {
  vi: {
    title: 'Hồ sơ của tôi',
    source: `Trang này dành cho chính bạn: xem thông tin tài khoản, chọn múi giờ, đổi mật khẩu và đóng những phiên đăng nhập không còn dùng. Ai đăng nhập cũng mở được trang của mình; không ai mở được trang này của người khác.

\`\`\`mermaid
flowchart TD
  A[Mở hồ sơ] --> B{Muốn làm gì?}
  B -->|Đổi múi giờ| C[Chọn và lưu]
  B -->|Đổi mật khẩu| D[Nhập mật khẩu<br>hiện tại và mới]
  D --> E[Các phiên khác<br>bị đóng]
  B -->|Thấy phiên lạ| F[Thu hồi phiên]
  F --> D
  class C,E faifo-positive
\`\`\`

## Tài khoản

Họ tên, tên đăng nhập, email và loại tài khoản do người quản trị giữ. Cần sửa thì nhờ người quản trị.

## Múi giờ

Chọn múi giờ nơi bạn làm việc rồi bấm **Lưu múi giờ**.

## Đổi mật khẩu

- Nhập đúng mật khẩu hiện tại, rồi mật khẩu mới dài **ít nhất 8 ký tự**.
- Đổi xong, phiên đang dùng vẫn mở; **mọi phiên khác bị đóng** và phải đăng nhập lại.
- Nếu bạn đăng nhập qua nhà cung cấp bên ngoài, mật khẩu do nơi đó quản lý nên trang này không có ô đổi mật khẩu.

## Phiên đăng nhập đang hoạt động

Mỗi dòng là một nơi tài khoản của bạn đang đăng nhập, kèm lúc bắt đầu và công ty, chi nhánh đang làm việc. **Hiện tại** là phiên bạn đang dùng. Bấm **Thu hồi** để đóng phiên khác. Thấy phiên lạ thì thu hồi, rồi đổi mật khẩu ngay.

## Khi gặp thông báo

- **Mật khẩu hiện tại không đúng**: gõ lại. Nếu quên, nhờ người quản trị gửi liên kết đặt lại.
- **Chưa rõ yêu cầu đã được xử lý hay chưa**: mất kết nối giữa chừng. Tải lại trang để xem trạng thái trước khi làm lại.`,
  },
  en: {
    title: 'My profile',
    source: `This page is yours: see your account, choose your timezone, change your password and close sessions you no longer use. Anyone signed in can open their own page, and nobody can open somebody else's.

\`\`\`mermaid
flowchart TD
  A[Open your profile] --> B{What do you need?}
  B -->|Timezone| C[Choose and save]
  B -->|Password| D[Enter the current<br>and the new one]
  D --> E[Other sessions<br>are closed]
  B -->|A session you<br>do not know| F[Revoke it]
  F --> D
  class C,E faifo-positive
\`\`\`

## Account

An administrator keeps your name, login, email and account type. Ask them for a correction.

## Timezone

Choose the timezone you work in, then select **Save timezone**.

## Change password

- Enter your current password, then a new one of **at least 8 characters**.
- The session you are using stays open; **every other session is closed** and must sign in again.
- If you sign in through an external provider, that provider manages the password and this page has no password form.

## Active sessions

Each row is a place your account is signed in, with when it started and the company and branch it works in. **Current** is the session you are using. Select **Revoke** to close another one. If you do not recognise a session, revoke it and change your password right away.

## Messages

- **The current password is incorrect**: type it again. If you forgot it, ask an administrator to send a reset link.
- **It is not clear whether the request was handled**: the connection dropped midway. Reload the page to see the current state before trying again.`,
  },
} as const
