import { marked } from 'marked'
import { HelpDrawer, MarkdownContent } from 'faifo-design'

const guides = {
  vi: `## Tuyến cung ứng là gì
Tuyến cho hệ thống biết hàng tới một vị trí bằng cách nào, qua các **Quy tắc** của nó. Mỗi dòng cho biết số quy tắc, **Vị trí nguồn**, **Vị trí đích** và **Cách dịch chuyển**. Kho tạo sẵn các tuyến nhập và giao theo số bước của kho.

## Thứ tự
Khi nhiều tuyến cùng áp dụng, tuyến có **Thứ tự** nhỏ hơn được dùng trước.

## Tạo tuyến
Bấm **Tạo mới**, nhập **Tên tuyến** và **Thứ tự**. Tuyến mới chưa có quy tắc nên chưa đưa hàng đi đâu; bấm vào tuyến để mở trang của nó và thêm quy tắc. Chỉ người được cấu hình kho mới tạo và sửa được tuyến.`,
  en: `## What an inventory route is
A route tells the system how goods reach a location, through its **Rules**. Each row shows how many rules it has, its **Source locations**, **Destination locations** and **Movement methods**. A warehouse creates its own receipt and delivery routes from its number of steps.

## Sequence
When several routes apply, the one with the lower **Sequence** is used first.

## Create a route
Select **Create** and enter the **Route name** and **Sequence**. A new route has no rules, so it moves nothing yet; select the route to open its page and add rules. Only people who configure stock can create and edit routes.`,
}

/** A list and the record modal it opens each mount a guide, so the list passes its own `id`. */
export function StockRoutesHelp({ lang, id = 'stock-routes-help' }: { lang: 'vi' | 'en'; id?: string }) {
  const vi = lang === 'vi'
  return (
    <HelpDrawer
      id={id}
      label={vi ? 'Hướng dẫn màn hình' : 'Screen help'}
      title={vi ? 'Tuyến cung ứng' : 'Inventory routes'}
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
