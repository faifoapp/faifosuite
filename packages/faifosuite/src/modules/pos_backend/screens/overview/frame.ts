import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { frameLanguage } from '../../../../ui/row-list-frame.ts'
import { UNREAD, posPageWords } from '../../shared/frames.ts'
import type { PosOverviewData } from './page.tsx'

/** The figures by name, each to be read. One this viewer was not shown before is not announced again. */
export const overviewFrame: ClientPageFrameOf<PosOverviewData> = {
  words: posPageWords,
  data: (_, _url, last) => ({
    lang: frameLanguage(_),
    metrics: (
      last?.metrics.map(({ id }) => id) ?? ['openSessions', 'draftOrders', 'paidOrders', 'sales']
    ).map((id) => ({ id, label: _(`pos_backend.dashboard.${id}`), value: UNREAD })),
  }),
}
