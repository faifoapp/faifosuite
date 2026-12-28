import { marked } from 'marked'
import { HelpDrawer, MarkdownContent } from 'faifo-design'

const guides = {
  vi: `## Loại hoạt động là gì
Mỗi phiếu kho thuộc một loại hoạt động. Loại đó cho biết phiếu là **Nhập kho**, **Xuất kho** hay **Điều chuyển nội bộ**, của **Kho hàng** nào, và hàng đi từ đâu tới đâu theo **Vị trí mặc định**. Tạo kho thì hệ thống tạo sẵn các loại hoạt động của kho đó.

## Backorder
Khi hoàn tất phiếu mà chưa đủ số lượng, phần còn lại được xử lý theo cột **Backorder**:
- **Hỏi khi hoàn tất**: người hoàn tất phiếu chọn có tạo phiếu cho phần còn lại hay không.
- **Luôn tạo backorder**: phần còn lại vào một phiếu mới.
- **Không tạo backorder**: phần còn lại bị bỏ.

## Tạo và sửa
Bấm **Tạo mới**, nhập **Tên loại hoạt động**, chọn **Loại thao tác**, kho và hai vị trí mặc định. Bấm một dòng để mở và sửa. Phiếu đã tạo giữ vị trí của nó khi bạn đổi vị trí mặc định. Chỉ người được cấu hình kho mới thấy nút **Tạo mới** và sửa được.`,
  en: `## What an operation type is
Every transfer has an operation type. It says whether the transfer is a **Receipt**, a **Delivery** or an **Internal transfer**, which **Warehouse** it belongs to, and where goods move from and to by default under **Default locations**. Creating a warehouse creates its operation types.

## Backorders
When a transfer is validated short, the **Backorder** column decides what happens to the rest:
- **Ask when validating**: the person validating chooses whether to create a transfer for the rest.
- **Always create a backorder**: the rest goes on a new transfer.
- **Never create a backorder**: the rest is dropped.

## Create and edit
Select **Create**, enter the **Operation type name**, and choose its **Type of operation**, warehouse and two default locations. Select a row to open and edit it. Transfers already created keep their locations when you change the defaults. Only people who configure stock see **Create** and can edit.`,
}

/** A list and the record modal it opens each mount a guide, so the list passes its own `id`. */
export function PickingTypeHelp({
  lang,
  id = 'stock-picking-type-help',
}: {
  lang: 'vi' | 'en'
  id?: string
}) {
  const vi = lang === 'vi'
  return (
    <HelpDrawer
      id={id}
      label={vi ? 'Hướng dẫn màn hình' : 'Screen help'}
      title={vi ? 'Loại hoạt động' : 'Operation types'}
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
