// The words and plain values the CRM import and tag screens share. Pure, so a route, a page and a client
// bundle read the same ones.
import type { Row } from '@faifoapp/ketjs'
import { copyScope } from '../../../ui/scope.ts'

export type Lang = 'vi' | 'en'

/** What `crm.import.options` lets this reader choose from, and what they may do. */
export type ImportOptions = {
  teams: Row[]
  people: Row[]
  tags: Row[]
  customerLabels: Row[]
  permissions: Record<string, boolean>
}

export type ImportIssue = { field: string; code: string }

/** What every one of these screens is drawn from. */
export type ScreenModel = {
  lang: Lang
  /** The page's own address, path and query; every link of the page keeps its scope. */
  href: string
  query: Record<string, string>
  /** Where the page's commands are posted. */
  action: string
  /** Names this render: a new record's id, so a repeated submit writes it once. */
  requestId: string
  options: ImportOptions
  errors: ImportIssue[]
  notice: string
}

export const COMMAND_PATH = '/admin/crm/imports/command'
export const COLLECTION_PATH = '/admin/crm/imports/collection'
export const BATCHES_PATH = '/admin/crm/imports'
export const WIZARD_PATH = '/admin/crm/imports/new'
export const TAGS_PATH = '/admin/crm/tags'
export const TAGGED_PATH = '/admin/crm/tagged-records'
export const LEADERBOARD_PATH = '/admin/crm/leaderboard'
export const batchPath = (id: unknown) => `${BATCHES_PATH}/${encodeURIComponent(String(id))}`
export const casePath = (id: unknown) => `/admin/crm/cases/${encodeURIComponent(String(id))}`

export const say = (of: { lang: Lang }, vi: string, en: string) => (of.lang === 'en' ? en : vi)
export const textValue = (value: unknown) => String(value ?? '')

/** A stored JSON column, which the driver may answer as text. */
export const readObject = <T>(value: unknown, fallback: T): T => {
  if (typeof value !== 'string') return (value ?? fallback) as T
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}
export const records = (value: unknown) => readObject<Row[]>(value, [])

const urlOf = (href: string) => new URL(href, 'http://ket.local')

/** `path` with these parameters, in the scope of the page at `from`. */
export const linkFrom = (from: string, path: string, params: Record<string, unknown> = {}): string => {
  const target = copyScope(urlOf(from), urlOf(path))
  for (const [key, value] of Object.entries(params))
    if (value === undefined || value === null || value === '') target.searchParams.delete(key)
    else target.searchParams.set(key, String(value))
  return `${target.pathname}${target.search}`
}

/** Another address of this site, in the scope of the page. */
export const href = (vm: Pick<ScreenModel, 'href'>, path: string, params: Record<string, unknown> = {}) =>
  linkFrom(vm.href, path, params)

/** This page with some parameters changed; an empty value removes one, and a saved notice never stays. */
export const currentHref = (vm: Pick<ScreenModel, 'href'>, params: Record<string, unknown> = {}) =>
  linkFrom(vm.href, vm.href, { notice: '', ...params })

export const personName = (vm: Pick<ScreenModel, 'lang' | 'options'>, id: unknown) =>
  textValue(vm.options.people.find((person) => person.id === id)?.name) ||
  say(vm, 'Chưa phân công', 'Unassigned')

export const optionRows = (rows: Row[]) =>
  rows.map((row) => ({ value: String(row.id), label: String(row.name) }))

export const amount = (lang: Lang, value: unknown) =>
  Number(value || 0).toLocaleString(lang === 'en' ? 'en-GB' : 'vi-VN')

/** The batch states and the row outcomes, as the reader sees them. */
export const statusLabels: Record<string, [string, string]> = {
  draft: ['Bản nháp', 'Draft'],
  ready: ['Sẵn sàng', 'Ready'],
  running: ['Đang chạy', 'Running'],
  completed: ['Hoàn tất', 'Completed'],
  partial: ['Hoàn tất, có dòng lỗi', 'Completed with errors'],
  stopped: ['Đã dừng', 'Stopped'],
  undone: ['Đã hoàn tác', 'Undone'],
  created: ['Khách và hồ sơ mới', 'New customer and record'],
  linked: ['Hồ sơ mới, khách đã có', 'New record, existing customer'],
  merged: ['Ghi vào hồ sơ mở', 'Added to open record'],
  skipped: ['Bỏ qua', 'Skipped'],
  error: ['Dòng lỗi', 'Invalid row'],
}
export const BATCH_STATES = ['draft', 'ready', 'running', 'completed', 'partial', 'stopped', 'undone']
export const OUTCOMES = ['created', 'linked', 'merged', 'skipped', 'error']

export const statusText = (vm: { lang: Lang }, state: unknown) => {
  const labels = statusLabels[String(state)]
  return labels ? say(vm, ...labels) : String(state ?? '')
}
export const statusTone = (state: unknown): 'positive' | 'danger' | 'warning' | 'neutral' =>
  ['completed', 'created', 'linked', 'merged'].includes(String(state))
    ? 'positive'
    : ['error', 'stopped'].includes(String(state))
      ? 'danger'
      : ['partial', 'skipped'].includes(String(state))
        ? 'warning'
        : 'neutral'

