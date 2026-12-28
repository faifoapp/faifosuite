// The record beside the board: what a salesperson checks before the next step.
import { ActionGroup, DescriptionList, Inline, LinkButton, Peek, Stack } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../../shared/kit.tsx'
import type { SalesModel } from '../../shared/types.ts'

export const recordPeek = (k: Kit, pipeline: NonNullable<SalesModel['pipeline']>): JSXChild => {
  const { t, fmt, words, model } = k,
    id = k.query.get('peek')
  const lane = pipeline.lanes.find((one) => one.cards.some((card) => card.id === id))
  if (!id || !lane) return null
  const at = lane.cards.findIndex((card) => card.id === id),
    row = lane.cards[at]!,
    previous = lane.cards[at - 1],
    next = lane.cards[at + 1],
    close = fmt.closing(row.closing, true)
  const facts: { id: string; label: string; value: string }[] = [
    { id: 'partner', label: t('Khách hàng', 'Customer'), value: row.partner || '—' },
    {
      id: 'contact',
      label: t('Liên hệ', 'Contact'),
      value: [row.contact, row.phone || row.email].filter(Boolean).join(' · ') || '—',
    },
    ...(row.kind === 'opportunity'
      ? [
          {
            id: 'value',
            label: t('Giá trị', 'Value'),
            value: `${fmt.money(row.revenue)} · ${row.probability}%`,
          },
          { id: 'weighted', label: t('Trọng số', 'Weighted'), value: fmt.money(row.weighted) },
          {
            id: 'closing',
            label: t('Ngày chốt', 'Close date'),
            value: row.closing ? `${fmt.date(row.closing)} · ${close.label}` : close.label,
          },
        ]
      : [{ id: 'score', label: t('Điểm', 'Score'), value: String(row.score) }]),
    {
      id: 'owner',
      label: t('Phụ trách', 'Owner'),
      value: `${k.owner(row.assignee)} · ${k.teamName(row.teamId) || '—'}`,
    },
    { id: 'stage', label: t('Ở giai đoạn này', 'In this stage'), value: fmt.days(row.stageDays) },
    {
      id: 'next',
      label: t('Bước tiếp theo', 'Next step'),
      value: row.next ? `${row.next.title} · ${fmt.due(row.next.dueAt).label}` : words.attention['no-next']!,
    },
    { id: 'source', label: t('Nguồn', 'Source'), value: row.source || '—' },
  ]
  const command = (dialog: string, label: string, variant: 'primary' | 'secondary' = 'secondary') =>
    LinkButton({ label, href: k.here({ dialog, id: row.id }), variant })
  return Peek({
    id: 'crm-pipeline-card',
    eyebrow: `${row.id} · ${words.kind[row.kind]}`,
    title: row.name,
    status: k.badge(k.stageName(row.stageId), 'info'),
    body: Stack({
      items: k.present<JSXChild>([
        DescriptionList({ label: t('Tóm tắt hồ sơ', 'Record summary'), columns: 1, items: facts }),
        row.flags.length ? Inline({ gap: 'compact', wrap: true, items: k.flags(row) }) : null,
      ]),
    }),
    actions:
      model.can.write && row.writable
        ? ActionGroup({
            actions: [
              row.kind === 'lead'
                ? command('convert', t('Chuyển thành cơ hội', 'Convert'), 'primary')
                : command('close', t('Chốt kết quả', 'Close outcome'), 'primary'),
              command('interaction', t('Ghi tương tác', 'Log interaction')),
              command('activity', t('Lên lịch', 'Schedule')),
              command('move', t('Chuyển giai đoạn', 'Move stage')),
            ],
          })
        : undefined,
    record: { label: t('Mở hồ sơ đầy đủ', 'Open full record'), href: k.recordHref(row.id) },
    closeLabel: t('Đóng xem nhanh', 'Close preview'),
    closeHref: k.here({ peek: null }),
    previous: previous ? { label: previous.name, href: k.here({ peek: previous.id }) } : null,
    next: next ? { label: next.name, href: k.here({ peek: next.id }) } : null,
  })
}
