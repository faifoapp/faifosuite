import type { Guide } from '../../import/screen.tsx'

/** The guide (Help drawer): it describes ./read.ts and the wizard; change it with them. */
export const batchesHelp: Guide = {
  vi: {
    title: 'Nhập lead',
    source: `Màn hình này liệt kê các lô nhập lead, mới nhất trước.

- **Nhập lead mới** nhận file CSV, TSV, XLSX hoặc dữ liệu dán từ bảng tính.
- Tìm theo tên lô, lọc theo trạng thái. Từ khoá và bộ lọc được giữ trên địa chỉ trang.
- Bấm một lô để mở. **Bản nháp** và **Sẵn sàng** mở lại đúng bước đang chuẩn bị; các lô khác mở kết quả.

## Trạng thái

- **Đang chạy**: lô được xử lý ở nền, bạn có thể rời trang.
- **Hoàn tất, có dòng lỗi**: phần còn lại đã nhập, các dòng lỗi có thể tải về để sửa.
- **Đã dừng**: các dòng đã ghi được giữ, mở lô để chạy tiếp.
- **Đã hoàn tác**: hồ sơ mới chưa ai xử lý đã được lưu trữ.`,
  },
  en: {
    title: 'Lead imports',
    source: `This screen lists lead import batches, newest first.

- **New lead import** accepts a CSV, TSV or XLSX file, or cells pasted from a spreadsheet.
- Search by batch name and filter by status. The query stays in the page's address.
- Open a batch by its row. **Draft** and **Ready** reopen the step being prepared; the others open their results.

## Statuses

- **Running**: the batch is processed in the background; you can leave the page.
- **Completed with errors**: the rest was imported; the invalid rows can be downloaded for correction.
- **Stopped**: written rows are kept; open the batch to resume it.
- **Undone**: new records nobody had worked on were archived.`,
  },
}
