/** The guides of the address catalogue pages; change them with the pages they describe. */
export const catalogsGuide = {
  vi: {
    title: 'Dữ liệu địa chỉ',
    source: `Màn này liệt kê các gói địa giới hành chính đi kèm hệ thống, mỗi dòng là một quốc gia và phiên bản.

Tenant mới được cài sẵn danh mục khuyến nghị nếu có gói cho quốc gia của mình. Nếu tenant đã có từ trước và còn thiếu danh mục, quản trị viên có thể cài tại đây.

## Cài một gói

1. Tìm dòng có trạng thái **Sẵn sàng cài**.
2. Bấm **Cài catalog**. Hệ thống mở trang của quốc gia khi cài xong.

Cài xong, form địa chỉ của liên hệ chọn được tỉnh/thành và xã/phường. Các công ty trong hệ thống dùng chung dữ liệu này.

## Xem địa giới

Bấm một dòng **Đang hoạt động** để xem các đơn vị hành chính. **Số đơn vị** là tổng số đơn vị trong gói.`,
  },
  en: {
    title: 'Address data',
    source: `This page lists the administrative catalogs shipped with the system, one row for each country and version.

New tenants receive the recommended catalog when one is available for their country. Administrators can install a catalog here for an existing tenant that still needs one.

## Install a catalog

1. Find a row marked **Ready to install**.
2. Select **Install catalog**. The country's page opens when it is done.

Contact address forms can then offer provinces and wards. Every company in the system shares this data.

## Browse divisions

Select an **Active** row to see its divisions. **Divisions** is the total number in the catalog.`,
  },
} as const

export const countryGuide = {
  vi: {
    title: 'Địa giới của một quốc gia',
    source: `Trang này cho xem từng cấp địa giới của gói đang dùng.

- Bấm tên một tỉnh hoặc thành phố để xem các xã, phường và đặc khu trực thuộc.
- Bấm **Quay lại** để lên cấp trên, rồi về danh sách gói dữ liệu.
- **Phiên bản**, **Số đơn vị** và **Hệ mã** mô tả cả gói, không phải riêng cấp đang xem.

Nếu gói chưa được cài, trang có nút **Cài catalog**. Khi cài không được, lý do hiện ở đầu trang và dữ liệu đang dùng được giữ nguyên.

Tên và mã đơn vị lấy từ gói dữ liệu nên không sửa được ở đây.`,
  },
  en: {
    title: 'Divisions of a country',
    source: `This page shows the catalog in use one level at a time.

- Select a province or municipality to see its communes, wards and special zones.
- Select **Back** to go up a level, then to the list of catalogs.
- **Version**, **Divisions** and **Code system** describe the whole catalog, not the level shown.

A catalog that is not installed has an **Install catalog** button. When installing fails, the reason shows at the top of the page and the data in use stays as it was.

Names and codes come from the catalog, so they cannot be edited here.`,
  },
} as const
