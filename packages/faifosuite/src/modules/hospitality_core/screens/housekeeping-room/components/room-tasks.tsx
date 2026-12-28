// The room's latest cleaning tasks, each opening its own page, and the way to give it another.
import { Surface } from 'faifo-design'
import type { Translator } from '@faifoapp/ketjs'
import { dataTable, emptyState, linkButton, stack } from '../../../../../ui/page-kit.ts'
import { recordModalCreateHref } from '../../../../../ui/record-islands.tsx'
import { cleaningTaskColumns } from '../../cleaning-task-columns.tsx'
import { closedHref, pageUrl } from '../../room-operations/work.ts'
import { hospitalityScopedHref } from '../../scoped-href.ts'
import type { RoomPageData } from '../room.ts'

const TASKS = '/admin/hospitality/housekeeping'

export const roomTasks = (_: Translator, { room, tasks, timezone, address, canAssign }: RoomPageData) => {
  const here = pageUrl(closedHref(address))
  here.searchParams.delete('status')
  const back = encodeURIComponent(here.pathname + here.search)
  const query = new URLSearchParams({ property: room.propertyId, room: room.id })
  return (
    <Surface
      title={_('hospitality_core.housekeeping.rooms.section.tasks')}
      description={_('hospitality_core.housekeeping.rooms.section.tasksHint')}
      body={stack([
        tasks.length
          ? dataTable(_, {
              columns: cleaningTaskColumns(_, _.locale, timezone),
              rows: tasks,
              id: (task) => task.id,
              rowHref: (task) =>
                hospitalityScopedHref(here, `${TASKS}/tasks/${encodeURIComponent(task.id)}?returnTo=${back}`),
            })
          : emptyState(
              _('hospitality_core.housekeeping.rooms.empty.tasks'),
              _('hospitality_core.housekeeping.rooms.empty.tasksHint'),
            ),
        canAssign
          ? linkButton({
              label: _('hospitality_core.housekeeping.action.create'),
              href: hospitalityScopedHref(
                here,
                recordModalCreateHref(`${TASKS}?${query}`, { kind: 'hospitality.cleaningTask' }),
              ),
              variant: 'secondary',
            })
          : null,
      ])}
    />
  )
}