const issueCopy: Record<string, [string, string]> = {
  name: ['Thiếu họ tên', 'Name is required'],
  contact: ['Cần điện thoại hoặc email', 'A phone or email is required'],
  phone: ['Điện thoại không hợp lệ', 'Invalid phone'],
  email: ['Email không hợp lệ', 'Invalid email'],
  length: ['Giá trị quá dài', 'Value is too long'],
  columns: ['Số cột không hợp lệ (tối đa 64)', 'Invalid column count (up to 64)'],
  tags: ['Nhãn không hợp lệ hoặc vượt giới hạn', 'Invalid tags or tag limit exceeded'],
  fileDuplicate: ['Trùng dòng trước trong file', 'Duplicate of an earlier file row'],
  openDuplicate: ['Khách đã có hồ sơ mở', 'Customer has an open record'],
  ambiguous: [
    'Điện thoại/email khớp nhiều hồ sơ; cần đối chiếu',
    'Phone/email matches multiple records; review required',
  ],
  scope: ['Không thể nhập trong phạm vi được phép', 'Cannot import within the permitted scope'],
  assignmentPermission: ['Không có quyền phân công người này', 'Assignment is outside your permission'],
  assigneeInactive: ['Người phụ trách đã ngừng hoạt động', 'Assignee is inactive'],
  teamEmpty: ['Đội chưa có thành viên đang hoạt động', 'Team has no active members'],
  permission: ['Bạn không có quyền thực hiện thao tác này', 'You do not have permission for this action'],
  notFound: ['Không tìm thấy lô nhập trong phạm vi của bạn', 'Import was not found within your scope'],
  conflict: ['Dữ liệu đã thay đổi. Tải lại trước khi tiếp tục.', 'Data changed. Reload before continuing.'],
  required: ['Cần nhập hoặc chọn giá trị', 'A value is required'],
  max_length: ['Giá trị quá dài', 'Value is too long'],
  one_of: ['Chọn một giá trị trong danh sách', 'Choose a value from the list'],
  pattern: ['Giá trị không đúng định dạng', 'Value has the wrong format'],
  empty: ['Chọn một file hoặc dán dữ liệu từ bảng tính', 'Choose a file or paste spreadsheet cells'],

  duplicateName: [
    'Tên nhãn đã có hoặc trùng sau khi bỏ dấu và khoảng trắng.',
    'This tag name already exists after normalization.',
  ],
  mapping: ['Cột ghép không hợp lệ', 'Invalid mapping'],
  mappingRequired: ['Ghép họ tên và điện thoại hoặc email', 'Map name and either phone or email'],
  mappingDuplicate: ['Một trường chỉ ghép một cột', 'Map each field once'],
  newTags: ['Mỗi lô tạo tối đa 20 nhãn mới', 'Up to 20 new tags per batch'],
  rules: ['Quy tắc không hợp lệ', 'Invalid rules'],
  undoExpired: [
    'Lô chưa thể hoàn tác hoặc đã quá 72 giờ',
    'Batch cannot be undone or the 72-hour window expired',
  ],
  selection: ['Chọn tối đa 100 hồ sơ và 10 nhãn', 'Select up to 100 records and 10 tags'],
  size: ['File trống hoặc quá 10 MB', 'File is empty or exceeds 10 MB'],
  rows: ['File phải có 1–20.000 dòng dữ liệu', 'File must contain 1–20,000 data rows'],
  cell: ['Một ô vượt 8.000 ký tự', 'A cell exceeds 8,000 characters'],
  quotes: ['Dấu nháy trong CSV không hợp lệ', 'Invalid CSV quoting'],
  workbook: [
    'Không đọc được XLSX. Lưu lại file chuẩn, không mã hoá và tải lại.',
    'Cannot read XLSX. Save a standard, unencrypted file and upload again.',
  ],
  format: ['Chọn file CSV, TSV hoặc XLSX', 'Choose a CSV, TSV or XLSX file'],
  encoding: ['Lưu file UTF-8 hoặc UTF-16 rồi tải lại', 'Save as UTF-8 or UTF-16 and upload again'],
  sheet: ['Không tìm thấy trang tính', 'Worksheet was not found'],
  delimiter: ['Dấu phân cách không hợp lệ', 'Invalid delimiter'],
}
export const issueText = (vm: { lang: Lang }, code: unknown) =>
  String(code ?? '')
    .split(',')
    .map((code) => {
      const labels = issueCopy[code.replace(/^(?:crm\.(?:import|error)|validation)\./u, '')]
      return labels
        ? say(vm, ...labels)
        : say(
            vm,
            'Thao tác chưa được chấp nhận; kiểm tra dữ liệu và thử lại.',
            'Action was not accepted; check the values and retry.',
          )
    })
    .join('; ')

export const fieldLabels: Record<string, [string, string]> = {
  name: ['Họ tên', 'Name'],
  phone: ['Điện thoại', 'Phone'],
  email: ['Email', 'Email'],
  contactName: ['Người liên hệ', 'Contact'],
  description: ['Ghi chú', 'Notes'],
  source: ['Nguồn', 'Source'],
  medium: ['Kênh', 'Medium'],
  campaign: ['Chiến dịch', 'Campaign'],
  recordTags: ['Nhãn hồ sơ', 'Record tags'],
  customerLabels: ['Nhãn khách hàng', 'Customer labels'],
  ignore: ['Bỏ qua', 'Ignore'],
}
export const ruleLabel = (vm: { lang: Lang }, rule: string) =>
  fieldLabels[rule] ? say(vm, ...fieldLabels[rule]) : rule

/** What is wrong with one field, for its `error`. */
export const fieldError = (vm: Pick<ScreenModel, 'lang' | 'errors'>, field: string) =>
  vm.errors
    .filter((error) => error.field === field)
    .map((error) => issueText(vm, error.code))
    .join(' ') || undefined

/** A stored time as the reader's day and minute. */
export const timeText = (lang: Lang, value: unknown) => {
  const at = value ? new Date(String(value)) : undefined
  return at && !Number.isNaN(at.getTime())
    ? at.toLocaleString(lang === 'en' ? 'en-GB' : 'vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'
}
