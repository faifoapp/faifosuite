import type { HrGuide } from '../../../hr_backend/screens/shared/help.tsx'

/** The guide of the monthly attendance workspace; change it with ./routes.ts and ./panel.tsx. */
export const periodGuide: HrGuide = {
  vi: {
    title: 'Bảng công tháng',
    source: `Màn này đối chiếu ca đã phát hành với giờ chấm công thực tế của từng nhân viên trong một tháng.

## Chọn tháng

Chọn **Tháng**, bảng công của tháng đó hiện ngay. Tháng bắt đầu và kết thúc theo múi giờ của chính sách chấm công, ghi dưới tiêu đề bảng.

## Đọc bảng

- **Kế hoạch**, **Thực tế** và **Tăng ca duyệt** tính bằng phút.
- **Ngoại lệ** đánh dấu ngày có ca nhưng không có lượt chấm công và không có nghỉ phép đã duyệt.

Khi kỳ đang mở, bảng được tính lại mỗi lần xem.

## Chốt kỳ

**Chốt kỳ** khóa bảng công. Sau đó nhân viên không chấm công được trong tháng này. Hệ thống từ chối và ghi rõ lý do khi:

- còn người chưa ra ca;
- còn ngày có ngoại lệ;
- còn yêu cầu sửa công hoặc tăng ca chưa xử lý;
- người khác vừa thay đổi kỳ này. Bảng sẽ hiện trạng thái mới để bạn xem lại.

## Mở lại

Chọn **Mở lại** và ghi lý do để sửa một kỳ đã khóa.

## Xuất CSV

**Xuất CSV** tải bảng công của tháng đang xem, gồm cả phút đi muộn, về sớm và nghỉ phép. Nút chỉ hiện khi bạn có quyền với thao tác đó.`,
  },
  en: {
    title: 'Monthly attendance',
    source: `This screen compares each employee's published shifts with the hours they clocked in one month.

## Choose a month

Choose the **Month** and its sheet appears at once. A month starts and ends in the attendance policy's timezone, shown under the sheet's title.

## Read the sheet

- **Planned**, **Worked** and **Approved overtime** are in minutes.
- **Exception** marks a day with a shift but no attendance and no approved leave.

While the period is open, the sheet is computed again each time you view it.

## Close the period

**Close period** locks the sheet. Employees can no longer clock in or out in that month. It is refused, with the reason, when:

- someone has not clocked out;
- a day still has an exception;
- a correction or overtime request is pending;
- someone else has just changed the period. The sheet then shows the new state for you to review.

## Reopen

Choose **Reopen** and give a reason to change a locked period.

## Export CSV

**Export CSV** downloads the month you are viewing, including late, early and leave minutes. A button appears only when you may use it.`,
  },
}
