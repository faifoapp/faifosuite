import { HelpDrawer, MarkdownContent } from 'faifo-design'
import { marked } from 'marked'
import { HELP } from '../../../product_backend/screens/help-words.ts'
const guide = {
  vi: {
    title: 'Hồ sơ đối tác',
    source: `Hồ sơ giữ tên, vai trò nghiệp vụ, thông tin liên hệ, địa chỉ và điều khoản của đối tác. Nút nào bạn không có quyền dùng thì không hiện.

## Tạo và sửa thông tin

Nhập **Tên** (bắt buộc), chọn loại cá nhân hoặc công ty, rồi điền thông tin liên hệ. Vai trò khách hàng, nhà cung cấp và nhân viên nằm cùng khung và được lưu cùng nút **Lưu thông tin** ở đầu trang. Khi tạo mới, nút này là **Tạo đối tác**; tạo xong, trang mở hồ sơ vừa tạo để thêm địa chỉ.

Nếu có ô sai, lỗi hiện ngay dưới ô đó và nội dung đã nhập vẫn còn. Email và điện thoại được chuẩn hóa khi lưu.

**Mã số thuế** có thể để trống. Hệ thống bỏ khoảng trắng ở hai đầu và kiểm tra khi bạn đổi mã. Nhập 10 số, 13 số (có thể đặt dấu gạch sau 10 số đầu), hoặc 12 số định danh cá nhân. Mã nước ngoài có chữ cái được chấp nhận. Với mã nước ngoài không có chữ cái, đặt địa chỉ mặc định ngoài Việt Nam trước khi lưu mã. Mã 10 hoặc 13 số sai số kiểm tra vẫn lưu được và có cảnh báo dưới ô.

## Địa chỉ

Bấm **Thêm địa chỉ** hoặc **Sửa** ở dòng địa chỉ. Chọn quốc gia, tỉnh/thành phố, rồi xã/phường. Mỗi mục đích có một địa chỉ mặc định: đặt mặc định mới sẽ thay địa chỉ cũ. Nếu đóng hộp thoại khi chưa lưu, hệ thống hỏi trước khi bỏ nội dung.

## Điều khoản và lưu trữ

**Sửa điều khoản** đổi hạn mức tín dụng và ghi chú của công ty đang chọn. **Thêm thao tác → Lưu trữ đối tác** đưa đối tác khỏi danh bạ đang hoạt động sau khi xác nhận; mở lại hồ sơ đã lưu trữ để khôi phục.

## Cảnh báo khi bán

Khi công ty bật **Cấu hình bán hàng → Cảnh báo khi bán**, hồ sơ hiện khung **Cảnh báo khi bán** với lời nhắc tối đa 300 ký tự. Người có quyền sửa cảnh báo bấm **Sửa cảnh báo**, nhập nội dung trong hộp thoại rồi bấm **Lưu**; cảnh báo lưu riêng, không cần **Lưu thông tin**. Người chỉ đọc không có nút sửa. Nếu người khác vừa sửa, tải lại và đối chiếu trước khi lưu lại.

Danh bạ liên hệ dùng chung, nhưng cảnh báo và điều khoản thuộc công ty đang chọn. Đổi công ty để đọc hoặc sửa đúng nội dung. Nếu đã đổi công ty ở tab khác, tab này không lưu được cho tới khi tải lại; nội dung đang nhập vẫn còn để bạn chép lại. Xoá nội dung rồi lưu để bỏ lời nhắc; tắt cấu hình chỉ ẩn, không xoá.

Trên báo giá, lời nhắc của khách xuất hiện trước lời nhắc của từng sản phẩm và quà tặng. Đây là thông tin hỗ trợ, không chặn giao dịch. Đơn huỷ không hiện lời nhắc.

\`\`\`mermaid
flowchart TD
  A[Chọn công ty] --> B[Bật cảnh báo bán hàng]
  B --> C[Lưu cảnh báo khách hoặc sản phẩm]
  C --> D[Chọn khách và sản phẩm trên báo giá]
  D --> E[Đọc lưu ý rồi tiếp tục giao dịch]
  class E faifo-positive
\`\`\``,
  },
  en: {
    title: 'Partner profile',
    source: `The profile holds the partner's name, business roles, contact details, addresses and terms. A button you may not use is not shown.

## Create and edit

Enter the **Name** (required), choose person or company, then fill in the contact details. The customer, supplier and employee roles are in the same card and are saved by the same **Save information** button at the top. On a new partner that button is **Create partner**; the page then opens the new profile, where addresses can be added.

A field that is wrong shows its error under it and keeps what you typed. Email and phone are normalized on save.

**Tax ID** is optional. The app trims surrounding whitespace and validates a changed ID. Enter 10 digits, 13 digits (with an optional hyphen after the first 10), or a 12-digit personal ID. A foreign tax ID with letters is accepted. For a foreign ID without letters, set a default address outside Vietnam before saving the ID. A 10- or 13-digit code with a mismatched check digit still saves and shows a warning below the field.

## Addresses

Choose **Add address**, or **Edit** on an address row. Choose the country, the province or city, then the commune or ward. Each purpose has one default address: a new default replaces the old one. Closing the dialog before saving asks first.

## Terms and archiving

**Edit terms** changes the credit limit and note of the active company. **More actions → Archive partner** takes the partner out of the active directory after a confirmation; open an archived profile to restore it.

## Sales warnings

When the company enables **Sales configuration → Sales warnings**, this profile shows a **Sales warnings** card with a note of up to 300 characters. Authorized editors choose **Edit warning**, enter the note in the dialog and choose **Save**; the warning saves on its own, without **Save information**. Read-only viewers have no edit button. If another editor changed it, reload and compare before saving again.

The contact directory is shared, but warnings and terms belong to the active company. Switch company to read or edit its own content. If you switched company in another tab, this one cannot save until you reload it; what you typed stays on screen so you can copy it. Clear the text and save to remove a note; switching the setting off only hides it.

On quotations, the customer note precedes product and gift notes. Notes provide information without blocking transactions. Cancelled orders hide them.

\`\`\`mermaid
flowchart TD
  A[Choose company] --> B[Enable sales warnings]
  B --> C[Save customer or product note]
  C --> D[Select customer and products on quotation]
  D --> E[Read notes and continue]
  class E faifo-positive
\`\`\``,
  },
}
const chatGuide = {
  vi: `## Chat

Số trên nút **Chat** là số tin chưa đọc của khách này. Khi bạn mở hồ sơ, trang tải sẵn tin gần nhất của từng kênh. Thao tác này không nhận khách hay đánh dấu đã đọc. Nếu bạn có quyền đánh dấu đã đọc, hệ thống chỉ làm việc đó khi bạn mở khung và xem đến tin mới nhất.

Chọn **Chat**, rồi chọn kênh muốn xem. Cuộn lên để xem tin cũ. Nếu có quyền gửi, bạn có thể nhập tin, chọn câu trả lời nhanh hoặc đính kèm ảnh và tệp. Mỗi kênh giữ riêng nội dung đang gõ khi bạn đóng rồi mở lại khung trên cùng trang. Bấm **Chat** lần nữa hoặc nhấn **Esc** để đóng.

Nếu chưa có người phụ trách và bạn có quyền nhận, chọn **Nhận hội thoại**. Menu **Thao tác chat khác** chỉ hiện các lệnh bạn được dùng, như đánh dấu chưa đọc, nối hoặc bỏ nối hồ sơ và tạo Lead hoặc Cơ hội. Chọn **Mở trong KétChat** để tiếp tục lên đơn, tạo mã QR hoặc đặt giao hàng theo quyền của bạn.

**Trao đổi nội bộ** ở cuối hồ sơ dành cho đồng nghiệp. Khách không nhận được các ghi chú này.`,
  en: `## Chat

The number on **Chat** shows this customer's unread messages. Opening the profile loads the newest messages for each channel without claiming the conversation or marking it as read. If you can mark messages as read, this happens only when you open the panel and see the latest messages.

Choose **Chat**, then select a channel. Scroll up for older messages. If you can send messages, type a reply, use a quick reply or attach a photo or file. Each channel keeps its own draft text when you close and reopen the panel on this page. Choose **Chat** again or press **Esc** to close it.

If the conversation is unassigned and you have permission, choose **Claim conversation**. **More chat actions** shows only the commands you can use, such as marking a conversation unread, linking or unlinking a record and creating a lead or opportunity. Choose **Open in KétChat** to place an order, create a QR code or book delivery if your role allows it.

Use the internal discussion at the bottom of the profile for notes to colleagues. Customers do not receive these notes.`,
}

export const PartnerHelp = ({ lang, chat }: { lang: 'vi' | 'en'; chat: boolean }) => {
  const words = HELP[lang],
    content = guide[lang]
  return (
    <HelpDrawer
      id="partner-profile-help"
      label={words.label}
      title={content.title}
      closeLabel={words.close}
      body={
        <MarkdownContent
          source={chat ? `${chatGuide[lang]}\n\n${content.source}` : content.source}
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
