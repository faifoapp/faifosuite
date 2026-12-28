// The guide (Help drawer) of the taxes list and the tax form, in Markdown, kept apart from
// ./help.tsx, which draws it. It describes ./taxes/routes.ts, ./taxes/modal.tsx and the
// account module's `saveTax`, invoice and posting checks; change it with them.
export const taxesHelp = {
  vi: {
    title: 'Thuế',
    source: `## Màn này dùng để làm gì

Danh sách các mã thuế của công ty dùng trên dòng hoá đơn bán, hoá đơn mua và bút toán. Mỗi mã cho biết dùng cho bán ra hay mua vào, cách tính (phần trăm, số tiền cố định, chia), mức thuế và tài khoản ghi sổ phần thuế.

## Tạo hoặc sửa một mã thuế

1. Bấm **Tạo mới**, hoặc bấm vào một dòng để sửa.
2. Điền tên, chọn **Phạm vi sử dụng** và **Cách tính thuế**, rồi nhập **Số tiền / tỷ lệ**.
3. Chọn tài khoản ghi sổ phần thuế (ví dụ 33311 cho GTGT đầu ra, 1331 cho GTGT được khấu trừ). Khi công ty đã định nhánh tài khoản cho thuế bán ra và mua vào, tài khoản ngoài nhánh đó bị từ chối kèm tên nhánh được phép. Theo TT99: bán ra dưới 3331, 3332, 3333, 3338; mua vào dưới 1331, 1332, 3333 (thuế nhập khẩu).
4. Nếu mức thuế chỉ áp dụng trong một khoảng thời gian, điền **Hiệu lực từ ngày** và/hoặc **Hiệu lực đến ngày**.
5. Bấm **Tạo mới** (mã mới) hoặc **Lưu thay đổi** (mã đang sửa).

Nếu người khác vừa sửa cùng mã thuế, bản đang mở không lưu được: nội dung đã nhập vẫn giữ trên màn hình; bấm **Tải bản mới** rồi sửa lại.

## Cách nhập giá

Giá đã gồm thuế hay chưa gồm thuế được chọn duy nhất tại **Cài đặt kế toán** của công ty. Không đặt riêng trên từng mã thuế. Chứng từ đã lưu, kể cả nháp, giữ cách tính lúc tạo.

## Hiệu lực theo ngày

Cột **Hiệu lực** cho biết mã thuế dùng được cho chứng từ có ngày nào. Hai đầu đều tính cả ngày đó. Để trống là không giới hạn.

\`\`\`mermaid
flowchart TB
  A["Ghi sổ chứng từ"] --> Q{"Hoá đơn giảm hoặc bút toán đảo?"}
  Q -->|Có| K["Giữ thuế của kỳ gốc"]:::faifo-positive
  Q -->|Không| D{"Ngày chứng từ trong hiệu lực?"}
  D -->|Có| P["Ghi sổ"]:::faifo-positive
  D -->|Không| R["Từ chối, chọn mức thuế khác"]:::faifo-danger
  class Q,D faifo-decision
\`\`\`

- Khi tạo hoá đơn và khi ghi sổ, hệ thống so **ngày chứng từ** với khoảng hiệu lực của từng thuế trên các dòng. Ngoài khoảng đó thì báo *"Thuế … không còn hoặc chưa có hiệu lực vào ngày …"*.
- Hoá đơn giảm (trả hàng, giảm giá) và bút toán đảo vẫn giữ mức thuế cũ sau ngày hết hiệu lực, vì chúng điều chỉnh một chứng từ của kỳ trước.
- Ví dụ: mức **GTGT 8%** theo Nghị quyết 204/2025/QH15 có hiệu lực từ 01/07/2025 đến 31/12/2026. Trước ngày đó, kế toán chọn thuế áp dụng tiếp theo ở **Đổi thuế suất**. Nếu thời hạn giảm thuế được gia hạn, chỉ cần sửa **Hiệu lực đến ngày**.
- Khi thuế đã có lần đổi, cột này ghi thêm ngày và thuế thay thế.

## Lưu trữ khác hết hiệu lực

- **Lưu trữ** (bỏ chọn **Đang sử dụng**): ẩn mã thuế khỏi mọi lựa chọn. Dùng khi công ty không còn dùng mã đó nữa.
- **Hết hiệu lực**: mã vẫn hiện trong danh sách, chứng từ của kỳ cũ vẫn điều chỉnh được, chỉ có chứng từ mới sau ngày cuối là bị chặn.
`,
  },
  en: {
    title: 'Taxes',
    source: `## What this screen is for

The company's taxes, used on customer invoice, vendor bill and journal entry lines. Each tax says whether it applies to sales or purchases, how it is computed (percent, fixed amount, division), its rate and the account its amount posts to.

## Create or edit a tax

1. Click **Create**, or click a row to edit it.
2. Enter a name, choose **Tax use** and **Tax computation**, then enter **Amount / rate**.
3. Choose the account the tax posts to (for example 33311 for output VAT, 1331 for deductible VAT). When the company has set the branches of its chart for sale and purchase taxes, an account outside them is refused with the branches allowed. Under TT99: sales under 3331, 3332, 3333, 3338; purchases under 1331, 1332, 3333 (import duty).
4. If the rate applies only for a while, fill in **In effect from** and/or **In effect until**.
5. Click **Create** (a new tax) or **Save changes** (a tax being edited).

If someone else has just changed the same tax, the open version cannot be saved: what you typed stays on screen; select **Load new version** and edit again.

## Price entry

Tax included or excluded is selected once in the company **Accounting settings**. There is no per-tax override. Saved documents, including drafts, retain their original calculation.

## Dates in effect

The **In effect** column shows which document dates the tax applies to. Both ends are inclusive; empty means no limit.

\`\`\`mermaid
flowchart TB
  A["Post a document"] --> Q{"Refund or reversal?"}
  Q -->|Yes| K["Keep the original period's tax"]:::faifo-positive
  Q -->|No| D{"Document date in effect?"}
  D -->|Yes| P["Post"]:::faifo-positive
  D -->|No| R["Refused, choose another rate"]:::faifo-danger
  class Q,D faifo-decision
\`\`\`

- When an invoice is created and when it is posted, the **document date** is compared with the dates of every tax on its lines. Outside them the document is refused with *"Tax … is not in effect on …"*.
- Refunds (returns, discounts) and reversals keep the old rate after it ends, because they adjust a document of the earlier period.
- Example: the **8% VAT** of Resolution 204/2025/QH15 is in effect from 01/07/2025 to 31/12/2026. Before that day, accounting chooses the tax that follows on **Change tax rate**. If the reduction is extended, only **In effect until** needs to change.
- Once a change is set for a tax, this column adds its day and the tax that follows.

## Archived is not ended

- **Archived** (untick **In use**): the tax disappears from every choice. Use it when the company no longer uses the tax at all.
- **Ended**: the tax stays listed and earlier periods can still be adjusted with it; only new documents after its last day are refused.
`,
  },
} as const

