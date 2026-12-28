import type { HrGuide } from '../shared/help.tsx'

/** The guide of the employees list and its dialog; change it with ./routes.ts and ./record.tsx. */
export const employeeGuide: HrGuide = {
  vi: {
    title: 'Nhân viên',
    source: `Màn này giữ hồ sơ nhân sự: mã, tên, chi nhánh làm việc, múi giờ, ngày vào và ngày nghỉ. Lịch ca, chấm công và nghỉ phép đều dựa vào hồ sơ này.

## Tìm và lọc

Ô tìm kiếm nhận mã, tên, chi nhánh và múi giờ. Bộ lọc, nhóm và thứ tự sắp xếp nằm trên địa chỉ trang, nên có thể gửi liên kết hoặc lưu thành bộ lọc yêu thích. Danh sách chỉ hiện người đang làm việc; mở bộ lọc **Đã lưu trữ** để xem người đã nghỉ.

## Thêm nhân viên

1. Chọn **Thêm nhân viên**.
2. Nhập **Mã**, **Tên**, **Chi nhánh** và **Ngày vào làm**. Mã được viết hoa và không trùng trong công ty.
3. Liên kết **Tài khoản đăng nhập** nếu người này cần tự xem lịch, chấm công hoặc xin nghỉ. Mỗi tài khoản chỉ gắn với một nhân viên.
4. Chọn **Tạo nhân viên**.

## Sửa hồ sơ

Bấm vào một dòng để mở hồ sơ. **Tên** thuộc hồ sơ đối tác nên được sửa ở màn Đối tác. Người chỉ có quyền xem mở được hồ sơ nhưng không thấy nút lưu.

## Lưu trữ và khôi phục

**Lưu trữ** ẩn nhân viên khỏi danh sách đang làm việc; lịch ca, công và đơn nghỉ cũ vẫn còn. Mở lại hồ sơ đã lưu trữ rồi chọn **Khôi phục** để đưa người đó trở lại.`,
  },
  en: {
    title: 'Employees',
    source: `This screen keeps the people records: code, name, home branch, timezone, start date and end date. Rosters, attendance and leave all read them.

## Search and filter

The search box takes a code, a name, a branch or a timezone. Filters, groups and sorting live in the page address, so you can share a link or save a favourite. The list shows people who are working; turn on the **Archived** filter to see those who left.

## Add an employee

1. Choose **Add employee**.
2. Enter the **Code**, **Name**, **Branch** and **Start date**. Codes are stored in capitals and are unique in the company.
3. Link a **Login account** when the person should see their roster, clock in or request leave. An account belongs to one employee.
4. Choose **Create employee**.

## Edit a record

Select a row to open the record. The **Name** belongs to the partner record, so it is changed on the Partners screen. Someone who may only view opens the record without a save button.

## Archive and restore

**Archive** hides the employee from the working list; past shifts, attendance and leave stay. Open an archived record and choose **Restore** to bring the person back.`,
  },
}
