// The guides of the two purchase lists (Help drawer) in Markdown, kept apart from ./help.tsx,
// which draws them. They describe ../shell.tsx and ../props.ts; change them with those.
export const purchaseListHelp = {
  rfqs: {
    vi: {
      title: 'Yêu cầu báo giá',
      source: `Danh sách giữ các chứng từ chưa xác nhận: **RFQ** đang soạn, **RFQ đã gửi** và **Chờ duyệt**. Khi được xác nhận hoặc duyệt đủ, chứng từ chuyển sang **Đơn mua hàng**.

## Tìm và lọc

- Gõ vào ô tìm kiếm, hoặc mở bộ lọc để chọn trạng thái, nhóm và bộ lọc đã lưu. Mỗi điều kiện đang áp dụng hiện thành một thẻ; bấm dấu xoá trên thẻ để bỏ.
- Bộ lọc nằm trong địa chỉ trang, nên bạn có thể gửi đường dẫn cho người khác và dùng nút Quay lại của trình duyệt.
- Bấm tiêu đề cột để sắp xếp. Bấm một dòng để mở chứng từ; khi quay lại, danh sách giữ đúng bộ lọc và vị trí.

## Tạo yêu cầu

Người có quyền tạo thấy nút **Tạo yêu cầu báo giá**. Yêu cầu cần ít nhất một nhà cung cấp và một loại phiếu nhập kho.`,
    },
    en: {
      title: 'Requests for quotation',
      source: `The list holds the documents not confirmed yet: draft requests, sent requests and those waiting for approval. Once a document is confirmed, or has every approval it needs, it moves to **Purchase orders**.

## Search and filter

- Type in the search box, or open the filters to pick a state, a grouping or a saved filter. Every active condition shows as a chip; remove it from the chip.
- The filters are part of the page address, so you can send the link to someone and use the browser's Back button.
- Select a column title to sort. Select a row to open the document; coming back keeps the filters and your place in the list.

## Create a request

People who may create one see **Create RFQ**. A request needs at least one vendor and one receipt operation type.`,
    },
  },
  orders: {
    vi: {
      title: 'Đơn mua hàng',
      source: `Danh sách giữ các đơn đã xác nhận. Đơn mua sinh ra khi một yêu cầu báo giá được xác nhận, nên màn này không có nút tạo; bắt đầu từ **Yêu cầu báo giá**.

## Tìm và lọc

- Gõ vào ô tìm kiếm, hoặc mở bộ lọc, ví dụ **Chờ lập hoá đơn**. Mỗi điều kiện đang áp dụng hiện thành một thẻ; bấm dấu xoá trên thẻ để bỏ.
- Tên nhà cung cấp tìm được cả khi gõ không dấu.
- Chứng từ đã huỷ không hiện trong danh sách. Chọn bộ lọc **Đã huỷ** để xem riêng các đơn và yêu cầu báo giá đã huỷ, rồi bấm một dòng để mở.
- Bộ lọc nằm trong địa chỉ trang, nên bạn có thể gửi đường dẫn cho người khác và dùng nút Quay lại của trình duyệt.
- Bấm một dòng để mở đơn, xem phiếu nhập và hoá đơn nhà cung cấp; khi quay lại, danh sách giữ đúng bộ lọc và vị trí.`,
    },
    en: {
      title: 'Purchase orders',
      source: `The list holds confirmed orders. An order comes from confirming a request for quotation, so this screen has no create button; start from **Requests for quotation**.

## Search and filter

- Type in the search box, or open the filters, for example the orders waiting for a bill. Every active condition shows as a chip; remove it from the chip.
- A vendor's name is found with or without Vietnamese accents.
- Cancelled documents are left out of the list. Pick the **Cancelled** filter to see cancelled orders and requests on their own, then select a row to open one.
- The filters are part of the page address, so you can send the link to someone and use the browser's Back button.
- Select a row to open the order with its receipts and vendor bills; coming back keeps the filters and your place in the list.`,
    },
  },
} as const
