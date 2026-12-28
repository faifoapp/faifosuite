// The board's rooms, one panel per floor, or one panel of the rooms to make ready first.
import {
  Badge,
  CardGrid,
  ContentCard,
  EmptyState,
  Inline,
  LinkButton,
  Stack,
  Surface,
  Text,
} from 'faifo-design'
import type { Translator } from '@faifoapp/ketjs'
import { roomStatusTone } from '../../../room-status.ts'
import type { RoomBoard } from '../board.ts'
import type { BoardHref } from '../board-href.ts'

export const roomStatusBadge = (_: Translator, status: string) => (
  <Badge label={_(`hospitality_core.roomStatus.${status}`)} tone={roomStatusTone(status)} />
)

export const roomFloors = (_: Translator, board: RoomBoard, at: BoardHref) => {
  const t = (key: string) => _(`hospitality_core.board.${key}`)
  const { rows, selected, query } = board
  if (!rows.length)
    return (
      <EmptyState
        title={t('empty')}
        message={t('emptyHint')}
        actions={
          <LinkButton
            label={t('reset')}
            href={at({ floor: null, state: null, q: null, page: null, peek: null })}
          />
        }
      />
    )
  const floors =
    query.state === 'priority'
      ? [{ title: t('priority'), rooms: rows }]
      : [...new Set(rows.map((row) => row.floorId ?? ''))].map((floorId) => {
          const rooms = rows.filter((row) => (row.floorId ?? '') === floorId)
          return { title: rooms[0]?.floor?.name ?? t('noFloor'), rooms }
        })
  return (
    <Stack
      items={floors.map(({ title, rooms }) => (
        <Surface
          title={title}
          body={
            <CardGrid
              minimum="compact"
              items={rooms}
              id={(room) => room.id}
              card={(room) => (
                <ContentCard
                  title={room.code}
                  summary={room.roomType?.name ?? room.name}
                  status={
                    <Inline
                      items={[
                        roomStatusBadge(_, room.status),
                        room.arrivingAt && room.status !== 'available' ? (
                          <Badge label={t('priorityBadge')} tone="danger" />
                        ) : null,
                      ]}
                    />
                  }
                  body={
                    room.arrivingAt ? (
                      <Text variant="bodySm">{`${t('arrival')} · ${room.arrivingAt}`}</Text>
                    ) : undefined
                  }
                  href={at({ peek: room.id })}
                  selected={room.id === selected?.id}
                  padding="compact"
                />
              )}
            />
          }
        />
      ))}
    />
  )
}
