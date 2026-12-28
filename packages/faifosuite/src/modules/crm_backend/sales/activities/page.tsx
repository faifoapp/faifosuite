// The activities to work through, and how the week is loaded.
import { Grid, LinkButton, ListChrome, ListPage, Metric, Stack } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { caseDialogs } from '../dialogs/index.tsx'
import { salesWords } from '../format.mjs'
import { createScreenFilter } from '../shared/filter.tsx'
import { ownerOptions } from '../shared/options.ts'
import { salesIsland } from '../shared/screen-island.tsx'
import { activityBuckets, bucketOf, type Bucket } from './buckets.ts'
import { activityQueue } from './components/queue.tsx'
import { weekLoad } from './components/week.tsx'

export const activitiesIsland = salesIsland((api) => {
  const { props, store, t, go } = api
  const types = Object.entries(salesWords(props.lang).activityType as Record<string, string>)
  const filter = createScreenFilter({
    id: 'crm-activities-filter',
    labels: {
      ...props.labels,
      searchPlaceholder: t('Tìm việc, hồ sơ hoặc khách', 'Find an activity, record or customer'),
    },
    address: () => new URLSearchParams(store.address()),
    params: () => [
      { param: 'owner', label: t('Người phụ trách', 'Owner'), options: ownerOptions(store.model(), t) },
      { param: 'type', label: t('Loại việc', 'Type'), options: types.map(([id, label]) => ({ id, label })) },
    ],
    apply: (change, mode) => go(api.kit().here(change), mode),
    stale: store.stale,
  })
  const dialogs = caseDialogs(api)

  return {
    page: (k) => {
      const { fmt, model } = k,
        planner = model.planner!,
        today = model.clock.slice(0, 10)
      const words = (k.query.get('q') ?? '').trim().toLowerCase()
      const found = words
        ? planner.open.filter((one) =>
            [one.title, one.record.name, one.record.id, one.record.partner]
              .join(' ')
              .toLowerCase()
              .includes(words),
          )
        : planner.open
      const buckets = activityBuckets(found, today),
        bucket = bucketOf(k.query),
        overdue = planner.open.filter((one) => fmt.due(one.dueAt).tone === 'danger').length,
        all = activityBuckets(planner.open, today)
      const at = (id: Bucket) => k.here({ bucket: id === 'due' ? null : id })
      const facet = (id: Bucket, label: string) => ({
        id,
        label,
        href: at(id),
        active: bucket === id,
        count: buckets[id].length,
      })
      return ListPage({
        title: t('Công việc & lịch', 'Activities & calendar'),
        variant: 'operational',
        headerActions: LinkButton({
          label: t('Mở pipeline', 'Open pipeline'),
          href: k.href('pipeline'),
          variant: 'secondary',
        }),
        controls: ListChrome({
          query: filter.view(),
          facets: [
            facet('due', t('Quá hạn & hôm nay', 'Overdue & today')),
            facet('week', t('7 ngày tới', 'Next 7 days')),
            facet('later', t('Sau đó', 'Later')),
            facet('all', t('Tất cả việc mở', 'All open')),
          ],
        }),
        body: Stack({
          items: [
            k.notices(),
            Grid({
              columns: 4,
              mobileColumns: 2,
              items: [
                Metric({
                  label: t('Quá hạn', 'Overdue'),
                  value: fmt.number(overdue),
                  ...(overdue ? { tone: 'danger' as const } : {}),
                  href: at('due'),
                }),
                Metric({
                  label: t('Hôm nay', 'Today'),
                  value: fmt.number(all.due.length - overdue),
                  detail: t('Chưa đến giờ hẹn', 'Not yet due'),
                  href: at('due'),
                }),
                Metric({
                  label: t('7 ngày tới', 'Next 7 days'),
                  value: fmt.number(all.week.length),
                  href: at('week'),
                }),
                Metric({
                  label: t('Hoàn tất hôm nay', 'Completed today'),
                  value: fmt.number(planner.doneToday),
                  ...(planner.doneToday ? { tone: 'positive' as const } : {}),
                }),
              ],
            }),
            activityQueue(k, buckets[bucket], {
              filtered: ['q', 'owner', 'type'].some((key) => k.query.get(key)),
              due: bucket === 'due',
            }),
            weekLoad(k, planner),
          ] as JSXChild[],
        }),
      })
    },
    dialog: (k) => dialogs.view(k, k.here({ id: null })),
    mount: (mounted) => {
      filter.mount(mounted)
      dialogs.mount(mounted)
    },
    rendered: dialogs.settle,
    dispose: () => filter.dispose(),
  }
})
