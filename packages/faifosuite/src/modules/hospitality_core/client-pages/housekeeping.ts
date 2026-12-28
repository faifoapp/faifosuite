import { roomPageView } from '../screens/housekeeping-room/page.tsx'
import { roomBoardView } from '../screens/housekeeping-rooms/page.tsx'
import { recordIslandView } from '../screens/record-island-page.tsx'
import { collection, named, page, record } from './kit.ts'

/** Housekeeping and the services a stay may use. */
export const housekeepingPages = [
  collection('/admin/hospitality/housekeeping', 'screen.cleaningTasks.title'),
  page(
    '/admin/hospitality/housekeeping/tasks/{id}',
    recordIslandView,
    record(named('taskPage.title'), 'hospitality.cleaning-task-page'),
  ),
  page('/admin/hospitality/housekeeping/rooms', roomBoardView, {
    title: named('screen.housekeepingRooms.title'),
    shape: 'board',
  }),
  page('/admin/hospitality/housekeeping/rooms/{id}', roomPageView, {
    title: named('col.room'),
    shape: 'record',
  }),
  collection('/admin/hospitality/services', 'screen.services.title'),
]
