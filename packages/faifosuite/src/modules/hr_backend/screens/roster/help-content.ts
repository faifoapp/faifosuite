import type { HrGuide } from '../shared/help.tsx'

/** The guide of the roster workspace; change it with ./routes.ts and ./panel.tsx. */
export const rosterGuide: HrGuide = {
  vi: {
    title: 'Lịch ca',
    source: `Màn này sinh lịch làm việc từng tuần của một chi nhánh từ chu kỳ ca đã gán cho nhân viên.

## Chọn tuần

Chọn **Chi nhánh** và một ngày bất kỳ trong tuần, lịch của tuần đó hiện ngay. Màn luôn hiện trọn tuần từ thứ Hai đến Chủ nhật. Giờ ca hiện theo múi giờ của ca.

## Sinh và phát hành

1. **Sinh lịch** tạo lịch nháp. Khi còn nháp, **Sinh lại** chỉ thêm ca còn thiếu, không tạo trùng.
2. Kiểm tra bảng ca.
3. **Phát hành** để nhân viên thấy lịch của mình.

## Sửa lịch đã phát hành

Chọn **Mở lại** và ghi lý do. Lịch trở về nháp và nhân viên không còn thấy các ca đó cho tới lần phát hành kế tiếp.

## Khi tuần không có ca

Nhân viên chưa được gán chu kỳ, chu kỳ chưa tới ngày hiệu lực hoặc đã hết hạn. Nút chỉ hiện khi bạn có quyền với thao tác đó.`,
  },
  en: {
    title: 'Shift roster',
    source: `This screen generates one branch's weekly schedule from the rotations assigned to its employees.

## Choose a week

Choose the **Branch** and any day of the week, and that week appears at once. The page always shows Monday to Sunday. Shift hours are in the shift's own timezone.

## Generate and publish

1. **Generate** creates a draft. While it is a draft, **Generate again** only adds missing shifts and never duplicates one.
2. Check the shifts.
3. **Publish** so employees see their schedule.

## Change a published roster

Choose **Reopen** and give a reason. The roster becomes a draft and employees stop seeing those shifts until it is published again.

## When a week has no shifts

The employees have no rotation, or it is not in effect that week. A button appears only when you may use it.`,
  },
}
