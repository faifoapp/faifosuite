import { HelpDrawer, MarkdownContent } from 'faifo-design'
import { marked } from 'marked'
import { HELP } from '../../../product_backend/screens/help-words.ts'

const guide = {
  vi: {
    title: 'Danh bạ đối tác',
    source: `Danh bạ gồm khách hàng, nhà cung cấp, nhân viên và liên hệ dùng chung giữa các công ty. Bấm tên để mở hồ sơ.

## Tìm và lọc

Ô tìm kiếm đọc tên, email và số điện thoại. Chọn vai trò để chỉ xem khách hàng, nhà cung cấp hoặc nhân viên; bật **Gồm đã lưu trữ** để thấy cả đối tác đã lưu trữ. Điều kiện đang dùng hiện thành thẻ, bấm dấu xoá trên thẻ để bỏ từng điều kiện.

Tìm kiếm, bộ lọc, sắp xếp, nhóm và cột nằm trên địa chỉ trang: lưu hoặc gửi liên kết để mở lại đúng danh sách. Nút Quay lại của trình duyệt trả về bước lọc trước.

## Nhóm và cột

Nhóm theo loại đối tác hoặc trạng thái; mỗi nhóm có trang riêng và thu gọn được. Trên điện thoại, mỗi đối tác là một thẻ.

## Thao tác hàng loạt

Người có quyền lưu trữ có thể chọn nhiều dòng rồi bấm **Lưu trữ đã chọn**. Khi danh sách gồm cả đối tác đã lưu trữ, có thêm **Khôi phục đã chọn**. Lưu trữ không xoá hồ sơ hay chứng từ.`,
  },
  en: {
    title: 'Partner directory',
    source: `The directory holds the customers, suppliers, employees and contacts all companies share. Choose a name to open its profile.

## Search and filter

The search reads names, emails and phone numbers. Choose a role to see only customers, suppliers or employees; turn on **Include archived** to see archived partners too. The conditions in use are shown as chips; remove a chip to drop that condition.

The search, filters, order, grouping and columns are in the page address: save or send the link to open the same list. The browser's Back button returns to the previous filter.

## Groups and columns

Group by partner type or status; each group has its own pages and can be folded. On a phone each partner is a card.

## Bulk actions

Readers who may archive can select several rows and choose **Archive selected**. When the list includes archived partners, **Restore selected** is offered too. Archiving removes no profile or document.`,
  },
}

export const PartnerListHelp = ({ lang }: { lang: 'vi' | 'en' }) => {
  const words = HELP[lang]
  return (
    <HelpDrawer
      id="partner-list-help"
      label={words.label}
      title={guide[lang].title}
      closeLabel={words.close}
      body={
        <MarkdownContent
          source={guide[lang].source}
          lexer={marked.lexer}
          headingOffset={1}
          labels={{
            diagram: words.diagram,
            table: words.table,
            source: words.source,
            loading: words.loading,
            error: words.error,
          }}
        />
      }
    />
  )
}
