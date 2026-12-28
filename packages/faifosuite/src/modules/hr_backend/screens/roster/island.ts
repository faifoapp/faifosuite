import { defineRecordPageIsland, recordPanelLoading } from '../../../../ui/record-islands.tsx'
import { ROSTER_KIND } from './paths.ts'

export const rosterPanelIsland = {
  ...defineRecordPageIsland({
    kind: ROSTER_KIND,
    client: 'hr-roster-panel.mjs',
    export: 'rosterPanel',
  }),
  view: (props: Parameters<typeof recordPanelLoading>[0]) => ({ view: () => recordPanelLoading(props) }),
}
