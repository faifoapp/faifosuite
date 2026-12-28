import { createPageView } from '../screens/create/page.tsx'
import { inventoryPageView } from '../screens/inventory/page.tsx'
import { locationPageView } from '../screens/location/page.tsx'
import { propertyPageView } from '../screens/property/page.tsx'
import { recordIslandView } from '../screens/record-island-page.tsx'
import { collection, named, page, record } from './kit.ts'

/** Properties, their rooms, and what a room is sold for. */
export const propertyPages = [
  collection('/admin/hospitality/properties', 'screen.properties.title'),
  collection('/admin/hospitality/rooms', 'screen.rooms.title'),
  collection('/admin/hospitality/room-types', 'screen.roomTypes.title'),
  collection('/admin/hospitality/amenities', 'screen.amenities.title'),
  collection('/admin/hospitality/policies', 'screen.policies.title'),
  collection('/admin/hospitality/rate-plans', 'screen.ratePlans.title'),
  page('/admin/hospitality/inventory', inventoryPageView, {
    title: named('screen.inventory.title'),
    shape: 'board',
  }),
  // A create page comes before the record it would otherwise be taken for.
  page('/admin/hospitality/properties/new', createPageView, record(named('property.create.title'))),
  page('/admin/hospitality/rooms/new', createPageView, record(named('room.create.title'))),
  page('/admin/hospitality/room-types/new', createPageView, record(named('roomType.create.title'))),
  page('/admin/hospitality/properties/{id}', propertyPageView, record(named('screen.property.title'))),
  page(
    '/admin/hospitality/rooms/{id}',
    recordIslandView,
    record(named('screen.room.title'), 'hospitality.room-page'),
  ),
  page(
    '/admin/hospitality/room-types/{id}',
    recordIslandView,
    record(named('screen.roomType.title'), 'hospitality.roomType-page'),
  ),
  page('/admin/hospitality/buildings/{id}', locationPageView, record(named('screen.building.title'))),
  page('/admin/hospitality/levels/{id}', locationPageView, record(named('screen.floor.title'))),
]
