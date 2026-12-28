import { defineRecordPageIsland, recordPanelLoading } from '../../../../ui/record-islands.tsx'
import { MY_WORK_KIND } from './paths.ts'

export const myWorkPanelIsland = {
  ...defineRecordPageIsland({
    kind: MY_WORK_KIND,
    client: 'attendance-my-work-panel.mjs',
    export: 'myWorkPanel',
  }),
  view: (props: Parameters<typeof recordPanelLoading>[0]) => ({ view: () => recordPanelLoading(props) }),
}
