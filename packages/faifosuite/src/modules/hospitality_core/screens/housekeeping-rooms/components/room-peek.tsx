// The selected room beside the board: its state, its work, its guests and what the reader may do next.
import { ActionGroup, DescriptionList, LinkButton, Notice, Peek, Section, Stack, Text } from 'faifo-design'
import type { Translator } from '@faifoapp/ketjs'
import {
  recordModalClosedHref,
  recordModalCreateHref,
  recordModalHref,
} from '../../../../../ui/record-islands.tsx'
import { addCalendarDays } from '../../../calendar.ts'
import { closedHref, dialogHref, pageUrl, roomCommands, type RoomWork } from '../../room-operations/work.ts'
import { hospitalityScopedHref } from '../../scoped-href.ts'
import type { RoomBoard, RoomBoardPageData, RoomGuests } from '../board.ts'
import type { BoardHref } from '../board-href.ts'
import { roomStatusBadge } from './room-floors.tsx'

type SelectedRoom = NonNullable<RoomBoard['selected']>
type Time = (value: string) => string

const roomFacts = (_: Translator, room: SelectedRoom, time: Time) => {
  const t = (key: string) => _(`hospitality_core.board.${key}`)
  const { latestOperation: latest, block } = room
  return (
    <DescriptionList
      columns={1}
      items={[
        { id: 'name', label: _('hospitality_core.col.name'), value: room.name },
        { id: 'type', label: _('hospitality_core.col.roomType'), value: room.roomType?.name ?? '—' },
        {
          id: 'floor',
          label: t('floor'),
          value: [room.building?.name, room.floor?.name].filter(Boolean).join(' · ') || '—',
        },
        ...(room.arrivingAt ? [{ id: 'arrival', label: t('arrival'), value: room.arrivingAt }] : []),
        ...(room.departingAt
          ? [{ id: 'departure', label: t('departure'), value: time(room.departingAt) }]
          : []),
        ...(latest
          ? [
              {
                id: 'latest',
                label: t('latestOperation'),
                value: [
                  _(`hospitality_core.roomOperations.event.${latest.action}`),
                  time(latest.occurredAt),
                  latest.actorName ?? _('hospitality_core.collection.history.system'),
                ].join(' · '),
              },
            ]
          : []),
        { id: 'capacity', label: _('hospitality_core.col.capacity'), value: String(room.capacity) },
        {
          id: 'tasks',
          label: t('tasks'),
          value: room.tasks.length ? (
            <Stack
              items={room.tasks.map((task) => (
                <Text variant="bodySm">
                  {[
                    _(`hospitality_core.cleaningType.${task.taskType}`),
                    task.assigneeName ?? t('unassigned'),
                    _(`hospitality_core.cleaningState.${task.state}`),
                  ].join(' · ')}
                </Text>
              ))}
            />
          ) : (
            t('noTasks')
          ),
        },
        ...(block
          ? [
              {
                id: 'block',
                label: _(`hospitality_core.roomOperations.${block.kind}`),
                value: [
                  block.reason,
                  `${block.dateFrom} → ${addCalendarDays(block.dateTo, -1)}`,
                  ...(block.plannedBackAt ? [time(block.plannedBackAt)] : []),
                ].join(' · '),
              },
            ]
          : []),
      ]}
    />
  )
}

const roomGuests = (_: Translator, guests: RoomGuests, time: Time) => {
  const t = (key: string) => _(`hospitality_core.board.${key}`)
  const steps = { move: 'moveGuest', review: 'reviewHeldGuest', view: 'viewGuestRecord' }
  return (
    <Section
      title={t('guestContext')}
      body={
        <Stack
          items={[
            ...guests.allocations.map((item) => (
              <Stack
                items={[
                  <Text variant="bodySm">
                    {`${t(item.kind === 'occupied' ? 'inHouseGuest' : 'heldGuest')} · ${item.code}`}
                  </Text>,
                  <Text variant="bodySm">{item.guestName ?? t('guestUnavailable')}</Text>,
                  <Text variant="bodySm" tone="muted">
                    {`${time(item.checkIn)} → ${time(item.checkOut)}${item.expectedArrivalTime ? ` · ${t('expectedArrival')} ${item.expectedArrivalTime}` : ''}`}
                  </Text>,
                  item.href ? <LinkButton href={item.href} label={t(steps[item.action ?? 'view'])} /> : null,
                ]}
              />
            )),
            guests.partial ? (
              <Notice
                tone="warning"
                title={t('guestContextPartialTitle')}
                message={t('guestContextPartial')}
              />
            ) : null,
            <Text variant="bodySm" tone="muted">
              {t('guestBlockGuidance')}
            </Text>,
          ]}
        />
      }
    />
  )
}

