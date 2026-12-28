import type { HrGuide } from '../shared/help.tsx'

/** The guide of the leave approvals list and its dialog; change it with ./routes.ts and ./record.tsx. */
export const leaveGuide: HrGuide = {
  vi: {
    title: 'Duyệt nghỉ phép',
    source: `Nhân viên gửi đơn nghỉ từ màn **Công việc của tôi**. Mọi đơn hiện ở đây, kèm ngày nghỉ, số ngày và lý do.

## Tìm đơn cần duyệt

Chọn bộ lọc **Chờ duyệt** trên thanh tìm kiếm. Có thể nhóm theo trạng thái, nhân viên hoặc loại nghỉ; địa chỉ trang giữ nguyên lựa chọn khi gửi liên kết.

## Duyệt hoặc từ chối

1. Bấm vào đơn để mở chi tiết.
2. Ghi chú nếu cần.
3. Chọn **Duyệt**, hoặc **Từ chối** rồi xác nhận.

Đơn đã duyệt hoặc đã từ chối không đổi được nữa và không còn nút quyết định. Người chỉ có quyền xem cũng không thấy các nút này.

## Khi không duyệt được

Thông báo **Số dư nghỉ phép không đủ** nghĩa là số ngày xin, cộng các đơn đã duyệt cùng loại trong năm, vượt số ngày được cấp. Đơn vẫn ở trạng thái chờ duyệt.`,
  },
  en: {
    title: 'Leave approvals',
    source: `Employees request leave from **My work**. Every request appears here with its dates, number of days and reason.

## Find requests to decide

Choose the **Requested** filter in the search bar. You can group by status, employee or leave type; the page address keeps your choice when you share it.

## Approve or reject

1. Select a request to open it.
2. Add a note if needed.
3. Choose **Approve**, or **Reject** and confirm.

An approved or rejected request can no longer change, so it shows no decision buttons. Someone who may only view does not see them either.

## When a request cannot be approved

**There is not enough leave balance** means the requested days, plus approved requests of the same type this year, exceed the days allocated. The request stays waiting.`,
  },
}
