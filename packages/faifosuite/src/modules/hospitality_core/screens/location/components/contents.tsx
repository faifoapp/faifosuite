import { dataTable, emptyState, Section } from '../../../../../ui/page-kit.ts'
import { floorColumns, roomColumns } from '../../location-columns.tsx'
import type { LocationParts } from '../page.tsx'

/** The floors of a building or the rooms of a floor. A row opens its record over the list that owns it. */
export const LocationContents = ({ _, t, href, page }: LocationParts) => {
  const { contents, property } = page
  if ('floors' in contents)
    return (
      <Section
        title={t('section.floors')}
        body={
          contents.floors.length
            ? dataTable(_, {
                columns: floorColumns(_),
                rows: contents.floors,
                id: (row) => row.id,
                rowHref: (row) =>
                  href(`/admin/hospitality/properties/${encodeURIComponent(property.id)}`, {
                    section: 'structure',
                    record: `hospitality.floor:${row.id}`,
                  }),
              })
            : emptyState(t('empty.floors'), t('empty.floorsHint'))
        }
      />
    )
  return (
    <Section
      title={t('section.rooms')}
      body={
        contents.rooms.length
          ? dataTable(_, {
              columns: roomColumns(_),
              rows: contents.rooms,
              id: (row) => row.id,
              rowHref: (row) =>
                href('/admin/hospitality/rooms', {
                  property: property.id,
                  record: `hospitality.room:${row.id}`,
                }),
            })
          : emptyState(t('empty.rooms'), t('empty.roomsHint'))
      }
    />
  )
}
