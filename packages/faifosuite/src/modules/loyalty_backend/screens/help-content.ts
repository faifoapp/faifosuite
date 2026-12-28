// The guides of the loyalty screens. Each describes what its page and route do; change it with them.

export type LoyaltyGuide =
  | 'dashboard'
  | 'programs'
  | 'programNew'
  | 'program'
  | 'wallets'
  | 'wallet'
  | 'ledger'
  | 'memberships'
  | 'tiers'
  | 'order'

export const loyaltyGuides: Record<'vi' | 'en', Record<LoyaltyGuide, { title: string; source: string }>> = {
  vi: {
    dashboard: {
      title: 'Tổng quan Loyalty',
      source: `Màn hình này cho biết số chương trình, ví và thẻ, hội viên và bút toán trong sổ cái của công ty đang chọn. Bấm một ô để mở danh sách tương ứng.

- Chỉ những phần bạn được xem mới có ô. Ô hiện **—** khi bạn mở được danh sách nhưng không được xem số tổng.
- Mỗi lần tích, đổi, điều chỉnh, hết hạn hay đảo đều là một bút toán riêng; bút toán cũ không bị sửa.`,
    },
    programs: {
      title: 'Chương trình Loyalty',
      source: `Mỗi dòng là một chương trình ưu đãi, kèm loại, thời gian chạy, cách kích hoạt, kênh bán và trạng thái.

- **Đang thiết lập**: chưa áp dụng cho khách. **Sắp bắt đầu**: đã xác nhận, chờ tới ngày bắt đầu. **Đã kết thúc**: qua ngày kết thúc. **Đã lưu trữ**: bạn đã ngừng chương trình.
- Các ô số phía trên đếm toàn bộ chương trình, không đổi theo bộ lọc.
- Ô tìm kiếm tìm theo tên; bộ lọc chọn theo trạng thái và loại chương trình.
- Bấm một dòng để mở phần thiết lập. **Tạo chương trình** mở biểu mẫu mới.`,
    },
    programNew: {
      title: 'Tạo chương trình',
      source: `Chọn loại chương trình ở hàng nút phía trên, điền thông tin chung rồi bấm **Tạo bản thiết lập**.

- Bản thiết lập chưa áp dụng cho khách. Sau khi tạo, bạn thêm điều kiện và phần thưởng, tính thử, rồi xác nhận bắt đầu.
- Đổi loại chương trình sẽ mở lại biểu mẫu của loại đó.
- **Bảng giá áp dụng** để trống nghĩa là mọi bảng giá.`,
    },
    program: {
      title: 'Thiết lập chương trình',
      source: `## Các thẻ
- **Thông tin chung**: tên, ngày chạy, kênh bán, bảng giá và giới hạn lượt dùng.
- **Điều kiện** và **Phần thưởng**: bấm một dòng để sửa hoặc ngừng dùng dòng đó. Thẻ quà tặng và ví điện tử không có hai thẻ này.
- **Tính thử**: nhập vài dòng hàng để xem đơn được gì. Phép tính dùng cấu hình đã lưu, không tạo đơn và không trừ điểm.

## Bắt đầu và ngừng
Thông báo phía trên cho biết chương trình còn thiếu gì. Khi đủ, bấm **Bắt đầu áp dụng**; ngày bắt đầu ở tương lai thì chương trình được lên lịch. **Ngừng chương trình** dừng quyền lợi mới và giữ lại số dư, phiếu và lịch sử. **Khôi phục** đưa chương trình về bản thiết lập.

Nút lưu, sửa, bắt đầu và ngừng chỉ hiện khi bạn có quyền tương ứng. Nếu người khác vừa lưu, hệ thống báo để bạn tải lại trước khi lưu tiếp.`,
    },
    wallets: {
      title: 'Ví và thẻ Loyalty',
      source: `Mỗi dòng là một ví điểm, thẻ hoặc phiếu, thuộc một chương trình và có thể gắn với khách hàng.

- **Số dư** là tổng đang có; **Có thể dùng** đã trừ phần đang giữ cho đơn chưa hoàn tất.
- **Tạm khoá** là ví đã bị khoá; **Hết hạn** là ví qua ngày hết hạn.
- Tìm theo mã ví; lọc theo trạng thái hoặc theo chương trình.
- Bấm mã ví để xem chi tiết. Biểu mẫu **Tạo ví** ở cuối trang mở ví mới; để trống mã thì hệ thống tự sinh.`,
    },
    wallet: {
      title: 'Chi tiết ví và thẻ',
      source: `- **Số dư** gồm cả phần **Đang giữ** cho đơn chưa hoàn tất; khách chỉ tiêu được phần **Có thể dùng**.
- **Điều chỉnh số dư** ghi thêm một bút toán: số dương cộng, số âm trừ. Bút toán cũ giữ nguyên.
- **Mã tham chiếu** nhận diện lần điều chỉnh. Gửi lại cùng mã không cộng hai lần.
- Thẻ **Số dư & giao dịch** liệt kê lịch sử của ví; **Xem trong sổ cái** mở sổ cái đã lọc theo ví này.`,
    },
    ledger: {
      title: 'Sổ cái Loyalty',
      source: `Sổ cái liệt kê từng lần tích, phát hành, đổi, hoàn, điều chỉnh, hết hạn và đảo giao dịch.

- Mặc định hiện **Tháng này**; đổi sang quý, năm hoặc toàn bộ trong bộ lọc.
- Lọc thêm theo nghiệp vụ, chương trình hoặc ví. Các ô số phía trên tính theo đúng bộ lọc đang chọn.
- **Số lượng** là giá trị giao dịch; **Biến động số dư** là phần thực sự cộng hoặc trừ vào ví.
- Sổ cái chỉ để xem. Muốn sửa số dư, mở ví và ghi một điều chỉnh.`,
    },
    memberships: {
      title: 'Hội viên Loyalty',
      source: `Danh sách hội viên của công ty, chi tiêu nhiều nhất trước.

- **Doanh số lũy kế** là chi tiêu trong khoảng thời gian xét hạng.
- **Đang hoạt động** là có chi tiêu trong khoảng đó; **Không hoạt động** là chưa có.
- Lọc theo hoạt động hoặc theo hạng. Bấm một dòng để mở hồ sơ khách hàng, nếu bạn có quyền xem.`,
    },
    tiers: {
      title: 'Hạng thành viên',
      source: `Mỗi hạng có doanh số tối thiểu và số tháng dùng để tính chi tiêu.

- **Thêm hạng** mở biểu mẫu mới; bấm một dòng để sửa.
- **Khoảng thời gian chi tiêu** tính bằng tháng: 12 là một năm.
- **Thứ tự** quyết định vị trí của hạng trong danh sách.
- **Lưu trữ** ngừng dùng hạng, **Khôi phục** dùng lại. Hai việc này tách khỏi việc lưu thông tin hạng.`,
    },
    order: {
      title: 'Ưu đãi của đơn hàng',
      source: `Màn hình này cho biết đơn đang mở được tích bao nhiêu điểm và đổi được phần thưởng nào.

- Nhập **Mã** ưu đãi hoặc mã ví rồi bấm **Áp mã**.
- Mỗi chương trình là một mục, kèm lý do nếu đơn chưa đủ điều kiện.
- **Đổi phần thưởng** áp phần thưởng vào đơn; **Bỏ phần thưởng** gỡ phần thưởng của chương trình đó.
- **Quay lại đơn hàng** mở lại báo giá, đơn bán hoặc đơn POS.`,
    },
  },
  en: {
    dashboard: {
      title: 'Loyalty overview',
      source: `This screen counts the programs, wallets and cards, members and ledger entries of the selected company. Select a tile to open its list.

- Only the parts you may view have a tile. A tile shows **—** when you may open the list but not its total.
- Every earning, redemption, adjustment, expiry and reversal is an entry of its own; earlier entries are never changed.`,
    },
    programs: {
      title: 'Loyalty programs',
      source: `Each row is one program with its type, dates, trigger, sales channels and state.

- **Draft** programs do not apply to customers yet. **Upcoming** ones are confirmed and wait for their start date. **Ended** ones are past their end date. **Archived** ones were stopped by someone.
- The figures above count every program and do not follow the filter.
- Search looks at the name; the filter narrows by state and program type.
- Select a row to open its settings. **Create program** opens a new form.`,
    },
    programNew: {
      title: 'Create a program',
      source: `Choose the program type in the row of buttons, fill in the general details, then create the draft.

- A draft does not apply to customers. After creating it, add conditions and rewards, run a simulation and confirm the start.
- Choosing another type opens the form of that type.
- Leaving the price lists empty means every price list.`,
    },
    program: {
      title: 'Program settings',
      source: `## Tabs
- The general tab holds the name, dates, sales channels, price lists and usage limit.
- The conditions and rewards tabs list what the program checks and gives; select a row to edit it or stop using it. Gift cards and e-wallets have neither tab.
- The simulation tab shows what a sample order would receive. It uses the saved settings, creates no order and takes no points.

## Start and stop
The notice at the top says what is still missing. Once nothing is, start the program; with a start date in the future it is scheduled. Stopping ends new benefits and keeps balances, coupons and history. Restoring returns the program to a draft.

The save, edit, start and stop buttons show only when you have that permission. If somebody else saved in the meantime, you are asked to reload before saving again.`,
    },
    wallets: {
      title: 'Loyalty wallets and cards',
      source: `Each row is a points wallet, card or coupon. It belongs to one program and may belong to a customer.

- **Balance** is everything held; **Available** leaves out what is reserved for unfinished orders.
- **Locked** wallets were locked; **Expired** ones are past their expiry date.
- Search by wallet code; filter by state or by program.
- Select a code to open the wallet. The **Create wallet** form at the end of the page opens a new one; without a code the system makes one.`,
    },
    wallet: {
      title: 'Wallet details',
      source: `- The balance includes what is reserved for unfinished orders; the customer can spend only the available part.
- An adjustment adds an entry: a positive number adds, a negative one subtracts. Earlier entries stay as they are.
- The reference identifies the adjustment. Sending the same reference again does not post it twice.
- The transactions tab lists the wallet's history; the ledger link opens the ledger filtered to this wallet.`,
    },
    ledger: {
      title: 'Loyalty ledger',
      source: `The ledger lists every earning, issue, redemption, refund, adjustment, expiry and reversal.

- It opens on this month; choose the quarter, the year or everything in the filter.
- Filter further by operation, program or wallet. The figures above follow the same filter.
- The amount is the size of the transaction; the balance change is what was really added to or taken from the wallet.
- The ledger is read-only. To change a balance, open the wallet and post an adjustment.`,
    },
    memberships: {
      title: 'Loyalty members',
      source: `The members of the company, highest spending first.

- The rolling spend is what the member spent within the period used to assess tiers.
- **Active** members spent something in that period; dormant ones did not.
- Filter by activity or by tier. Select a row to open the customer, if you may view customers.`,
    },
    tiers: {
      title: 'Membership tiers',
      source: `Each tier has a minimum spend and the number of months over which spending counts.

- **Add tier** opens a new form; select a row to edit a tier.
- The spending period is in months: 12 is one year.
- The sequence sets the place of the tier in the list.
- **Archive** stops using a tier and **Restore** uses it again. Both are separate from saving the tier's details.`,
    },
    order: {
      title: 'Benefits of an order',
      source: `This screen shows the points the open order earns and the rewards it can redeem.

- Enter a promotion or wallet code and choose **Apply code**.
- Each program is a section of its own, with the reasons when the order does not qualify.
- **Redeem reward** applies a reward to the order; **Remove reward** takes that program's reward off.
- **Back to order** returns to the quotation, sales order or POS order.`,
    },
  },
}
