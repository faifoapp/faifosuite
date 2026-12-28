import { defineIsland, each, html, signal } from '@faifoapp/ketjs-view'
import { createActivityIndicatorView, createRecordActivityView } from '../../ui/client/activity-view.mjs'
import { defineRecordModalIsland } from '../../ui/record-islands.tsx'
import { ACTIVITY_KIND } from './screens/mine/paths.ts'

const runtime = { each, html, signal }

type RecordActivityProps = { resModel: string; resId: string; lang?: string }
type IndicatorProps = { lang?: string }

export const islands = {
  'activity.mine-modal': defineRecordModalIsland({
    kind: ACTIVITY_KIND,
    client: 'activity-mine-modal.mjs',
    export: 'activityModal',
  }),
  'activity.record': defineIsland<RecordActivityProps>()({
    props: { resModel: 'text', resId: 'id', lang: 'text?' },
    key: ['resModel', 'resId'],
    client: 'activity-bundle.mjs',
    export: 'record',
    view: (props) => createRecordActivityView(runtime, props),
  }),
  'activity.indicator': defineIsland<IndicatorProps>()({
    props: { lang: 'text?' },
    key: [],
    client: 'activity-bundle.mjs',
    export: 'indicator',
    view: (props) => createActivityIndicatorView(runtime, props),
  }),
}
