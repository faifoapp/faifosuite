import { guideDrawer } from '../components/guide.tsx'

// The BOM list guide. It describes ./props.ts and ../../search.ts; change it with them.
export const BomListHelp = guideDrawer('manufacturing-bom-list-help', {
  vi: {
    title: 'Định mức nguyên liệu',
    source: `Mỗi dòng là một **phiên bản định mức**: mã, thành phẩm, số lượng làm ra và trạng thái. Bấm vào dòng để mở trang định mức.

## Trạng thái

- **Nháp**: đang soạn, còn sửa được.
- **Chờ duyệt**: đã gửi, đợi người có quyền duyệt.
- **Đang dùng**: lệnh sản xuất mới lấy theo phiên bản này.
- **Lưu trữ**: không còn dùng cho lệnh mới, vẫn xem lại được.

## Tìm và tạo

Tìm theo mã hoặc thành phẩm; lọc và nhóm ở thanh tìm kiếm. Nút tạo chỉ hiện với người có quyền sửa định mức.`,
  },
  en: {
    title: 'Bills of materials',
    source: `Each row is one **version of a bill of materials**: its code, product, quantity made and state. Follow a row to open its page.

## States

- **Draft**: being written and still editable.
- **In review**: sent, waiting for someone who may approve it.
- **In use**: new production orders use this version.
- **Archived**: no longer used for new orders, still readable.

## Search and create

Search by code or product; filter and group from the search bar. The create button shows only for people who may edit bills of materials.`,
  },
})
