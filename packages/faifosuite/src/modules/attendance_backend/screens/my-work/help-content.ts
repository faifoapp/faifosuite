import type { HrGuide } from '../../../hr_backend/screens/shared/help.tsx'

/** The guide of the employee's own page; change it with ./routes.ts and ./panel.tsx. */
export const myWorkGuide: HrGuide = {
  vi: {
    title: 'Công việc của tôi',
    source: `Màn này chỉ hiện dữ liệu của chính bạn: trạng thái chấm công, lịch ca, lượt chấm công và đơn nghỉ phép.

## Chấm công

Chọn **Vào ca** khi bắt đầu và **Ra ca** khi kết thúc. Nhãn cạnh nút cho biết bạn đang trong ca hay chưa. Nếu trạng thái đã đổi ở máy khác, hệ thống từ chối và hiện trạng thái mới. Kỳ công đã khóa thì không chấm công được.

## Lịch ca và lịch sử

- **Lịch ca** gồm các ca đã phát hành trong tháng này, theo múi giờ của ca.
- **Lịch sử chấm công** gồm các lượt trong tháng này, lượt mới nhất ở trên, theo múi giờ của bạn.

## Xin nghỉ phép

1. Chọn **Gửi yêu cầu**.
2. Nhập mã **Loại phép** do quản lý cung cấp, rồi chọn ngày. **Buổi sáng** hoặc **Buổi chiều** chỉ dùng khi nghỉ trong một ngày.
3. Gửi. Yêu cầu nằm ở trạng thái **Chờ duyệt** cho tới khi quản lý xử lý.

Yêu cầu trùng ngày với một đơn đang chờ hoặc đã duyệt sẽ bị từ chối.

## Khi chưa có hồ sơ

Nếu màn báo chưa liên kết nhân viên, hãy nhờ quản lý nhân sự gắn tài khoản của bạn vào hồ sơ nhân viên.`,
  },
  en: {
    title: 'My work',
    source: `This screen shows only your own records: clock status, shifts, attendance and leave requests.

## Clock in and out

Choose **Clock in** when you start and **Clock out** when you finish. The label beside the button says whether you are on the clock. If that changed on another device, the action is refused and the new status appears. You cannot clock in or out in a locked period.

## Shifts and history

- **Shift schedule** lists this month's published shifts, in the shift's timezone.
- **Attendance history** lists this month's records, newest first, in your timezone.

## Request leave

1. Choose **Request leave**.
2. Enter the **Leave type** code your manager gave you, then the dates. **Morning** and **Afternoon** apply only to a single day.
3. Send it. The request stays **Requested** until a manager decides.

A request that overlaps one still pending or already approved is refused.

## Without a profile

If the screen says no employee is linked, ask a people manager to link your account to your employee record.`,
  },
}