// The guide of ./tax-changes/routes.ts and the account module's tax change functions.
export const taxChangesHelp = {
  vi: {
    title: 'Đổi thuế suất',
    source: `## Màn này dùng để làm gì

Đổi mọi sản phẩm đang mang một mức thuế sang mức khác từ một ngày, không phải sửa từng sản phẩm. Dùng khi thuế suất thay đổi theo luật, ví dụ khi thời hạn giảm thuế kết thúc.

## Đổi thuế

1. Nếu chưa có thuế mới, tạo ở màn **Thuế** trước.
2. Chọn **Thuế đang dùng**, **Thuế mới** và **Áp dụng từ ngày**, rồi bấm **Xem sản phẩm bị đổi**.
3. Kiểm tra số sản phẩm và danh sách.
4. Bấm **Đổi thuế … sản phẩm** để xác nhận. Nếu số sản phẩm vừa thay đổi, hệ thống yêu cầu xem lại.

\`\`\`mermaid
flowchart TB
  A["Lập chứng từ"] --> Q{"Ngày chứng từ từ ngày đổi?"}
  Q -->|Trước| O["Thuế cũ"]
  Q -->|Từ ngày đó| N["Thuế mới"]:::faifo-positive
  class Q faifo-decision
\`\`\`

## Áp dụng cho chứng từ nào

- Đơn bán, đơn từ hội thoại, đơn web, đơn sàn, POS và phí giao trong hội thoại lấy thuế theo ngày của chứng từ, tính theo giờ công ty.
- Thuế khi bán cho tổ chức cũng đổi nếu đang dùng mức cũ.
- Đơn đã lập giữ nguyên. Đơn của năm cũ xuất hoá đơn sau ngày đổi thì hoá đơn dùng thuế mới; nếu giá chưa gồm thuế, tổng tiền hoá đơn thay đổi theo.
- Hoá đơn giảm và bút toán đảo giữ thuế của chứng từ gốc.

## Sửa hoặc huỷ

- Trước ngày áp dụng: bấm **Huỷ lần đổi**, hoặc đổi lại với thuế khác để thay lần đổi cũ.
- Từ ngày áp dụng: không huỷ được. Đổi lại để các chứng từ sau dùng thuế đúng; chứng từ đã lập phải xử lý riêng.

## Cảnh báo

- Thuế hết hiệu lực trong 60 ngày tới mà chưa có thuế thay thế được nêu ở đầu màn, kèm danh sách sản phẩm.
- **Sản phẩm đang bán chưa gắn thuế bán** ra hoá đơn 0 đồng thuế. Mở sản phẩm để gắn thuế.

Xem màn này cần quyền dữ liệu nhạy cảm của Kế toán. Đổi hoặc huỷ cần quyền cấu hình Kế toán.
`,
  },
  en: {
    title: 'Change tax rate',
    source: `## What this screen is for

Move every product on one tax to another from a given day, without editing products one by one. Use it when the law changes a rate, for example when a reduction ends.

## Change a tax

1. If the new tax does not exist yet, create it on the **Taxes** screen first.
2. Choose the **Current tax**, the **New tax** and **Applies from**, then click **Preview products**.
3. Check the number of products and the list.
4. Click **Change tax on … products** to confirm. If the number has just changed, you are asked to preview again.

\`\`\`mermaid
flowchart TB
  A["Create a document"] --> Q{"Dated on or after the change?"}
  Q -->|Before| O["Old tax"]
  Q -->|From that day| N["New tax"]:::faifo-positive
  class Q faifo-decision
\`\`\`

## Which documents it applies to

- Sales orders, conversation orders, web orders, marketplace orders, POS and the delivery fee of conversation orders take the tax of the document's day, in the company's time zone.
- The tax for organisations changes too when it uses the old rate.
- Existing orders stay as they are. An order of the old year invoiced after the change is invoiced with the new tax; if prices exclude tax, the invoice total changes with it.
- Refunds and reversals keep the tax of the original document.

## Correct or cancel

- Before the first day: click **Cancel change**, or make another change to take its place.
- From the first day on, a change cannot be cancelled. Make another one so later documents use the right tax; existing documents are handled separately.

## Warnings

- A tax ending within 60 days with nothing to follow it is named at the top, with its products.
- **Products on sale without a sales tax** give invoices with zero tax. Open a product to set its tax.

Viewing needs Accounting's sensitive-data permission. Changing or cancelling needs Accounting's configuration permission.
`,
  },
} as const
