/** The guide of the providers list and its dialog; change it with ./routes.ts and ./record.tsx. */
export const providerGuide = {
  vi: {
    title: 'Nhà cung cấp đăng nhập',
    source: `Mỗi nhà cung cấp là một nơi quản lý tài khoản bên ngoài (theo chuẩn OpenID Connect) mà nhân viên có thể dùng để đăng nhập. Nhà cung cấp đang hoạt động hiện thành một nút trên màn đăng nhập.

## Tìm và lọc

Ô tìm kiếm nhận tên, mã và địa chỉ nhà cung cấp. Danh sách chỉ hiện nhà cung cấp đang hoạt động; bật **Đã lưu trữ** trong bộ lọc để xem phần còn lại.

## Thêm nhà cung cấp

1. Chọn **Thêm nhà cung cấp**, đặt **Tên hiển thị** và **Mã**. Mã nằm trong địa chỉ nhận kết quả nên hãy chọn một lần và giữ nguyên.
2. Lấy **Địa chỉ nhà cung cấp (Issuer)** và **Mã ứng dụng (Client ID)** từ trang quản trị của họ.
3. Để trống **Địa chỉ nhận kết quả** để dùng địa chỉ của trang này. Sau khi tạo, mở lại nhà cung cấp, sao chép địa chỉ đó và khai báo y nguyên phía nhà cung cấp.
4. Nếu ứng dụng có mật khẩu bí mật, chọn cách gửi và nhập **tên biến môi trường** đang giữ mật khẩu đó. Không nhập chính mật khẩu vào ô này.

## Ai được vào

- **Cho phép người dùng tự liên kết**: người đã có tài khoản tự gắn thêm cách đăng nhập này từ hồ sơ của mình.
- **Tự tạo tài khoản**: người đăng nhập lần đầu được tạo tài khoản trong **Công ty mặc định** với **Vai trò mặc định**. Bắt buộc chọn công ty. Chỉ bật khi mọi người phía nhà cung cấp đều được phép vào.
- Khi tắt, quản trị viên liên kết từng người ở màn **Danh tính ngoài**.

## Lưu trữ và khôi phục

**Lưu trữ** gỡ nút khỏi màn đăng nhập và chặn đăng nhập mới qua nhà cung cấp này. Các liên kết được giữ lại và dùng được ngay sau khi **Khôi phục**. Trước khi lưu trữ, hãy bảo đảm mọi người còn cách đăng nhập khác.`,
  },
  en: {
    title: 'Sign-in providers',
    source: `Each provider is an outside place that manages accounts (through OpenID Connect) and that staff can sign in with. An active provider shows as a button on the sign-in screen.

## Search and filter

Search takes the name, code and provider address. The list shows active providers only; turn on **Archived** in the filters to see the rest.

## Add a provider

1. Choose **Add provider** and give it a **Display name** and a **Code**. The code is part of the return address, so choose it once and keep it.
2. Copy the **Provider address (Issuer)** and **Client ID** from the provider's own console.
3. Leave the **Return address** empty to use this site's. After creating, open the provider again, copy that address and register it unchanged with the provider.
4. If the application has a secret, choose how it is sent and enter the **name of the environment variable** that holds it. Never type the secret itself here.

## Who may come in

- **Let people link it themselves**: someone who already has an account adds this way of signing in from their own profile.
- **Create accounts automatically**: a first sign-in creates an account in the **Default company** with the **Default role**. A company is required. Turn it on only when everyone at the provider may come in.
- When it is off, an administrator links each person on the **External identities** screen.

## Archive and restore

**Archive** removes the button from the sign-in screen and stops new sign-ins through this provider. Links are kept and work again right after **Restore**. Before archiving, make sure everyone still has another way to sign in.`,
  },
} as const