/** The commands of the selected room, each opening its dialog on the board. */
const roomActions = (_: Translator, room: SelectedRoom, work: RoomWork, canAssign: boolean) => {
  const t = (key: string) => _(`hospitality_core.roomOperations.${key}`)
  const board = recordModalClosedHref(pageUrl(work.address))
  const blocked = work.blocks.length > 0
  const may = roomCommands(room.status, blocked, work.can)
  const open = (dialog: string, primary = false) => (
    <LinkButton
      href={dialogHref(board, dialog)}
      label={t(dialog)}
      {...(primary ? { variant: 'primary' as const } : {})}
    />
  )
  const create = pageUrl(closedHref(board))
  create.searchParams.set('room', room.id)
  return (
    <ActionGroup
      actions={[
        may.reopen ? open('reopen', true) : null,
        !blocked && canAssign && room.status !== 'inspection' ? (
          <LinkButton
            href={recordModalCreateHref(create, { kind: 'hospitality.cleaningTask' })}
            label={_('hospitality_core.board.assign')}
          />
        ) : null,
        may.cleaned ? open('cleaned', true) : null,
        may.inspect ? open('pass', true) : null,
        may.inspect ? open('fail') : null,
        may.block ? open('block') : null,
      ].filter((action) => action !== null)}
    />
  )
}

export const roomPeek = (_: Translator, data: RoomBoardPageData, at: BoardHref) => {
  const { board, address, guests, work, canAssign = false } = data
  const { selected, property, rows } = board
  if (!selected) return null
  const t = (key: string) => _(`hospitality_core.board.${key}`)
  const time: Time = (value) =>
    new Intl.DateTimeFormat(_.locale, {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: property?.timezone ?? 'UTC',
    }).format(new Date(value))
  const index = rows.findIndex((row) => row.id === selected.id)
  const step = (offset: number) => {
    const row = index >= 0 ? rows[index + offset] : null
    return { label: t(offset < 0 ? 'previous' : 'next'), href: row ? at({ peek: row.id }) : null }
  }
  const here = at({ peek: selected.id })
  return (
    <Peek
      id="hospitality-room-peek"
      title={selected.code}
      eyebrow={[property?.name, selected.floor?.name].filter(Boolean).join(' · ')}
      status={roomStatusBadge(_, selected.status)}
      closeLabel={t('close')}
      closeHref={at({ peek: null })}
      previous={step(-1)}
      next={step(1)}
      record={{
        label: t('record'),
        href: recordModalHref(here, { kind: 'hospitality.room', id: selected.id }),
      }}
      body={
        <Stack
          items={[
            roomFacts(_, selected, time),
            property?.inspectionRequired && ['dirty', 'cleaning'].includes(selected.status) ? (
              <Text variant="bodySm" tone="muted">
                {t('inspection')}
              </Text>
            ) : null,
            guests && (guests.allocations.length || guests.partial) ? roomGuests(_, guests, time) : null,
          ]}
        />
      }
      actions={
        work ? (
          roomActions(_, selected, work, canAssign)
        ) : (
          <LinkButton
            label={t('operations')}
            href={hospitalityScopedHref(
              pageUrl(address),
              `/admin/hospitality/housekeeping/rooms/${encodeURIComponent(selected.id)}?returnTo=${encodeURIComponent(here)}`,
            )}
          />
        )
      }
    />
  )
}
