import type { Row } from '@faifoapp/ketjs'
import { day, words } from '../../../mail_backend/screens/shared/format.ts'
import { readWorkList, workListContext } from '../../../mail_backend/screens/shared/work-list.ts'
import { activityList } from './list.ts'
import type { ActivityModalData } from './types.ts'
import { inScope } from '../../../../ui/scope.ts'

/** Where the records an activity hangs on are opened. */
const PAGES: Record<string, string> = {
  'partner.Partner': '/admin/partner/partners',
  'product.Template': '/admin/product/templates',
  'stock.Picking': '/admin/stock/transfers',
  'sale.Order': '/admin/sales/quotations',
  'crm.Case': '/admin/crm/cases',
}

const targetHref = (row: Row): string | null => {
  const page = PAGES[words(row, 'resModel')]
  return page && row.resId ? `${page}/${encodeURIComponent(words(row, 'resId'))}` : null
}

export const readActivities = readWorkList(activityList)

export const activityContext = workListContext<ActivityModalData>(
  activityList,
  ['activity_backend.'],
  async (row, own) => {
    const href = targetHref(row)
    const may = async (name: string) =>
      row.active === true && (await own.ctx.allows(name, own.url, own.req)) === true
    const [complete, reschedule, cancel] = await Promise.all(
      ['activity.complete', 'activity.reschedule', 'activity.cancel'].map(may),
    )
    return {
      record: {
        id: words(row, 'id'),
        summary: words(row, 'summary'),
        type: words(row, 'typeName'),
        note: words(row, 'note'),
        feedback: words(row, 'feedback'),
        target: words(row, 'targetName'),
        href: href ? inScope(own.url, href) : null,
        dueDate: words(row, 'dueDate').slice(0, 10),
        due: day(own, row.dueDate),
        state: words(row, 'state'),
      },
      permissions: { complete: complete!, reschedule: reschedule!, cancel: cancel! },
    }
  },
)
