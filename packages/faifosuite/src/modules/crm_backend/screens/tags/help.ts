import type { Guide } from '../../import/screen.tsx'

/** The guide (Help drawer): it describes ./read.ts, ./form.ts and the dialogs; change it with them. */
export const tagsHelp: Guide = {
  vi: {
    title: 'Nhãn hồ sơ',
    source: `Màn hình này là danh mục nhãn gắn trên hồ sơ bán hàng.

- Mỗi dòng cho biết số hồ sơ đang mở mang nhãn, tỉ lệ thắng và số lô nhập đã dùng nhãn.
- Lọc **Gần giống nhau** để tìm nhãn trùng ý, **Không dùng 90 ngày** để dọn danh mục, **Đã lưu trữ** để xem nhãn cũ.
- Bấm một nhãn để sửa tên và màu. Người không có quyền sửa sẽ mở danh sách hồ sơ mang nhãn đó.

## Lưu trữ

Nhãn được giữ trên hồ sơ cũ nhưng không còn được gắn thêm.

## Gộp nhãn

Chọn **Gộp vào nhãn khác**, chọn nhãn đích rồi xem lại trước khi xác nhận. Hồ sơ và lô nhập chuyển sang nhãn đích, nhãn nguồn được lưu trữ.`,
  },
  en: {
    title: 'Record tags',
    source: `This screen is the catalogue of tags put on sales records.

- Each row shows how many open records carry the tag, its win rate and how many import batches used it.
- Filter by **Near duplicates** to find tags that mean the same, **Unused for 90 days** to tidy the catalogue, or **Archived** to see old tags.
- Open a tag to change its name and colour. Someone who may not edit tags opens the records that carry it.

## Archive

The tag stays on existing records but can no longer be added.

## Merge

Choose **Merge into another tag**, pick the target tag and review before confirming. Records and import batches move to the target tag; the source tag is archived.`,
  },
}
