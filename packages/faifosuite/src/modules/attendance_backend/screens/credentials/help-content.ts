import type { HrGuide } from '../../../hr_backend/screens/shared/help.tsx'

/** The guide of the credential workflows; change it with ./routes.ts and ./shell.tsx. */
export const credentialsGuide: HrGuide = {
  vi: {
    title: 'Kiosk và mã chấm công',
    source: `Màn này cấp mã cho máy chấm công dùng chung và cho từng nhân viên.

## Cấp kiosk

Đặt tên cho máy rồi chọn **Cấp kiosk**. Kiosk thuộc chi nhánh đang làm việc, ghi ngay trong hộp thoại. Mã bí mật nằm ở phần cuối địa chỉ của kiosk: \`/attendance/kiosk/<mã>\`. Mở địa chỉ đó trên máy chấm công; máy không cần đăng nhập.

## Đặt PIN

Chọn nhân viên và nhập PIN mới. PIN cũ hết hiệu lực. Nhân viên dùng mã nhân viên cùng PIN trên kiosk.

## Cấp lại QR

Chọn nhân viên rồi chọn **Cấp QR**. QR cũ hết hiệu lực ngay khi cấp mã mới.

## Mã chỉ hiện một lần

Mã kiosk và mã QR chỉ hiện ngay sau khi cấp. Hãy lưu trước khi đóng, vì hệ thống không đọc lại được. Nếu làm mất, hãy cấp mã mới.

Gửi lại một biểu mẫu đã xử lý sẽ bị từ chối. Đóng hộp thoại rồi mở lại để tạo yêu cầu mới.`,
  },
  en: {
    title: 'Kiosks and credentials',
    source: `This screen issues codes for shared attendance devices and for individual employees.

## Issue a kiosk

Name the device, then choose **Issue kiosk**. The kiosk belongs to the active branch, shown in the dialog. Its secret is the last part of the kiosk's address: \`/attendance/kiosk/<code>\`. Open that address on the device; it needs no sign-in.

## Set a PIN

Choose the employee and enter the new PIN. The old one stops working. Employees use their employee code with the PIN on a kiosk.

## Reissue a QR code

Choose the employee, then **Issue QR**. The old code stops working as soon as the new one is issued.

## Codes are shown once

A kiosk or QR code appears only right after it is issued. Save it before closing, because it cannot be read again. If it is lost, issue a new one.

Sending a form that was already processed is refused. Close the dialog and open it again to make a new request.`,
  },
}
