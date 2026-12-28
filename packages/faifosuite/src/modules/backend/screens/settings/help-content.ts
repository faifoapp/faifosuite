/** The guide of the settings page; change it with ./read.ts and ./shell.tsx. */
export const settingsGuide = {
  vi: {
    title: 'Hướng dẫn trang Cấu hình',
    source: `## Tìm đúng cấu hình
Mỗi khối là một phân hệ: biểu tượng và tên của phân hệ, rồi các màn cấu hình của nó. **Kinh doanh** gồm cấu hình của các phân hệ bán hàng và chăm sóc; **Tổ chức & hệ thống** gồm người dùng, phân quyền, công ty và dữ liệu dùng chung. **Bảng giá** nằm trong khối **Bán hàng** khi có phân hệ này; không có thì ở **Tổ chức & hệ thống**.

Gõ vào **Tìm cấu hình** để lọc ngay, không cần dấu: gõ tên một mục để giữ mục đó, gõ tên phân hệ để giữ cả khối. **Esc** xóa ô tìm.

## Vì sao không thấy một phân hệ
Trang chỉ hiện những màn bạn được phép mở. Thiếu một khối hoặc một mục nghĩa là tài khoản chưa có quyền cấu hình phân hệ đó; quản trị viên cấp quyền trong **Người dùng & phân quyền**.

## Quay lại
Biểu tượng bánh răng cuối thanh ứng dụng luôn mở trang này và sáng khi bạn đang ở một màn cấu hình.`,
  },
  en: {
    title: 'Settings guide',
    source: `## Find the right setting
Each block is one module: its icon and name, then its configuration screens. **Business** holds the sales and care modules' configuration; **Organisation & system** holds users, access, companies and shared data. **Pricelists** sit in the **Sales** block when that module is here, and otherwise under **Organisation & system**.

Type in **Search settings** to filter at once, accents optional: a screen's name keeps that screen, a module's name keeps its whole block. **Esc** clears the search.

## Why a module is missing
The page shows only the screens you may open. A missing block or entry means your account has no configuration access to that module; an administrator grants it in **Users & access**.

## Getting back
The gear at the bottom of the app rail always opens this page and is lit while a configuration screen is open.`,
  },
}
