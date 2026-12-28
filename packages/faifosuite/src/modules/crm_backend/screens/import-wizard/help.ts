import type { Guide } from '../../import/screen.tsx'

/** The guide (Help drawer): it describes ./form.ts and the four steps; change it with them. */
export const wizardHelp: Guide = {
  vi: {
    title: 'Nhập lead mới',
    source: `Bốn bước đưa một file khách hàng thành hồ sơ bán hàng. **Chưa có hồ sơ nào được tạo trước khi bạn bấm Bắt đầu nhập.**

1. **Tải lên**: chọn file CSV, TSV, XLSX (tối đa 10 MB, 20.000 dòng) hoặc dán bảng tính. Dữ liệu được lưu thành bản nháp, bạn có thể mở lại từ danh sách lô nhập.
2. **Ghép cột và nhãn**: ghép họ tên và điện thoại hoặc email. Giá trị nhãn trong file được ghép vào danh mục, tạo mới (nếu bạn có quyền) hoặc bỏ qua. File nhiều trang tính cho chọn trang cần đọc.
3. **Quy tắc nhập**: chọn loại hồ sơ, nguồn, cách phân công, cách xử lý khách đã có hồ sơ mở, nhãn cho cả lô và việc liên hệ đầu tiên.
4. **Kiểm tra**: xem kết quả dự kiến của từng dòng và cách chia việc.

## Dòng lỗi

Dòng lỗi được bỏ qua và có thể tải về để sửa rồi nhập lại. Kết quả được đối chiếu lại khi lô chạy, nên có thể khác một chút so với bước kiểm tra.`,
  },
  en: {
    title: 'New lead import',
    source: `Four steps turn a customer file into sales records. **No record is created before you choose Start import.**

1. **Upload**: choose a CSV, TSV or XLSX file (up to 10 MB and 20,000 rows) or paste spreadsheet cells. The data is saved as a draft you can reopen from the batch list.
2. **Map columns and tags**: map name and phone or email. Tag values in the file are matched to the catalogue, created (if you may) or ignored. A file with several worksheets lets you choose the one to read.
3. **Import rules**: choose the record type, source, assignment, what to do with customers who have an open record, tags for the batch and the first contact task.
4. **Review**: see the planned outcome of every row and how the work is shared.

## Invalid rows

Invalid rows are skipped and can be downloaded, corrected and imported again. Matches are checked again when the batch runs, so results can differ slightly from the review.`,
  },
}
