import { defineRecordPageIsland, recordPanelLoading } from '../../../../ui/record-islands.tsx'
import { PERIOD_KIND } from './paths.ts'

export const periodPanelIsland = {
  ...defineRecordPageIsland({
    kind: PERIOD_KIND,
    client: 'attendance-period-panel.mjs',
    export: 'periodPanel',
  }),
  view: (props: Parameters<typeof recordPanelLoading>[0]) => ({ view: () => recordPanelLoading(props) }),
}
