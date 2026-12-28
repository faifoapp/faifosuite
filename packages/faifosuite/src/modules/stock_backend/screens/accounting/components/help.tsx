import { HelpDrawer, MarkdownContent } from 'faifo-design'
import { marked } from 'marked'

const guides = {
  vi: `## Kế toán kho làm gì
Khi chọn **Sổ nhật ký**, mỗi phiếu nhập, xuất, trả hàng hoặc kiểm kê lệch tồn hoàn tất sẽ ghi ngay một bút toán đã ghi sổ, ngày hoàn tất. Phiếu chuyển giữa các kho không ghi sổ. Bỏ trống sổ thì Kho vẫn tính giá vốn bình quân và giá trị tồn, nhưng không ghi bút toán.

## Tài khoản
- **Hàng hoá**: tài khoản tồn kho (TT99: 156), Nợ khi nhập, Có khi xuất.
- **Hàng mua đang đi đường**: đối ứng khi nhập từ nhà cung cấp (TT99: 151). Hoá đơn mua hàng lưu kho ghi Nợ tài khoản này, nên nó về 0 dù phiếu hay hoá đơn đến trước.
- **Chi phí sản xuất dở dang**: đối ứng khi nhập từ xưởng hoặc xuất cho sản xuất (1541).
- **Giá vốn hàng bán**: đối ứng khi giao cho khách và khi khách trả hàng (632).
- **Tài sản thừa / Tài sản thiếu**: đối ứng khi kiểm kê thừa (33811) hoặc thiếu (13811).

## Tài khoản giao hàng
Không bắt buộc để định giá kho; cần khi công ty giao hàng qua đơn vị vận chuyển và thu hộ (COD).
- **Chi phí vận chuyển**: phí vận chuyển và phí thu hộ của bảng đối soát (641).
- **Phải trả hãng vận chuyển**: phí hãng tính, theo tên hãng, tới khi tất toán (331).
- **Tiền hãng giữ hộ**: tiền thu hộ khách đã trả cho hãng, chờ hãng chuyển về (1388).
- **Phải thu khách hàng**: khoản khách nợ, giảm khi khách trả tiền thu hộ (131).

## Tài khoản bồi thường mất/hư hàng
Cần khi ghi nhận hãng chấp nhận bồi thường một khiếu nại mất/hư; thiếu thì Kho từ chối ghi kết quả chấp nhận.
- **Hàng mất/hư chờ xử lý**: giá vốn của hàng mất/hư, chuyển từ giá vốn hoặc hàng hoá sang (TT99: 13811).
- **Phải thu bồi thường**: số hãng đồng ý bồi thường, theo tên hãng, bù trừ với tiền tài xế đã ứng (TT99: 13881).
- **Lỗ do mất/hư hàng**: phần giá vốn hãng không bồi thường (811).
- **Thu nhập bồi thường dư**: phần bồi thường vượt giá vốn (711).

## Tồn đầu kỳ
Với công ty chưa có tồn hoặc phát sinh kho, nhập tồn cùng bộ số dư kế toán đã kiểm tra nhưng chưa ghi sổ. Tổng giá trị hàng phải bằng số Nợ tài khoản Hàng hoá của bộ số dư; tài khoản đối ứng lấy từ bộ số dư đầy đủ, không mặc định là vốn góp. Ghi sổ một lần cập nhật đồng thời số lượng, giá vốn và kế toán. Nếu kỳ bị khoá hoặc dữ liệu không khớp, mọi phần đều giữ nguyên.
Không ghi sổ bộ số dư riêng rồi nhập tồn lần nữa. Công ty đã có tồn, lớp định giá hoặc phát sinh tài khoản Hàng hoá phải đối chiếu số dư hiện có trước; lệnh khởi tạo từ chối cộng chồng. Gửi lại cùng bộ dữ liệu đã thành công không tạo thêm tồn hay bút toán.

## Lưu ý
Bút toán do Kho ghi không đảo hay huỷ được ở Kế toán; hàng chỉ quay lại bằng một phiếu khác. Kỳ đã khoá sổ thì phiếu không hoàn tất được. Công ty đã có phiếu hoàn tất trước khi bật ghi sổ cần ghi số dư đầu kỳ của 156 trước.`,
  en: `## What stock accounting does
With a **Journal** chosen, every completed receipt, delivery, return or count difference posts one entry straight away, dated the completion day. Transfers between warehouses post nothing. With no journal, stock still keeps average costs and stock value but posts no entries.

## Accounts
- **Goods**: the inventory account (TT99: 156), debited on receipt and credited on issue.
- **Goods in transit**: the counterpart of a supplier receipt (TT99: 151). A vendor bill for stored goods debits it, so it clears whichever document comes first.
- **Work in progress**: the counterpart of production receipts and issues to production (1541).
- **Cost of goods sold**: the counterpart of deliveries and customer returns (632).
- **Surplus / Shortage**: the counterpart of count surpluses (33811) and shortages (13811).

## Shipping accounts
Not needed to value stock; needed when the company ships through carriers and collects cash on delivery.
- **Carrying cost**: the carrying and COD fees of carrier statements (641).
- **Carrier payable**: what carriers charge, under each carrier's name, until settled (331).
- **Cash held by carriers**: what customers paid carriers on delivery, until the carrier pays it over (1388).
- **Customer receivable**: what customers owe (131), which their cash on delivery pays.

## Lost or damaged claim accounts
Needed to record a carrier accepting a lost or damaged claim; without them stock refuses to record the acceptance.
- **Lost or damaged goods pending**: the cost of the goods lost or damaged, moved out of cost of goods or goods (TT99: 13811).
- **Compensation receivable**: what the carrier agreed to pay, under its name, offset against the driver's advance (TT99: 13881).
- **Loss on lost or damaged goods**: the cost the carrier does not compensate (811).
- **Compensation above cost**: compensation beyond the cost (711).

## Opening stock
For a company without stock or stock movements, load inventory together with its validated, unposted accounting opening batch. Total stock value must equal the batch debit to the Goods account. Counterparts come from the full opening batch, not a fixed equity account. Posting updates quantities, average costs and accounting together; a locked period or invalid data leaves all of them unchanged.
Do not post the accounting batch separately and import stock again. Existing quantities, valuation layers or postings to Goods require reconciliation first; opening refuses to add another balance. Repeating the same successful request creates no additional stock or entry.

## Notes
Accounting cannot reverse or cancel an entry stock posted; goods only come back through another transfer. A locked period refuses completion. A company that completed transfers before posting began should record the opening balance of 156 first.`,
}

export function StockAccountingHelp({ lang }: { lang: 'vi' | 'en' }) {
  const vi = lang === 'vi'
  return (
    <HelpDrawer
      id="stock-accounting-help"
      label={vi ? 'Hướng dẫn màn hình' : 'Screen help'}
      title={vi ? 'Kế toán kho' : 'Stock accounting'}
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
