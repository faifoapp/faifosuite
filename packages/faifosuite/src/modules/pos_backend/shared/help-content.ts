// The guides of the Point of Sale pages (Help drawer), in Markdown. Each describes what its page
// really does for the reader who opens it; change it with the screen of the same name.

const order = {
  vi: {
    title: 'Đơn bán tại quầy',
    source: `Trang này là một đơn bán tại quầy: khách hàng, các dòng sản phẩm và thanh toán. Đơn mới ở trạng thái nháp; thêm sản phẩm, thêm thanh toán đủ số tiền rồi bấm **Xác nhận thanh toán** để ghi sổ, xuất kho và lập hoá đơn. Thông tin đơn cho biết còn phải thu bao nhiêu.

Khoản thu không phải tiền mặt cần **Mã tham chiếu** (ví dụ mã giao dịch ngân hàng) và không được vượt quá số còn phải thu. Khách đưa dư tiền mặt thì cứ nhập số tiền nhận. Đơn đã thanh toán chỉ sửa được bằng **Hoàn hàng**, và cần một ca đang mở của cùng điểm bán.

## Thuế theo người mua

Một số sản phẩm có thuế riêng khi bán cho tổ chức, ví dụ trái cây tươi bán cho doanh nghiệp hoặc hợp tác xã là hàng không kê khai, tính nộp thuế (KKKNT), còn bán cho cá nhân, hộ kinh doanh là 5%. Đơn chỉ tính thuế cho tổ chức khi đủ hai điều kiện: khách là tổ chức có mã số thuế doanh nghiệp (10 số, hoặc 13 số của chi nhánh), **và** **Hoá đơn đứng tên** là doanh nghiệp/HTX. Khách lẻ, khách không có mã số thuế, hoặc khách doanh nghiệp không lấy hoá đơn đứng tên doanh nghiệp thì dùng thuế bán thường. Đơn giá giữ nguyên, chỉ thuế khác.

**Hoá đơn đứng tên** mặc định **Theo khách hàng**, tức theo đánh dấu ở hồ sơ khách. Trên đơn nháp, mục **Người mua & hoá đơn** đổi khách hoặc chọn hoá đơn đứng tên ai, rồi bấm **Lưu người mua**: các dòng đang lấy thuế của sản phẩm tính lại thuế theo người mua mới, ở đúng đơn giá cũ; dòng có thuế chọn tay giữ nguyên. Khi đã bắt đầu thanh toán, người mua không đổi được nữa; muốn đổi thì phải huỷ các khoản đã thu trước. Hai dòng **Hoá đơn đứng tên** và **Thuế theo người mua** trong **Thông tin đơn** cho biết đơn đang tính thế nào, và báo khi chọn doanh nghiệp mà khách chưa có mã số thuế doanh nghiệp.

Hoá đơn của đơn và hoá đơn điện tử phát hành từ quầy mang đúng thuế của từng dòng, cùng tên và mã số thuế của khách. Đơn hoàn hàng và đơn đổi hàng giữ người mua của đơn gốc.`,
  },
  en: {
    title: 'Point of sale order',
    source: `This page is a counter sale: the customer, the product lines and the payments. A new order is a draft; add products, add payments for the full amount, then press **Validate Payment** to post it, deliver the goods and invoice it. Order details show what is left to pay.

A payment that is not cash needs a **Reference** (a bank transaction code, for example) and cannot exceed what is left to pay. When a customer hands over more cash than needed, enter the amount received. A paid order changes only through **Refund**, which needs an open session of the same point of sale.

## Tax by who buys

Some products keep a separate tax for organisations: fresh fruit sold to a business or cooperative is not declared or taxed (KKKNT), while sold to a person or household business it is 5%. The order taxes an organisation only when both hold: the customer is an organisation with a business tax code (10 digits, or 13 for a branch), **and** **Invoice issued to** is a business or cooperative. A walk-in customer, a customer without a tax code, or a business that does not take the invoice in its name pays the standard tax. Prices stay as they are; only the tax differs.

**Invoice issued to** starts **As the customer is marked**, from the customer's record. On a draft, **Buyer & invoice** changes the customer or who the invoice is issued to; press **Save buyer**: lines that take the product's tax are taxed again for the new buyer at the price they had, and a tax someone chose stays. Once payment starts the buyer is fixed; the payments taken must be voided first to change it. **Invoice issued to** and **Tax by who buys** under **Order details** show how the order is taxed and warn when a business was chosen but the customer has no business tax code.

The order's invoice and the e-invoice issued from the counter carry each line's tax and the customer's name and tax code. A return and an exchange keep the buyer of the original sale.`,
  },
}

