import { marked } from 'marked'
import { HelpDrawer, MarkdownContent } from 'faifo-design'

const guides = {
  vi: `## Trang này dùng để làm gì
Trang giữ tên, thứ tự ưu tiên và các quy tắc của một tuyến cung ứng. Bấm **Lưu** để lưu **Tên tuyến** và **Thứ tự**; số nhỏ hơn được ưu tiên.

## Quy tắc
Mỗi quy tắc đưa hàng tới **Vị trí đích**:
- **Kéo hàng từ vị trí khác**: khi vị trí đích cần hàng, tạo phiếu lấy từ **Vị trí nguồn**.
- **Đẩy hàng sang vị trí khác**: khi hàng tới vị trí nguồn, tạo phiếu đưa tiếp sang vị trí đích.
- **Kéo và đẩy hàng**: áp dụng cả hai.

**Phương thức cung ứng** cho biết lấy hàng từ đâu: **Lấy từ tồn kho**, **Cung ứng theo nhu cầu** qua quy tắc kế tiếp, hoặc **Ưu tiên tồn kho, thiếu thì cung ứng**.

## Thêm quy tắc
Điền phần **Thêm quy tắc** ở cuối trang: tên, hành động, vị trí đích và loại hoạt động của phiếu sẽ tạo. Ô thiếu được đánh dấu và những gì bạn đã nhập vẫn còn. Người chỉ có quyền xem thấy các quy tắc nhưng không có ô để sửa.`,
  en: `## What this page is for
It holds one route's name, priority and rules. Select **Save** to save the **Route name** and **Sequence**; a lower number takes priority.

## Rules
Each rule brings goods to its **Destination location**:
- **Pull from another location**: when the destination needs goods, a transfer takes them from the **Source location**.
- **Push to another location**: when goods reach the source, a transfer moves them on to the destination.
- **Pull and push**: both apply.

The **Procurement method** says where the goods come from: **Take from stock**, **Trigger another rule**, or **Use stock, trigger rule for the rest**.

## Add a rule
Fill in **Add rule** at the end of the page: a name, an action, the destination and the operation type of the transfers it creates. Missing fields are marked and what you typed stays. People who can only read see the rules without the fields to edit them.`,
}

/** A list and the record modal it opens each mount a guide, so the list passes its own `id`. */
export function StockRouteHelp({ lang, id = 'stock-route-help' }: { lang: 'vi' | 'en'; id?: string }) {
  const vi = lang === 'vi'
  return (
    <HelpDrawer
      id={id}
      label={vi ? 'Hướng dẫn màn hình' : 'Screen help'}
      title={vi ? 'Chi tiết tuyến cung ứng' : 'Inventory route'}
      closeLabel={vi ? 'Đóng' : 'Close'}
      body={
        <MarkdownContent
          source={guides[lang]}
          lexer={marked.lexer}
          headingOffset={1}
          labels={{
            diagram: vi ? 'Sơ đồ' : 'Diagram',
            table: vi ? 'Bảng' : 'Table',
            source: vi ? 'Nguồn' : 'Source',
            loading: vi ? 'Đang tải' : 'Loading',
            error: vi ? 'Không tải được' : 'Failed to load',
          }}
        />
      }
    />
  )
}
