import type { Guide } from '../../import/screen.tsx'

/** The guide (Help drawer): it describes the three tabs and ./form.ts; change it with them. */
export const batchHelp: Guide = {
  vi: {
    title: 'Lô nhập lead',
    source: `Màn hình này theo dõi một lô nhập.

- **Tổng quan**: số dòng theo từng kết quả và thiết lập của lô. Bấm một con số để xem các dòng đó.
- **Các dòng**: kết quả từng dòng, lọc theo kết quả hoặc người phụ trách. Bấm một dòng để xem dữ liệu gốc và giá trị đã chuẩn hoá.
- **Hiệu quả**: hồ sơ của lô đã liên hệ, thắng và giá trị thắng, theo người phụ trách và theo nhãn.

Khi lô đang chạy, tiến độ tự cập nhật và bạn có thể rời trang.

## Dừng, chạy tiếp và hoàn tác

- **Dừng lô** giữ các dòng đã ghi. **Chạy tiếp** xử lý phần còn lại.
- **Hoàn tác lô** dùng được trong 72 giờ: hồ sơ mới chưa bị sửa được lưu trữ, nhãn do lô thêm được gỡ. Khách dùng chung và hồ sơ đã xử lý được giữ lại.

Chỉ người tạo lô mới thấy các nút này, và chỉ khi còn quyền nhập lead.

## Gắn thêm nhãn

**Gắn nhãn cho lô** thêm nhãn vào mọi hồ sơ của một lô đã xong hoặc đã dừng.`,
  },
  en: {
    title: 'Lead import batch',
    source: `This screen follows one import batch.

- **Overview**: rows by outcome, and the batch's settings. Choose a figure to see its rows.
- **Rows**: the outcome of every row, filtered by outcome or assignee. Open a row to see its original data and normalized values.
- **Performance**: the batch's records contacted and won, with their value, by assignee and by tag.

While the batch runs, progress updates by itself and you can leave the page.

## Stop, resume and undo

- **Stop batch** keeps written rows. **Resume** handles the remainder.
- **Undo batch** is available for 72 hours: untouched new records are archived and tags added by the batch are removed. Shared customers and modified records are kept.

Only the person who created the batch sees these buttons, and only while they may import leads.

## Add tags

**Tag the batch** adds tags to every record of a finished or stopped batch.`,
  },
}
