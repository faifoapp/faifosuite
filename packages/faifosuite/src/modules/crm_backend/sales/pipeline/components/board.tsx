// The stages as lanes, left to right, with won and lost folded at the end.
import { CardLine, StageBoard, StageLane } from '../../../../../ui/client/crm-sales-markup.tsx'
import { Inline, KanbanCard, KanbanGrid, LinkButton, Section, Stack, Text } from 'faifo-design'
import { each } from '@faifoapp/ketjs-view'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import type { Kit } from '../../shared/kit.tsx'
import type { PipelineLane, SalesModel, SalesRecord } from '../../shared/types.ts'

type Pipeline = NonNullable<SalesModel['pipeline']>

const card = (k: Kit, row: SalesRecord): TemplateResult => {
  const { t, fmt, words, model } = k,
    close = fmt.closing(row.closing, true),
    due = row.next ? fmt.due(row.next.dueAt) : null
  return KanbanCard({
    id: row.id,
    title: row.name,
    href: k.here({ peek: row.id }),
    selected: row.id === k.query.get('peek'),
    draggable: model.can.write && row.writable === true,
    meta: Stack({
      gap: 'compact',
      items: [
        <CardLine
          label={row.partner || '—'}
          value={row.kind === 'opportunity' ? fmt.short(row.revenue) : words.kind.lead}
        />,
        Inline({
          gap: 'compact',
          wrap: true,
          items: k.present<JSXChild>([
            row.kind === 'opportunity'
              ? k.badge(
                  close.state === 'later' ? `${t('Chốt', 'Closes')} ${close.label}` : close.label,
                  close.tone as 'neutral',
                )
              : k.badge(`${t('Điểm', 'Score')} ${row.score}`, 'info'),
            row.flags.includes('stale')
              ? k.badge(t(`Đứng yên ${row.idleDays} ngày`, `Idle ${row.idleDays} days`), 'warning')
              : null,
          ]),
        }),
        Text({
          children: row.next
            ? `${words.activityType[row.next.type] ?? row.next.type}: ${row.next.title} · ${due!.label}`
            : words.attention['no-next']!,
          variant: 'bodySm',
          tone: row.next ? (due!.tone === 'neutral' ? 'muted' : (due!.tone as 'danger')) : 'warning',
        }),
        k.muted(k.owner(row.assignee)),
      ],
    }),
  })
}

const lane = (k: Kit, item: PipelineLane, scope: Record<string, string | null>) => {
  const { t, fmt, model } = k,
    stage = model.stages.find((one) => one.id === item.stageId),
    name = stage?.name ?? item.stageId,
    folded = stage?.fold === true
  return (
    <StageLane stage={item.stageId} folded={folded}>
      {Section({
        id: `crm-sales-stage-${item.stageId}`,
        title: name,
        description: item.gross
          ? `${fmt.short(item.gross)} · ${t('trọng số', 'weighted')} ${fmt.short(item.weighted)}`
          : t('Chưa có giá trị', 'No value yet'),
        actions: k.badge(fmt.number(item.count)),
        body: folded
          ? LinkButton({
              label: t(`Xem ${item.count} hồ sơ`, `View ${item.count} records`),
              href: k.href('cases', { view: 'open', stage: item.stageId, ...scope }),
              variant: 'tertiary',
            })
          : KanbanGrid({
              rows: item.cards,
              id: (row) => row.id,
              card: (row) => card(k, row),
              dropTarget: item.stageId,
              dropLabel: t(`Hồ sơ ở giai đoạn ${name}`, `Records in ${name}`),
              emptyLabel: model.can.write
                ? t('Kéo hồ sơ vào đây', 'Drop records here')
                : t('Chưa có hồ sơ', 'No records'),
            }),
      })}
    </StageLane>
  )
}

const outcome = (
  k: Kit,
  closed: Pipeline['closed'],
  kind: 'won' | 'lost',
  scope: Record<string, string | null>,
) => {
  const { t, fmt, words } = k,
    held = closed[kind]
  return (
    <StageLane stage={kind} folded>
      {Section({
        id: `crm-sales-stage-${kind}`,
        title: words.terminal[kind]!,
        description: `${fmt.month(closed.month)} · ${fmt.short(held.value)}`,
        actions: k.badge(fmt.number(held.count), words.terminalTone[kind]),
        body: LinkButton({
          label: t(`Xem ${held.count} hồ sơ`, `View ${held.count} records`),
          href: k.href('cases', { view: kind, closed: closed.month, ...scope }),
          variant: 'tertiary',
        }),
      })}
    </StageLane>
  )
}

/** The filters of the board, as the record list takes them. */
export const boardScope = ({ filters }: Pipeline): Record<string, string | null> => ({
  q: filters.q || null,
  owner: filters.owner || null,
  team: filters.team || null,
})

export const board = (k: Kit, pipeline: Pipeline): JSXChild => {
  const scope = boardScope(pipeline)
  return (
    <StageBoard
      label={k.t(
        'Pipeline theo giai đoạn — cuộn ngang để xem thêm',
        'Pipeline by stage — scroll sideways for more',
      )}
    >
      {each(
        pipeline.lanes,
        (item) => item.stageId,
        (item) => lane(k, item, scope),
      )}
      {outcome(k, pipeline.closed, 'won', scope)}
      {outcome(k, pipeline.closed, 'lost', scope)}
    </StageBoard>
  )
}
