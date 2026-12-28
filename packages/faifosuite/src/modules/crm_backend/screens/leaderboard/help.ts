import type { Guide } from '../../import/screen.tsx'

/** The guide (Help drawer): it describes ./read.ts and ./routes.ts; change it with them. */
export const leaderboardHelp: Guide = {
  vi: {
    title: 'Bảng xếp hạng',
    source: `Màn hình này xếp hạng nhân viên bán hàng theo điểm, cao nhất trước.

- **Thành công** và **Thất bại** là số hồ sơ đã kết thúc của từng người; **Đang phụ trách** là số hồ sơ được giao; **Hoạt động đã xong** là số việc đã hoàn tất.
- Ô tìm kiếm lọc theo tên. Hạng vẫn là hạng trong cả bảng, không phải trong kết quả tìm.
- Bấm một dòng để mở trang của nhân viên, nếu bạn có quyền xem người dùng.

## Tính lại

Số liệu không tự đổi theo từng hồ sơ: cột thời gian cho biết lần tính gần nhất. Bấm **Tính lại** để dựng lại bảng từ pipeline hiện tại. Nút chỉ hiện với người có quyền tính lại.`,
  },
  en: {
    title: 'Leaderboard',
    source: `This screen ranks sales people by points, highest first.

- **Won** and **Lost** count each person's closed records; **Assigned** counts the records given to them; **Activities done** counts finished tasks.
- The search box filters by name. The rank stays the rank in the whole table, not in the search results.
- Open a row to see that person's page, if you may view users.

## Recalculate

The figures do not follow each record as it changes: the time column shows when they were last calculated. Choose **Recalculate** to rebuild the table from the current pipeline. The button shows only for people who may recalculate.`,
  },
}
