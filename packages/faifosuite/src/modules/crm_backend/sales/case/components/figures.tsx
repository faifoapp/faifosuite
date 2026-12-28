// The figures a salesperson reads first: the value of an opportunity, or the promise of a lead.
import { Grid, Metric } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit, Tone } from '../../shared/kit.tsx'
import type { CaseDetail } from '../../shared/types.ts'

const toned = (tone: string | undefined) => (tone && tone !== 'neutral' ? { tone: tone as Tone } : {})

export const caseFigures = (k: Kit, { record }: CaseDetail): JSXChild => {
  const { t, fmt, words } = k,
    open = record.terminal === 'open',
    close = fmt.closing(record.closing, open),
    stale = record.flags.includes('stale'),
    due = record.next ? fmt.due(record.next.dueAt) : null
  const items =
    record.kind === 'opportunity'
      ? [
          Metric({
            label: t('Giá trị dự kiến', 'Expected value'),
            value: fmt.short(record.revenue),
            detail: fmt.money(record.revenue),
          }),
          Metric({
            label: t('Xác suất', 'Probability'),
            value: `${record.probability}%`,
            detail: `${t('Trọng số', 'Weighted')} ${fmt.short(record.weighted)}`,
          }),
          Metric({
            label: t('Ngày chốt', 'Close date'),
            value: record.closing ? fmt.date(record.closing) : '—',
            detail: open ? close.label : words.terminal[record.terminal]!,
            ...toned(open ? close.tone : undefined),
          }),
          Metric({
            label: t('Ở giai đoạn', 'In stage'),
            value: fmt.days(record.stageDays),
            detail: stale ? words.attention.stale! : record.stageName,
            ...toned(stale ? 'warning' : undefined),
          }),
        ]
      : [
          Metric({
            label: t('Điểm', 'Score'),
            value: String(record.score),
            detail: t('Theo quy tắc chấm điểm', 'From the scoring rules'),
          }),
          Metric({
            label: t('Nguồn', 'Source'),
            value: record.source || '—',
            detail: record.utmCampaign || record.utmMedium || '—',
          }),
          Metric({
            label: t('Tuổi lead', 'Lead age'),
            value: fmt.days(fmt.since(record.createdAt)),
            detail: `${t('Tạo', 'Created')} ${fmt.date(record.createdAt)}`,
          }),
          Metric({
            label: t('Bước tiếp theo', 'Next step'),
            value: due ? due.label : '—',
            detail: record.next ? record.next.title : words.attention['no-next']!,
            ...toned(due ? due.tone : open ? 'warning' : undefined),
          }),
        ]
  return Grid({ columns: 4, mobileColumns: 2, items })
}
