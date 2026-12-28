// One room as housekeeping sees it: its facts, its cleaning tasks and the operations it allows.
import { Inline, Stack, Surface, Text } from 'faifo-design'
import type { Translator } from '@faifoapp/ketjs'
import type { ClientPageView } from '../../../../ui/client-page.ts'
import { badge, linkButton, notice as Notice, RecordScreen } from '../../../../ui/page-kit.ts'
import { roomStatusTone } from '../../room-status.ts'
import { roomDialog } from '../room-operations/dialogs.tsx'
import { roomFacts } from './components/room-facts.tsx'
import { roomStatusForm } from './components/room-status-form.tsx'
import { roomTasks } from './components/room-tasks.tsx'
import { roomWork } from './components/room-work.tsx'
import type { RoomPageData } from './room.ts'

const feedback = (_: Translator, { status, errors }: RoomPageData) => {
  // A refusal posts to an address that may still name the last success.
  if (errors.length)
    return <Notice title={_('hospitality_core.feedback.invalid')} message={errors.join(' ')} tone="danger" />
  return status === 'updated' ? (
    <Notice
      title={_('hospitality_core.housekeeping.rooms.feedback.updated')}
      message={_('hospitality_core.housekeeping.rooms.feedback.updatedHint')}
      tone="positive"
    />
  ) : null
}

export const roomPageView: ClientPageView<RoomPageData> = (_, frame, data) => {
  const { room, tasks, work, back } = data
  const open = tasks.filter((task) => task.state === 'todo' || task.state === 'in_progress').length
  return (
    <RecordScreen
      translator={_}
      title={_('hospitality_core.housekeeping.rooms.detail.title', { code: room.code })}
      frame={{ ...frame, chrome: null }}
      meta={
        <Inline
          wrap
          items={[
            badge(_(`hospitality_core.roomStatus.${room.status}`), roomStatusTone(room.status), room.status),
            <Text variant="bodySm">{`${_('hospitality_core.col.capacity')}: ${room.capacity} · ${_('hospitality_core.housekeeping.rooms.metric.openTasks')}: ${open}`}</Text>,
          ]}
        />
      }
      actions={linkButton({
        label: _('hospitality_core.housekeeping.rooms.action.back'),
        href: back,
        variant: 'tertiary',
        icon: 'chevron-left',
      })}
      body={
        <Stack
          items={[
            feedback(_, data),
            roomFacts(_, data),
            roomTasks(_, data),
            work ? <Surface body={<Stack divided items={roomWork(_, work)} />} /> : roomStatusForm(_, data),
            work ? roomDialog(_, work) : null,
          ]}
        />
      }
    />
  )
}
