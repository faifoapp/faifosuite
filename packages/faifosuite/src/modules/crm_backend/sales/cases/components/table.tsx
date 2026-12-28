import { Badge, FaifoTable } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit, Tone } from '../../shared/kit.tsx'
import type { CasesPage } from '../../shared/types.ts'
import { sortOf } from '../query.ts'

type Row = CasesPage['rows'][number]
export type Selection = { ids: readonly string[]; anchor: string | null }

/** One page of records; every row opens its record. */
export const caseTable = (
  k: Kit,
  page: CasesPage | undefined,
  options: {
    waiting: boolean
    selection: Selection | null
    onSelect: (ids: readonly string[], anchor: string | null) => void
  },
): JSXChild => {
  const { t } = k
  const sort = sortOf(k.query)
  /** A header sorts its most useful way first, then the other. */
  const sorting = (first: string, second?: string) => ({
    sortHref: k.here({ sort: sort === first && second ? second : first, page: null }),
    ...(sort === first || sort === second
      ? { sortDirection: sort.startsWith('-') || sort === 'updated' ? ('desc' as const) : ('asc' as const) }
      : {}),
  })
  const pair = (value: Row['next']) => k.lines(value[0], value[1], (value[2] as Tone | null) ?? 'muted')
  return FaifoTable<Row>({
    id: (row: Row) => row.id,
    rows: page?.rows ?? [],
    rowHref: (row: Row) => k.recordHref(row.id),
    rowName: (row: Row) => row.name,
    responsive: 'stack',
    busy: options.waiting,
    ...(page ? {} : { loading: { rows: 10 } }),
    ...(options.selection
      ? {
          selection: { formId: 'crm-sales-selection', fieldName: 'selected' },
          selectionState: { ...options.selection, onChange: options.onSelect },
        }
      : {}),
    columns: [
      {
        key: 'title',
        label: t('Hồ sơ', 'Record'),
        priority: 'primary',
        wrap: true,
        ...sorting('title', '-title'),
        cell: (row: Row) => pair(row.title),
      },
      {
        key: 'stage',
        label: t('Giai đoạn', 'Stage'),
        priority: 'secondary',
        cell: (row: Row) => Badge({ label: row.stage[0], tone: row.stage[1] as Tone }),
      },
      {
        key: 'revenue',
        label: t('Giá trị', 'Value'),
        align: 'end',
        kind: 'currency',
        ...sorting('-revenue', 'revenue'),
        cell: (row: Row) => k.fmt.money(row.revenue.amount),
      },
      {
        key: 'closing',
        label: t('Ngày chốt', 'Close date'),
        ...sorting('closing', '-closing'),
        cell: (row: Row) => pair(row.closingLabel),
      },
      {
        key: 'owner',
        label: t('Phụ trách', 'Owner'),
        priority: 'secondary',
        cell: (row: Row) => pair(row.owner),
      },
      {
        key: 'next',
        label: t('Bước tiếp theo', 'Next step'),
        priority: 'tertiary',
        wrap: true,
        cell: (row: Row) => pair(row.next),
      },
      {
        key: 'updated',
        label: t('Cập nhật', 'Updated'),
        priority: 'tertiary',
        ...sorting('updated'),
        cell: (row: Row) => row.updated,
      },
    ],
    labels: {
      ...k.tableLabels,
      region: t('Hồ sơ bán hàng', 'Sales records'),
      selectRow: t('Chọn hồ sơ', 'Select record'),
      ...(page?.isEmpty
        ? {
            empty: t('Chưa có hồ sơ', 'No records yet'),
            emptyHint: k.model.can.write
              ? t('Tạo lead đầu tiên để bắt đầu.', 'Create the first lead to start.')
              : t('Hồ sơ bạn được xem sẽ hiện ở đây.', 'Records you may see appear here.'),
          }
        : {
            empty: t('Không có hồ sơ phù hợp', 'No matching records'),
            emptyHint: t('Bỏ bớt bộ lọc hoặc đổi từ khoá.', 'Remove a filter or change the search.'),
          }),
    },
  } as Parameters<typeof FaifoTable<Row>>[0])
}
