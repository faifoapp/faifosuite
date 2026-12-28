// The way a sale goes: stages, reasons it is lost, tags and where quotes come from.
import { DescriptionList, LinkButton, Surface } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../../shared/kit.tsx'
import type { SettingsGroups } from '../../shared/types.ts'
import { active, add, edit } from './cells.tsx'

const kinds = ({ t }: Kit, allowed: string[]) =>
  allowed.length === 2
    ? t('Lead & cơ hội', 'Leads & opportunities')
    : allowed[0] === 'lead'
      ? t('Chỉ lead', 'Leads only')
      : t('Chỉ cơ hội', 'Opportunities only')

export const processTab = (
  k: Kit,
  groups: SettingsGroups,
  quotationPolicy: { saleQuotations: string } | undefined,
): JSXChild[] => {
  const { t, fmt, words } = k
  return [
    k.table({
      title: t('Giai đoạn bán hàng', 'Sales stages'),
      description: t(
        'Pipeline đọc từ trái sang phải theo thứ tự.',
        'The pipeline reads left to right in this order.',
      ),
      actions: add(k, 'stages', t('Thêm giai đoạn', 'Add stage')),
      rows: groups.stages,
      ...edit(k, 'stages'),
      columns: [
        { key: 'name', label: t('Giai đoạn', 'Stage'), priority: 'primary', cell: (row) => row.name },
        { key: 'sequence', label: '#', align: 'end', kind: 'number', cell: (row) => String(row.sequence) },
        {
          key: 'probability',
          label: t('Xác suất', 'Probability'),
          align: 'end',
          cell: (row) =>
            row.probability === null || row.probability === undefined ? '—' : `${row.probability}%`,
        },
        {
          key: 'stale',
          label: t('Cảnh báo đứng yên', 'Idle warning'),
          align: 'end',
          priority: 'secondary',
          cell: (row) => (row.staleDays ? fmt.days(row.staleDays) : '—'),
        },
        {
          key: 'kinds',
          label: t('Nhận', 'Accepts'),
          priority: 'secondary',
          cell: (row) => kinds(k, row.allowedKinds),
        },
        {
          key: 'type',
          label: t('Loại', 'Type'),
          cell: (row) => k.badge(words.terminal[row.terminalState], words.terminalTone[row.terminalState]),
        },
        {
          key: 'open',
          label: t('Hồ sơ', 'Records'),
          align: 'end',
          kind: 'number',
          cell: (row) => fmt.number(row.open),
        },
        {
          key: 'active',
          label: t('Trạng thái', 'Status'),
          priority: 'secondary',
          cell: (row) => active(k, row),
        },
      ],
    }),
    k.table({
      title: t('Lý do thất bại', 'Loss reasons'),
      actions: add(k, 'lostReasons', t('Thêm lý do', 'Add reason')),
      rows: groups.lostReasons,
      emptyTitle: t('Chưa có lý do thất bại', 'No loss reasons yet'),
      ...edit(k, 'lostReasons'),
      columns: [
        { key: 'name', label: t('Lý do', 'Reason'), priority: 'primary', cell: (row) => row.name },
        {
          key: 'note',
          label: t('Ghi chú', 'Note'),
          cell: (row) => (row.requiresNote ? t('Bắt buộc', 'Required') : t('Không bắt buộc', 'Optional')),
        },
        {
          key: 'used',
          label: t('Đã dùng', 'Used'),
          align: 'end',
          kind: 'number',
          cell: (row) => fmt.number(row.used),
        },
        { key: 'active', label: t('Trạng thái', 'Status'), cell: (row) => active(k, row) },
      ],
    }),
    k.table({
      title: t('Nhãn', 'Tags'),
      actions: add(k, 'tags', t('Thêm nhãn', 'Add tag')),
      rows: groups.tags,
      emptyTitle: t('Chưa có nhãn', 'No tags yet'),
      ...edit(k, 'tags'),
      columns: [
        { key: 'name', label: t('Nhãn', 'Tag'), priority: 'primary', cell: (row) => row.name },
        {
          key: 'used',
          label: t('Đang gắn', 'In use'),
          align: 'end',
          kind: 'number',
          cell: (row) => fmt.number(row.used),
        },
        { key: 'active', label: t('Trạng thái', 'Status'), cell: (row) => active(k, row) },
      ],
    }),
    // Whether an opportunity may hold quotes written in Sales, not only the ones written from it.
    Surface({
      title: t('Báo giá từ Bán hàng', 'Quotes from Sales'),
      actions: k.model.can.admin
        ? LinkButton({
            label: t('Đổi cách gắn', 'Change'),
            href: k.here({ dialog: 'quote-policy' }),
            variant: 'tertiary',
          })
        : undefined,
      body: DescriptionList({
        label: t('Báo giá từ Bán hàng', 'Quotes from Sales'),
        items: [
          {
            id: 'saleQuotations',
            label: t('Cơ hội giữ', 'An opportunity holds'),
            value: words.quotePolicy[quotationPolicy?.saleQuotations ?? 'off'],
          },
        ],
      }),
    }),
  ]
}