const overview = {
  vi: {
    title: 'Tổng quan điểm bán hàng',
    source: `Trang này đếm ca và đơn bán tại quầy trong công ty và chi nhánh đang chọn. Bấm một con số để mở đúng danh sách nó đếm.

- **Ca đang hoạt động**: mọi ca chưa đóng, kể cả ca đang kiểm soát mở, kiểm soát đóng hoặc chờ duyệt chênh lệch.
- **Đơn chưa thanh toán**: đơn mới, chưa thu đủ tiền.
- **Đơn đã thanh toán** và **Doanh số**: đơn đã thanh toán hoặc đã ghi sổ. Đơn hoàn hàng trừ vào doanh số.

Ô số ca chỉ hiện với người được xem ca bán hàng.`,
  },
  en: {
    title: 'Point of sale overview',
    source: `This page counts the counter sessions and orders of the company and branch you have chosen. Press a number to open the list it counts.

- **Active Sessions**: every session that is not closed, including one in opening or closing control or waiting for its difference to be approved.
- **Unpaid Orders**: new orders that are not fully paid.
- **Paid Orders** and **Sales**: orders that are paid or posted. A refund lowers sales.

The session count shows only to people who may see sessions.`,
  },
}

const orders = {
  vi: {
    title: 'Đơn điểm bán hàng',
    source: `Danh sách mọi đơn bán tại quầy trong phạm vi đang chọn. Bấm một dòng để mở đơn; quay lại thì danh sách vẫn ở chỗ cũ.

Gõ số biên lai hoặc tên khách vào ô tìm kiếm. Mở bộ lọc để chọn trạng thái, đặt điều kiện, nhóm theo trạng thái hoặc khách, và lưu bộ lọc hay dùng. Bộ lọc nằm trong địa chỉ trang nên gửi đường dẫn là người khác thấy đúng danh sách đó.

Đơn mới được tạo từ **Máy tính tiền** của một ca đang mở, không tạo ở đây.`,
  },
  en: {
    title: 'Point of sale orders',
    source: `Every counter sale in the scope you have chosen. Press a row to open the order; going back returns to the same place in the list.

Type a receipt number or a customer into the search field. Open the filters to pick a status, add conditions, group by status or customer, and save a filter you use often. The filter is part of the page address, so a copied link shows the same list.

A new order starts in the **Register** of an open session, not here.`,
  },
}

const sessions = {
  vi: {
    title: 'Ca bán hàng',
    source: `Danh sách ca của các điểm bán, ca mới mở nằm trên cùng. Bấm một dòng để mở ca.

Lọc theo trạng thái, điểm bán hoặc ngày mở; nhóm theo trạng thái hoặc điểm bán. **Tạo ca** mở biểu mẫu tạo ca mới, chỉ hiện với người có quyền. Mỗi điểm bán chỉ có một ca chưa đóng tại một thời điểm.`,
  },
  en: {
    title: 'Sessions',
    source: `The sessions of your points of sale, the latest opened first. Press a row to open one.

Filter by status, point of sale or opening day; group by status or point of sale. **Create Session** opens the form for a new one and shows only to people who may create it. A point of sale has one session that is not closed at a time.`,
  },
}

