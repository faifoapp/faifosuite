// Open activities by when they are due.
import type { SalesModel } from '../shared/types.ts'

export type PlannedActivity = NonNullable<SalesModel['planner']>['open'][number]
export const bucketIds = ['due', 'week', 'later', 'all'] as const
export type Bucket = (typeof bucketIds)[number]

export const bucketOf = (query: URLSearchParams): Bucket =>
  bucketIds.find((id) => id === query.get('bucket')) ?? 'due'

export const activityBuckets = (
  open: PlannedActivity[],
  today: string,
): Record<Bucket, PlannedActivity[]> => {
  const soon = new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10)
  const day = (one: PlannedActivity) => one.dueAt.slice(0, 10)
  return {
    due: open.filter((one) => day(one) <= today),
    week: open.filter((one) => day(one) > today && day(one) <= soon),
    later: open.filter((one) => day(one) > soon),
    all: open,
  }
}
