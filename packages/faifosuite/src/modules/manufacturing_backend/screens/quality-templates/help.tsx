import { guideDrawer } from '../components/guide.tsx'

// The quality template list guide. It describes ./props.ts and ../../search.ts; change it with them.
export const QualityTemplateListHelp = guideDrawer('manufacturing-quality-template-list-help', {
  vi: {
    title: 'Mẫu kiểm chất lượng',
    source: `Mỗi **mẫu kiểm** liệt kê các chỉ tiêu cần kiểm cho lô của một thành phẩm. Bấm vào dòng để xem hoặc sửa chỉ tiêu.

- Mẫu **Đang dùng** áp dụng cho các lô nhập kho sau khi lưu.
- Sản phẩm chưa có mẫu vẫn được kiểm pH và cảm quan theo định mức.
- Nút tạo chỉ hiện với người có quyền cấu hình mẫu kiểm.`,
  },
  en: {
    title: 'Quality templates',
    source: `Each **template** lists the criteria checked on the lots of one finished product. Follow a row to read or edit them.

- A template **in use** applies to lots received after it was saved.
- A product without one is still checked for pH and sensory by its bill of materials.
- The create button shows only for people who may configure templates.`,
  },
})

// The template page guide. It describes ./record.tsx; change it with it.
export const QualityTemplateHelp = guideDrawer('manufacturing-quality-template-help', {
  vi: {
    title: 'Một mẫu kiểm',
    source: `Mẫu kiểm nói một lô thành phẩm được kiểm những gì.

## Điền mẫu

- **Thành phẩm**: lô nhập kho sau đó của sản phẩm này được kiểm theo mẫu.
- **Đang dùng**: bỏ chọn để lưu trữ mẫu.
- **Chỉ tiêu**: thêm, xóa hoặc kéo để đổi thứ tự dòng. Chỉ tiêu khoảng đo cần ít nhất một cận.
- Lô chỉ đạt khi mọi chỉ tiêu **bắt buộc** đều đạt.

Nếu người khác đã sửa mẫu sau khi bạn mở, lần lưu của bạn bị từ chối và phần đang gõ được giữ lại để xem lại. Không có quyền cấu hình thì bạn chỉ đọc được mẫu.`,
  },
  en: {
    title: 'A quality template',
    source: `A template says what a finished lot is checked for.

## Filling it in

- **Product**: lots of this product received from then on are checked with the template.
- **In use**: clear it to archive the template.
- **Criteria**: add, remove or drag rows into order. A measured range needs at least one limit.
- A lot passes only when every **required** criterion does.

When someone else has changed the template since you opened it, your save is refused and what you typed is kept for you to check. Without the right to configure you can only read it.`,
  },
})
