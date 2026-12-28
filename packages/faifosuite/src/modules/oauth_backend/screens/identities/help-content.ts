/** The guide of the identities list and its dialog; change it with ./routes.ts and ./record.tsx. */
export const identityGuide = {
  vi: {
    title: 'Danh tính ngoài',
    source: `Mỗi dòng nối một người dùng trong hệ thống với tài khoản của họ tại một nhà cung cấp đăng nhập. Có liên kết này, họ đăng nhập được bằng nút của nhà cung cấp đó.

## Tìm và lọc

Ô tìm kiếm nhận tên người dùng, nhà cung cấp, mã tại nhà cung cấp và email. Bộ lọc **Chưa đăng nhập** tìm những liên kết đã tạo mà chưa ai dùng. Khi mở từ hồ sơ một người hoặc từ một nhà cung cấp, danh sách chỉ hiện phần của họ; chọn **Xem tất cả** để bỏ giới hạn đó.

## Liên kết một người

1. Chọn **Liên kết danh tính**.
2. Chọn **Nhà cung cấp** và **Người dùng**.
3. Nhập **Mã người dùng tại nhà cung cấp (Subject)** đúng như trang quản trị của họ hiển thị. Đây là giá trị quyết định ai đăng nhập được, không phải email.
4. Email, tên hồ sơ và tên đăng nhập chỉ để nhận biết, có thể bỏ trống.

Một mã chỉ gắn với một người. Hãy kiểm tra kỹ: gắn nhầm mã nghĩa là người khác đăng nhập vào tài khoản này.

## Gỡ liên kết

Mở một dòng rồi chọn **Gỡ liên kết**. Người đó không đăng nhập được bằng tài khoản ngoài này nữa. Hệ thống từ chối nếu đây là cách đăng nhập duy nhất của họ; khi đó hãy đặt mật khẩu hoặc liên kết một tài khoản khác trước.`,
  },
  en: {
    title: 'External identities',
    source: `Each row ties a person in this system to their account at a sign-in provider. With that link they can sign in with the provider's button.

## Search and filter

Search takes the person's name, the provider, the ID at the provider and the email. The **Never signed in** filter finds links nobody has used yet. Opened from a person or a provider, the list shows only theirs; choose **Show all** to lift that limit.

## Link a person

1. Choose **Link identity**.
2. Choose the **Provider** and the **User**.
3. Enter the **User ID at the provider (Subject)** exactly as the provider's console shows it. This value decides who may sign in, not the email.
4. Email, profile name and username only help recognise the account and may stay empty.

One ID belongs to one person. Check it carefully: linking the wrong ID lets someone else sign in to this account.

## Remove a link

Open a row and choose **Unlink**. The person can no longer sign in with that outside account. The system refuses when it is their only way to sign in; set a password or link another account first.`,
  },
} as const
