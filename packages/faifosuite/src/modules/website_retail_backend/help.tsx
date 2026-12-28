import { marked } from 'marked'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { HelpDrawer, MarkdownContent } from 'faifo-design'
import { HELP } from '../product_backend/screens/help-words.ts'

type Lang = 'vi' | 'en'

const promotion = {
  vi: `## Đổi bảng giá cho một đợt khuyến mãi

Có hai cách, chọn theo đợt khuyến mãi.

**Cách 1 · Bảng giá riêng cho đợt** (đổi nhiều giá, như Khai trương, 20/11, Giáng Sinh):

1. Mở **Cài đặt → Bảng giá**, tạo bảng giá mới và thêm quy tắc cho các sản phẩm của đợt. Sản phẩm không có quy tắc bán theo giá bán trên sản phẩm, nên thêm một quy tắc **Tất cả sản phẩm** dựa trên bảng giá thường nếu muốn giữ giá thường cho phần còn lại.
2. Đến ngày bắt đầu, mở website ở màn này, chọn bảng giá mới rồi bấm **Lưu**.
3. Nếu có nhiều website, làm lần lượt từng website. Đơn chat theo website được đánh dấu **Đơn chat lấy giá website này**.
4. **Khi hết đợt**, mở lại từng website, chọn bảng giá thường rồi **Lưu**. Sau đó mới ngưng bảng giá của đợt. Hệ thống không tự đổi lại.

**Cách 2 · Ngày bắt đầu và kết thúc trên dòng bảng giá** (giảm vài sản phẩm, muốn tự hết hạn):

1. Mở bảng giá website đang dùng và thêm quy tắc cho sản phẩm khuyến mãi, điền **Bắt đầu** và **Kết thúc**.
2. Trong khoảng thời gian đó quy tắc này được dùng; ngoài khoảng đó sản phẩm trở về quy tắc thường. Không cần đổi gì ở màn này. Lưu ý: quy tắc cho đúng biến thể thắng quy tắc cho sản phẩm, rồi mới đến danh mục và tất cả sản phẩm. Vì vậy quy tắc khuyến mãi phải cụ thể bằng hoặc hơn quy tắc đang áp dụng, với cùng số lượng tối thiểu; khi ngang nhau, quy tắc tạo sau được dùng.
3. **Khi hết đợt**, giá tự trở lại. Xoá quy tắc cũ khi không cần nữa để bảng giá dễ đọc.

## Điều gì đổi theo

Danh sách sản phẩm, lọc và xếp theo giá, trang sản phẩm, giỏ và đơn mới dùng giá mới ngay. Khách đang mở giỏ thấy giá mới khi giỏ tải lại; nếu khách bấm đặt trước khi thấy, website báo giá đã đổi và chờ khách đặt lại. **Đơn đã đặt giữ nguyên giá.**`,
  en: `## Changing prices for a promotion

There are two ways; choose by the kind of promotion.

**Way 1 · A pricelist for the promotion** (many prices change, such as an opening or a holiday):

1. Open **Settings → Pricelists**, create a pricelist and add rules for the promoted products. A product without a rule sells at its own sales price, so add an **All products** rule based on your usual pricelist to keep usual prices for the rest.
2. On the first day, open the website on this screen, choose the new pricelist and **Save**.
3. With several websites, do each one. Chat orders follow the website marked **Chat orders take this website’s prices**.
4. **When it ends**, open each website again, choose the usual pricelist and **Save**, then archive the promotion pricelist. Nothing switches back by itself.

**Way 2 · Start and end dates on a pricelist rule** (a few products, ending by itself):

1. Open the pricelist the website uses and add a rule for the promoted product with a **Start date** and **End date**.
2. The rule applies between them; outside, the product returns to its usual rule. Nothing to change here. A rule for the exact variant wins over one for the product, then a category, then all products. So the promotion rule must be at least as specific as the rule now in use, with the same minimum quantity; between equals, the newer rule is used.
3. **When it ends**, the price returns by itself. Delete old rules when you no longer need them.

## What follows

The product list, price filter and order, product page, cart and new orders use the new price at once. A shopper with an open cart sees it when the cart reloads; ordering before seeing it is stopped with a price-changed message. **Placed orders keep their price.**`,
}

const guides = {
  list: {
    vi: {
      title: 'Bán hàng trên website',
      source: `Mỗi dòng là một website bán lẻ của công ty. Cần quyền cấu hình website để mở màn này.

- **Chưa cài đặt**: website chưa bán được vì thiếu kho xuất hoặc đơn vị mặc định.
- **Tạm dừng**: khách xem hàng được nhưng không đặt được.
- **Đơn chat**: website có đánh dấu là nơi đơn chat lấy giá. Khi các website bán theo bảng giá khác nhau mà chưa chọn, đơn chat không theo website nào.

Bấm một dòng để sửa.

${promotion.vi}`,
    },
    en: {
      title: 'Website selling',
      source: `Each row is one retail website of the company. Opening this screen needs website configuration permission.

- **Not set up**: the website cannot sell, a warehouse or default unit is missing.
- **Paused**: shoppers browse but cannot order.
- **Chat orders**: marks the website chat orders take prices from. While websites sell by different pricelists and none is chosen, chat orders follow none.

Select a row to edit it.

${promotion.en}`,
    },
  },
  record: {
    vi: {
      title: 'Cài đặt bán hàng của website',
      source: `- **Bảng giá**: bảng giá đã ngưng không chọn được.
- **Kho xuất** và **Đơn vị mặc định** là bắt buộc để nhận đơn.
- **Cách nhận đơn**: nhân viên xác nhận từng đơn, hoặc đơn tự xác nhận khi khách đặt.
- **Đang nhận đơn**: bỏ chọn để tạm dừng.
- **Đơn chat lấy giá website này**: chọn ở website này sẽ tự bỏ chọn website khác khi lưu.

Nếu người khác vừa lưu cùng website, lần lưu của bạn bị từ chối và màn hiện giá trị mới nhất. Xem lại rồi lưu lần nữa.

${promotion.vi}`,
    },
    en: {
      title: 'Selling settings of a website',
      source: `- **Pricelist**: an archived pricelist cannot be chosen.
- **Warehouse** and **Default unit** are required to take orders.
- **Order intake**: staff confirm each order, or orders confirm themselves.
- **Taking orders**: clear it to pause.
- **Chat orders take this website’s prices**: saving it here clears the other website.

If someone else saved the same website first, your save is refused and the screen shows the latest values. Check them and save again.

${promotion.en}`,
    },
  },
}

const Guide = ({ kind, lang }: { kind: keyof typeof guides; lang: Lang }): TemplateResult => {
  const words = HELP[lang]
  const guide = guides[kind][lang]
  return (
    <HelpDrawer
      id="website-selling-help"
      label={words.label}
      title={guide.title}
      closeLabel={words.close}
      body={
        <MarkdownContent
          source={guide.source}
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

export const ListHelp = ({ lang }: { lang: Lang }): TemplateResult => <Guide kind="list" lang={lang} />
export const RecordHelp = ({ lang }: { lang: Lang }): TemplateResult => <Guide kind="record" lang={lang} />
