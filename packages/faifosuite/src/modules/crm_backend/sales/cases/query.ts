// The record list's address: the views, filters and sorts a sales team asks for.
import { createSalesFormat, salesWords } from '../format.mjs'
import type { FilterParam } from '../shared/filter.tsx'
import type { Lang, SalesModel } from '../shared/types.ts'

type T = (vi: string, en: string) => string

export const caseViews = (t: T) => [
  { id: 'all', label: t('Tất cả', 'All') },
  { id: 'open', label: t('Đang mở', 'Open') },
  { id: 'mine', label: t('Của tôi', 'Mine') },
  { id: 'attention', label: t('Cần chú ý', 'Needs attention') },
  { id: 'closing', label: t('Chốt tháng này', 'Closing this month') },
  { id: 'won', label: t('Thành công', 'Won') },
  { id: 'lost', label: t('Thất bại', 'Lost') },
]
const viewIds = caseViews((vi) => vi).map((view) => view.id)

/** The first is the list's own order; a header's first click is its most useful direction. */
export const caseSorts = (t: T) => [
  { value: 'updated', label: t('Mới cập nhật', 'Recently updated') },
  { value: 'priority', label: t('Ưu tiên', 'Priority') },
  { value: '-revenue', label: t('Giá trị giảm dần', 'Value, highest first') },
  { value: 'revenue', label: t('Giá trị tăng dần', 'Value, lowest first') },
  { value: 'closing', label: t('Ngày chốt gần nhất', 'Close date, soonest first') },
  { value: '-closing', label: t('Ngày chốt xa nhất', 'Close date, latest first') },
  { value: 'title', label: t('Tiêu đề A–Z', 'Title A–Z') },
  { value: '-title', label: t('Tiêu đề Z–A', 'Title Z–A') },
]
const sortIds = caseSorts((vi) => vi).map((sort) => sort.value)

export const FILTERS = [
  'kind',
  'owner',
  'team',
  'stage',
  'source',
  'attention',
  'closing',
  'closed',
  'created',
] as const

/** An older address names the outcome as `state`. */
export const viewOf = (params: URLSearchParams): string =>
  [params.get('view'), params.get('state')].find((id) => id && viewIds.includes(id)) ?? 'all'
export const sortOf = (params: URLSearchParams): string => {
  const sort = params.get('sort') ?? ''
  return sortIds.includes(sort) ? sort : 'updated'
}

/** What `sales.search` is asked for an address, and the identity of its answer. */
export const caseListInput = (query: string): Record<string, string> => {
  const params = new URLSearchParams(query)
  const input: Record<string, string> = { view: viewOf(params), sort: sortOf(params) }
  for (const key of ['q', ...FILTERS, 'page', 'pageSize']) {
    const value = params.get(key)?.trim()
    if (value) input[key] = value
  }
  return input
}

/** The values of each filter, from the screen's people, teams and stages and its clock. */
export const caseFilters = (model: SalesModel, lang: Lang): FilterParam[] => {
  const fmt = createSalesFormat(lang, model.clock),
    words = salesWords(lang)
  const t: T = (vi, en) => (lang === 'en' ? en : vi)
  const month = model.clock.slice(0, 7)
  const shift = (key: string, by: number) =>
    new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1 + by, 1)).toISOString().slice(0, 7)
  const quarter = (key: string) => `${key.slice(0, 4)}-q${Math.ceil(Number(key.slice(5, 7)) / 3)}`
  const quarterLabel = (key: string) => {
    const [year, number] = key.split('-q')
    return t(`Quý ${number}/${year}`, `Q${number} ${year}`)
  }
  const months = (from: number, count: number, step: number) =>
    Array.from({ length: count }, (_, index) => shift(month, from + index * step)).map((id) => ({
      id,
      label: String(fmt.month(id)),
    }))
  const periods = [
    ...months(0, 6, -1),
    ...[quarter(month), quarter(shift(month, -3))].map((id) => ({ id, label: quarterLabel(id) })),
  ]
  const named = (rows: { id: string; name: string }[]) => rows.map((row) => ({ id: row.id, label: row.name }))
  const worded = (rows: Record<string, string>) => Object.entries(rows).map(([id, label]) => ({ id, label }))
  return [
    { param: 'kind', label: t('Loại', 'Kind'), options: worded(words.kind) },
    {
      param: 'owner',
      label: t('Phụ trách', 'Owner'),
      options: [
        { id: 'me', label: t('Của tôi', 'Mine') },
        { id: 'none', label: t('Chưa phân công', 'Unassigned') },
        ...named(model.people),
      ],
    },
    { param: 'team', label: t('Đội', 'Team'), options: named(model.teams) },
    {
      param: 'stage',
      label: t('Giai đoạn', 'Stage'),
      options: named(model.stages.filter((stage) => stage.active)),
    },
    {
      param: 'source',
      label: t('Nguồn', 'Source'),
      options: (model.sources ?? []).map((id) => ({ id, label: id })),
    },
    {
      param: 'attention',
      label: t('Cảnh báo', 'Warning'),
      options: [{ id: 'any', label: t('Mọi cảnh báo', 'Any warning') }, ...worded(words.attention)],
    },
    {
      param: 'closing',
      label: t('Ngày chốt', 'Close date'),
      options: [
        { id: 'overdue', label: t('Đã trễ', 'Past due') },
        { id: 'missing', label: t('Chưa có ngày chốt', 'No close date') },
        ...months(0, 3, 1),
      ],
    },
    { param: 'closed', label: t('Đóng trong kỳ', 'Closed in'), options: periods },
    { param: 'created', label: t('Tạo trong kỳ', 'Created in'), options: periods },
  ]
}
