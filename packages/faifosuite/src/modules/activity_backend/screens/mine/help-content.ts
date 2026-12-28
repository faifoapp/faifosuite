/** The guide of my activities and their dialog; change it with ./routes.ts and ./record.tsx. */
export const activityGuide = {
  vi: {
    title: 'Hoạt động của tôi',
    source: `Danh sách gồm những việc được giao cho bạn từ khách hàng, đơn hàng và các bản ghi khác. Việc có hạn sớm nhất nằm trên cùng. Trạng thái **Quá hạn** và **Hôm nay** tính theo múi giờ công ty.

## Tìm và lọc

Ô tìm kiếm nhận tên việc, ghi chú, loại hoạt động và tên bản ghi. Chọn **Tất cả** để xem thêm việc đã hoàn tất hoặc đã hủy.

## Xử lý một việc

1. Bấm vào một dòng để xem chi tiết. **Mở bản ghi** đưa bạn tới bản ghi liên quan.
2. Làm xong thì ghi kết quả vào **Phản hồi** rồi chọn **Hoàn tất**. Phản hồi được lưu vào lịch sử trao đổi của bản ghi.
3. Cần thêm thời gian thì chọn **Đổi hạn** và nhập ngày mới.
4. Không còn cần làm thì chọn **Hủy hoạt động**. Việc đã hủy không mở lại được.

Một số loại hoạt động tự tạo việc tiếp theo khi hoàn tất; việc mới sẽ xuất hiện trong danh sách của người được giao.

## Giao việc mới

Mở bản ghi cần theo dõi và lên lịch hoạt động ở đó. Màn này chỉ dùng để xem và xử lý.`,
  },
  en: {
    title: 'My activities',
    source: `The list holds the work assigned to you from customers, orders and other records. The earliest due date comes first. **Overdue** and **Today** follow the company's time zone.

## Search and filter

Search takes the activity, its note, its type and the record's name. Choose **All** to include completed and cancelled work.

## Handle one activity

1. Click a row for its details. **Open record** takes you to the record it belongs to.
2. When it is done, write the outcome in **Feedback** and choose **Complete**. The feedback is kept in the record's conversation.
3. If you need more time, choose **Reschedule** and enter a new date.
4. If it is no longer needed, choose **Cancel activity**. Cancelled work cannot be reopened.

Some activity types create the next one when completed; it appears in the list of whoever it is assigned to.

## Assign new work

Open the record you want to follow up on and schedule the activity there. This screen is for reading and handling them.`,
  },
}