const session = {
  vi: {
    title: 'Mở và đóng ca',
    source: `Một ca đi qua bốn bước:

1. **Tạo ca**: chọn điểm bán, nhân viên và tiền mặt đầu ca.
2. **Mở ca**: sau khi kiểm tiền đầu ca. Lúc này **Mở máy tính tiền** để bán hàng.
3. **Bắt đầu đóng ca**: ca ngừng nhận đơn mới để đếm tiền. Thanh toán hoặc huỷ hết đơn mới trước bước sau.
4. **Đóng và ghi sổ**: nhập **Tiền mặt thực đếm**.

Nếu tiền đếm lệch với **Tiền mặt lý thuyết** quá mức cho phép của điểm bán, phải nhập **Lý do chênh lệch quỹ**; ca có thể cần người khác duyệt chênh lệch rồi mới đóng hẳn. Mỗi bước chỉ hiện với người có quyền làm bước đó.`,
  },
  en: {
    title: 'Opening and closing a session',
    source: `A session goes through four steps:

1. **Create Session**: choose the point of sale, the person and the opening cash.
2. **Open Session**: after the opening cash is checked. Now **Open Register** to sell.
3. **Start Closing**: the session stops taking new orders so its cash can be counted. Pay or cancel every new order before the next step.
4. **Close and Post**: enter the **Counted Cash**.

When the count differs from the **Theoretical Cash** by more than the point of sale allows, a **Cash variance reason** is required; someone else may have to approve the difference before the session closes. Each step shows only to people who may take it.`,
  },
}

const register = {
  vi: {
    title: 'Máy tính tiền',
    source: `Trang này tạo và mở lại đơn của một ca đang mở. Chọn khách hàng nếu có, chọn hoá đơn đứng tên ai, rồi bấm **Đơn hàng mới** để sang trang đơn thêm sản phẩm và thu tiền. Bỏ trống khách hàng nếu bán cho khách lẻ.

Bảng bên dưới là các đơn đã có trong ca. **Xem ca** quay về ca để đếm tiền và đóng ca.`,
  },
  en: {
    title: 'Register',
    source: `This page starts and reopens the orders of one open session. Choose a customer if there is one, choose who the invoice is issued to, then press **New Order** to go to the order page, add products and take the payment. Leave the customer empty for a walk-in sale.

The table below holds the orders already in the session. **View session** goes back to count the cash and close.`,
  },
}

const configurations = {
  vi: {
    title: 'Cấu hình điểm bán hàng',
    source: `Mỗi điểm bán xuất hàng từ một **Kho** và ghi sổ vào các tài khoản đã chọn. Tạo điểm bán xong thì gắn phương thức thanh toán ở **Phương thức thanh toán** rồi mới mở ca.

- **Bảng giá**: giá mặc định khi thêm sản phẩm; bỏ trống thì dùng giá bán của sản phẩm.
- **Chênh lệch tiền mặt tối đa**: lệch quá mức này khi đóng ca thì phải nhập lý do.
- **Tài khoản thuế**: cần có nếu điểm bán bán hàng chịu thuế.`,
  },
  en: {
    title: 'Point of sale configuration',
    source: `Each point of sale delivers from one **Warehouse** and posts to the accounts chosen here. After creating it, add its payment methods under **Payment Methods**, then open a session.

- **Pricelist**: the default price of a product line; leave it empty to use the product's sales price.
- **Maximum Cash Difference**: a larger difference at closing needs a reason.
- **Tax Account**: needed when the point of sale sells taxed goods.`,
  },
}

const methods = {
  vi: {
    title: 'Phương thức thanh toán',
    source: `Mỗi phương thức ghi tiền vào một **Sổ thanh toán** tiền mặt hoặc ngân hàng. Đánh dấu **Tiền mặt** cho khoản thu được đếm khi đóng ca; các khoản khác cần mã tham chiếu khi thu.

Phương thức mới chưa dùng được ngay: bấm **Gắn vào điểm bán** và chọn điểm bán nhận nó.`,
  },
  en: {
    title: 'Payment methods',
    source: `Each method records money in one cash or bank **Payment Journal**. Tick **Cash** for money counted when a session closes; any other payment needs a reference when it is taken.

A new method is not in use yet: press **Add to Point of Sale** and choose where it is accepted.`,
  },
}

export const POS_GUIDES = {
  overview,
  orders,
  order,
  sessions,
  session,
  register,
  configurations,
  methods,
}

export type PosGuide = keyof typeof POS_GUIDES
