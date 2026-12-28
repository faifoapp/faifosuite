// The night audit page, as the browser and the server both draw it.
import { Stack } from 'faifo-design'
import type { ClientPageView } from '../../../../ui/client-page.ts'
import { emptyState, stack, WorkspaceScreen } from '../../../../ui/page-kit.ts'
import { nightAuditArrivals } from './components/arrivals.tsx'
import { nightAuditClose, nightAuditConfirmation } from './components/close-day.tsx'
import { nightAuditFeedback } from './components/feedback.tsx'
import { nightAuditFigures } from './components/figures.tsx'
import { nightAuditHandover } from './components/handover.tsx'
import { nightAuditHistory } from './components/history.tsx'
import { nightAuditSelection } from './components/selection.tsx'
import type { NightAuditData } from './data.ts'

export const nightAuditView: ClientPageView<NightAuditData> = (_, frame, data) => {
  const { selected } = data
  return (
    <WorkspaceScreen
      translator={_}
      title={_('hospitality_core.screen.nightAudit.title')}
      frame={frame}
      body={
        selected
          ? stack([
              nightAuditFeedback(_, data.status),
              nightAuditSelection(_, data, selected.day.propertyId),
              nightAuditFigures(_, selected.preview),
              <Stack
                items={[
                  nightAuditArrivals(_, selected.day),
                  nightAuditHandover(_, selected.day),
                  nightAuditClose(_, selected.day),
                  nightAuditConfirmation(_, selected.day),
                ]}
              />,
              nightAuditHistory(_, data.locale, selected.runs),
            ])
          : emptyState(
              _('hospitality_core.nightAudit.empty.property'),
              _('hospitality_core.nightAudit.empty.propertyHint'),
            )
      }
    />
  )
}
