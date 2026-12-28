import { guideDrawer } from '../components/guide.tsx'

// The operation list guide. It describes ./props.ts and ../../search.ts; change it with them.
export const WorkListHelp = guideDrawer('manufacturing-work-list-help', {
  vi: {
    title: 'Công đoạn',
    source: `Hàng đợi của xưởng: mỗi dòng là một **công đoạn** của một lệnh, cùng khu sản xuất, người làm và số phút dự kiến. Việc đang mở đứng đầu theo thứ tự xưởng cần làm.

## Làm việc với công đoạn

- Bấm vào dòng để mở trang công đoạn. Các thao tác ở đó hiện theo quyền của bạn.
- **Chưa giao** nghĩa là công đoạn chưa có người làm.
- Tìm theo lệnh; lọc hoặc nhóm theo khu, người làm và trạng thái ở thanh tìm kiếm.

Công đoạn xuất hiện khi xác nhận lệnh có định mức kèm công đoạn.`,
  },
  en: {
    title: 'Operations',
    source: `The floor queue: each row is one **operation** of an order, with its work center, operator and expected minutes. Open work comes first, in the order the floor takes it.

## Working with operations

- Follow a row to open its operation. The actions there depend on what you may do.
- **Unassigned** means nobody has the operation yet.
- Search by order; filter or group by work center, operator and state from the search bar.

Operations appear when an order whose bill of materials has operations is confirmed.`,
  },
})

// The operation page guide. It describes ./record.tsx and the route's commands; change it with them.
export const WorkOrderHelp = guideDrawer('manufacturing-work-order-help', {
  vi: {
    title: 'Một công đoạn',
    source: `Trang này chạy một **công đoạn** của lệnh. Nút và biểu mẫu hiện theo trạng thái công đoạn và quyền của bạn.

## Làm công đoạn

- **Bắt đầu** ghi giờ chạy. **Tạm dừng** hỏi số phút của lượt vừa làm, rồi **Tiếp tục** mở lượt mới.
- **Hoàn tất** cần số phút thực tế. Hao hụt và ghi chú có thể để trống.
- Đổi người khi công đoạn đang chạy cũng hỏi số phút của người trước.

## Nhập kho thành phẩm

Biểu mẫu này chỉ có ở công đoạn cuối của lệnh. Nếu định mức yêu cầu cân, nhập thêm khối lượng.

Mỗi biểu mẫu lưu riêng, nên phần đang gõ ở biểu mẫu khác được giữ lại. Nếu người khác vừa đổi công đoạn, hệ thống báo và tải số liệu mới; bạn xem lại rồi gửi lần nữa.`,
  },
  en: {
    title: 'An operation',
    source: `This page runs one **operation** of an order. Its buttons and forms follow the state of the operation and what you may do.

## Running it

- **Start** records the time. **Pause** asks for the minutes of the run just made, and **Resume** opens a new run.
- **Finish** needs the actual minutes. Loss and note may stay empty.
- Changing the operator while it runs also asks for the minutes of the one before.

## Booking finished goods

This form is only on the last operation of the order. When the bill of materials asks for weighing, enter the weight too.

Each form saves by itself, so what you are typing in another is kept. When someone else has just changed the operation you are told and the new figures are read; check them and submit again.`,
  },
})
