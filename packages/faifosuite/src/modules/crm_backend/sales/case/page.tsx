// One sales record: its history and next step, its details, its quotes and orders.
import { EmptyState, Inline, RecordPage, Stack, Text } from 'faifo-design'
import { caseDialogs } from '../dialogs/index.tsx'
import { salesIsland } from '../shared/screen-island.tsx'
import { activityTab } from './components/activity-tab.tsx'
import { detailTab } from './components/detail-tab.tsx'
import { caseFigures } from './components/figures.tsx'
import { caseActions, casePath, caseTabs, tabOf } from './components/header.tsx'
import { quotesTab } from './components/quotes-tab.tsx'
import { caseRail } from './components/rail.tsx'

export const caseIsland = salesIsland((api) => {
  const { t } = api
  const dialogs = caseDialogs(api)
  return {
    page: (k) => {
      const { fmt, words, model } = k,
        detail = model.detail,
        back = k.back(t('Về Hồ sơ bán hàng', 'Back to sales records'), k.returnHref())
      if (!detail) {
        const title = t('Không tìm thấy hồ sơ', 'Record unavailable')
        return RecordPage({
          title,
          variant: 'operational',
          width: 'wide',
          context: back,
          body: EmptyState({
            visual: 'locked',
            title,
            message: t(
              'Hồ sơ không tồn tại hoặc ngoài phạm vi xem.',
              'The record is missing or outside your access scope.',
            ),
          }),
        })
      }
      const { record } = detail,
        open = record.terminal === 'open',
        tab = tabOf(k.query)
      return RecordPage({
        title: record.name,
        variant: 'operational',
        width: 'wide',
        context: back,
        status: Inline({
          gap: 'compact',
          wrap: true,
          items: [
            k.badge(words.kind[record.kind]!),
            open
              ? k.badge(record.stageName, 'info')
              : k.badge(words.terminal[record.terminal]!, words.terminalTone[record.terminal]),
            ...(open ? k.flags(record) : []),
          ],
        }),
        meta: Text({
          children: [
            record.id,
            record.partner,
            record.source ? `${t('Nguồn', 'Source')} ${record.source}` : null,
            `${t('Cập nhật', 'Updated')} ${fmt.relative(record.updatedAt)}`,
          ]
            .filter(Boolean)
            .join(' · '),
          variant: 'bodySm',
          tone: 'muted',
        }),
        actions: caseActions(k, detail),
        path: casePath(k, detail),
        navigation: caseTabs(k, detail, tab),
        body: Stack({
          items: [
            k.notices(),
            caseFigures(k, detail),
            tab === 'detail'
              ? detailTab(k, detail)
              : tab === 'quotes'
                ? quotesTab(k, detail)
                : activityTab(k, detail, dialogs.live()),
          ],
        }),
        aside: caseRail(k, detail),
        asideLabel: t('Bối cảnh hồ sơ', 'Record context'),
        asideWhenStacked: 'after',
      })
    },
    dialog: (k) => dialogs.view(k, k.here()),
    mount: dialogs.mount,
    rendered: dialogs.settle,
  }
})
