import type { Guide } from '../../import/screen.tsx'

/** The guide (Help drawer): it describes ./read.ts and ./form.ts; change it with them. */
export const taggedHelp: Guide = {
  vi: {
    title: 'Hồ sơ theo nhãn và lô nhập',
    source: `Màn hình này liệt kê hồ sơ bán hàng bạn được xem, theo nhãn hoặc theo lô nhập.

- Lọc theo một nhãn, hoặc chọn **Chưa có nhãn** để tìm hồ sơ chưa phân loại.
- Mở từ một lô nhập, danh sách chỉ gồm hồ sơ của lô đó. Bấm **Xem mọi hồ sơ** để bỏ giới hạn này.
- Bấm một dòng để mở hồ sơ.

## Gắn hoặc gỡ nhãn cho nhiều hồ sơ

1. Đánh dấu các hồ sơ trên trang. Thanh thao tác hiện ra thay cho ô tìm kiếm.
2. Chọn **Gắn nhãn** hoặc **Gỡ nhãn**, rồi chọn nhãn trong hộp thoại.

Nhãn khác trên hồ sơ không đổi. Quyền được kiểm tra lại cho từng hồ sơ: nếu chỉ một phần được cập nhật, thông báo cho biết số hồ sơ đã đổi và lý do phần còn lại giữ nguyên. Đổi từ khoá, bộ lọc hoặc trang sẽ bỏ đánh dấu.`,
  },
  en: {
    title: 'Records by tag and import batch',
    source: `This screen lists the sales records you may see, by tag or by import batch.

- Filter by one tag, or choose **Untagged** to find records nobody has classified.
- Opened from an import batch, the list holds that batch's records only. Choose **View all records** to lift the limit.
- Open a record by its row.

## Tag several records at once

1. Check the records on the page. The action bar takes the search box's place.
2. Choose **Add tag** or **Remove tag**, then the tag in the dialog.

Other tags on a record are preserved. Permissions are checked again for every record: if only some were updated, a notice says how many changed and why the rest did not. Changing the search, a filter or the page clears the selection.`,
  },
}
