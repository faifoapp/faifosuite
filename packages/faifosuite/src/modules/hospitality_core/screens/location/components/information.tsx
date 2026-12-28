import { definitionList as DefinitionList } from '../../../../../ui/layout.tsx'
import type { LocationParts } from '../page.tsx'

/** Where the location stands and what is in use in it. */
export const LocationInformation = ({ _, t, page }: LocationParts) => (
  <DefinitionList
    title={page.name}
    items={[
      { key: 'property', term: t('field.property'), value: page.property.name },
      { key: 'code', term: t('field.code'), value: page.code },
      page.kind === 'building'
        ? {
            key: 'floors',
            term: _('hospitality_core.room.metric.floors'),
            value: String(page.activeFloors),
          }
        : { key: 'building', term: t('field.building'), value: page.building ?? '' },
      { key: 'rooms', term: _('hospitality_core.metric.rooms'), value: String(page.activeRooms) },
      {
        key: 'status',
        term: _('hospitality_core.col.status'),
        value: _(page.active ? 'hospitality_core.value.active' : 'hospitality_core.value.inactive'),
      },
    ]}
  />
)
