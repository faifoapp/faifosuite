// The board of open records by stage. Its filters and the record being previewed live in the address.
import { attachPeekInteractions, LinkButton, PeekLayout, Stack, Text, WorkspacePage } from 'faifo-design'
import { iconPlus } from 'faifo-design/icons'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { caseDialogs } from '../dialogs/index.tsx'
import { moveForm } from '../dialogs/form.ts'
import { createScreenFilter } from '../shared/filter.tsx'
import { ownerOptions, teamOptions } from '../shared/options.ts'
import { salesIsland } from '../shared/screen-island.tsx'
import { board, boardScope } from './components/board.tsx'
import { recordPeek } from './components/preview.tsx'
import { mountDrag } from './drag.ts'

export const pipelineIsland = salesIsland((api) => {
  const { props, store, t, go } = api
  const filter = createScreenFilter({
    id: 'crm-pipeline-filter',
    labels: {
      ...props.labels,
      searchPlaceholder: t('Tìm tên, mã, khách hoặc điện thoại', 'Find a title, ID, customer or phone'),
    },
    address: () => new URLSearchParams(store.address()),
    params: () => [
      { param: 'owner', label: t('Người phụ trách', 'Owner'), options: ownerOptions(store.model(), t, true) },
      { param: 'team', label: t('Đội', 'Team'), options: teamOptions(store.model()) },
    ],
    apply: (change, mode) => go(api.kit().here({ ...change, peek: null }), mode),
    stale: store.stale,
  })
  const dialogs = caseDialogs(api)
  let layout: HTMLElement | null = null
  let release = () => {}

  return {
    page: (k) => {
      const { fmt, model } = k,
        pipeline = model.pipeline!,
        { count, gross, weighted } = pipeline.totals
      return WorkspacePage({
        title: t('Pipeline CRM', 'CRM pipeline'),
        variant: 'operational',
        layout: 'canvas',
        meta: Text({
          children: `${t(`${count} hồ sơ mở`, `${count} open records`)} · ${t('Tổng', 'Total')} ${fmt.short(gross)} · ${t('Trọng số', 'Weighted')} ${fmt.short(weighted)}`,
          variant: 'bodySm',
          tone: 'muted',
          numeric: true,
        }),
        actions: k.group([
          LinkButton({
            label: t('Danh sách', 'List'),
            href: k.href('cases', { view: 'open', ...boardScope(pipeline) }),
            variant: 'secondary',
          }),
          model.can.write
            ? LinkButton({
                label: t('Tạo lead', 'Create lead'),
                href: k.href('lead-new'),
                variant: 'primary',
                icon: iconPlus,
              })
            : null,
        ]),
        controls: filter.view(),
        body: Stack({
          items: [
            k.notices(),
            PeekLayout({
              peekId: 'crm-pipeline-peek',
              main: board(k, pipeline),
              peek: recordPeek(k, pipeline),
            }) as JSXChild,
          ],
        }),
      })
    },
    dialog: (k) => dialogs.view(k, k.here({ id: null })),
    mount: (mounted) => {
      filter.mount(mounted)
      dialogs.mount(mounted)
      mountDrag(
        mounted,
        () => store.model.peek(),
        (row, stageId) =>
          void api.run({
            ...api.kit().specOf({ form: moveForm, row, silent: true }),
            initial: { stageId },
          }),
      )
    },
    // Cards open the peek beside the board; its runtime returns focus to the card when it closes.
    rendered: (root) => {
      dialogs.settle()
      const found = root.querySelector<HTMLElement>('[data-ui="peek-layout"]')
      if (found !== layout) {
        release()
        layout = found
        release = found ? attachPeekInteractions(found) : () => {}
      }
      if (!found) return
      const peeked = new URLSearchParams(store.address.peek()).get('peek')
      for (const card of found.querySelectorAll<HTMLElement>(
        '[data-ui="peek-layout-main"] [data-ui="kanban-card"]',
      )) {
        const link = card.querySelector('a[href]')
        if (!link) continue
        link.setAttribute('aria-controls', found.dataset.peekId ?? 'crm-pipeline-peek')
        if (card.dataset.key === peeked) link.setAttribute('aria-current', 'true')
        else link.removeAttribute('aria-current')
      }
    },
    dispose: () => {
      release()
      filter.dispose()
    },
  }
})
