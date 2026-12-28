import { guideDrawer } from '../components/guide.tsx'

// The consumption report guide. It describes ./props.ts and manufacturing.consumptionVariance; change it with them.
export const ConsumptionHelp = guideDrawer('manufacturing-consumption-help', {
  vi: {
    title: 'Tiêu hao so định mức',
    source: `Báo cáo so nguyên liệu **đã dùng** với số định mức yêu cầu, cho các lệnh đang làm hoặc đã xong. Mỗi dòng là một nguyên liệu của một lệnh.

- **Chênh lệch** = đã dùng − theo định mức; dấu **+** là dùng vượt. Phần trăm tính trên số theo định mức.
- Dòng vượt nhiều nhất đứng đầu. Lọc theo **Vượt**, **Đúng** hoặc **Dưới định mức** ở thanh tìm kiếm.
- Bấm vào dòng để mở lệnh và xem tiêu hao đã ghi.`,
  },
  en: {
    title: 'Use against BOM',
    source: `The report compares the materials **used** with what the bill of materials asks, on orders running or done. Each row is one component of one order.

- **Difference** = used − BOM asks; a **+** means more was used. The percentage is of what the BOM asks.
- Rows furthest over the BOM come first. Filter by over, on or under the BOM from the search bar.
- Follow a row to open its order and read the recorded use.`,
  },
})
