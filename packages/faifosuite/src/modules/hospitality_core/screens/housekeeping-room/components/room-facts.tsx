// Where the room is, what it is and who is in it.
import { Surface } from 'faifo-design'
import type { Translator } from '@faifoapp/ketjs'
import { definitionList as DefinitionList, linkButton, stack } from '../../../../../ui/page-kit.ts'
import type { RoomPageData } from '../room.ts'

export const roomFacts = (_: Translator, { room, guest }: RoomPageData) => {
  const place = [room.building?.name ?? room.building?.code, room.floor?.name ?? room.floor?.code]
    .filter(Boolean)
    .join(' · ')
  return (
    <Surface
      title={_('hospitality_core.housekeeping.rooms.section.information')}
      description={_('hospitality_core.housekeeping.rooms.section.informationHint')}
      body={stack([
        <DefinitionList
          title={room.name}
          items={[
            {
              key: 'property',
              term: _('hospitality_core.menu.properties'),
              value: room.property?.name ?? room.property?.code ?? room.propertyId,
            },
            {
              key: 'room-type',
              term: _('hospitality_core.col.roomType'),
              value: room.roomType?.name ?? room.roomType?.code ?? room.roomTypeId,
            },
            { key: 'location', term: _('hospitality_core.col.location'), value: place || '—' },
            ...(guest
              ? [
                  {
                    key: 'guest',
                    term: _('hospitality_core.reservation.field.guest'),
                    value: guest.name ?? _('hospitality_core.board.guestUnavailable'),
                  },
                ]
              : []),
            {
              key: 'note',
              term: _('hospitality_core.housekeeping.field.notes'),
              value: room.note || '—',
            },
          ]}
        />,
        guest?.href
          ? linkButton({
              label: _(
                guest.move
                  ? 'hospitality_core.board.moveGuest'
                  : 'hospitality_core.housekeeping.rooms.action.openStay',
              ),
              href: guest.href,
              variant: 'secondary',
            })
          : null,
      ])}
    />
  )
}
