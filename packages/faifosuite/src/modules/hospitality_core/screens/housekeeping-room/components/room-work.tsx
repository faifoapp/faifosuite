// The room's operations on its own page: the block it is under or the commands it allows, and its history.
import { Badge, LinkButton, RecordForm, Section, Stack, Text } from 'faifo-design'
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { addCalendarDays } from '../../../calendar.ts'
import { commandFields } from '../../room-operations/dialogs.tsx'
import { closedHref, dialogHref, roomCommands, type RoomWork } from '../../room-operations/work.ts'

export const roomWork = (_: Translator, work: RoomWork): TemplateResult[] => {
  const { room, property, blocks, history, address } = work
  const t = (key: string) => _(`hospitality_core.roomOperations.${key}`)
  const time = (value: string) =>
    new Intl.DateTimeFormat(_.locale, {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: property.timezone,
    }).format(new Date(value))
  const block = blocks[0]
  const may = roomCommands(room.status, Boolean(block), work.can)
  const command = (label: string, operation: string, hidden = {}) => (
    <RecordForm
      action={closedHref(address)}
      method="post"
      submitLabel={t(label)}
      submitVariant="primary"
      fields={[]}
      hidden={{ ...commandFields(work), operation, ...hidden }}
    />
  )
  const open = (dialog: string) => <LinkButton href={dialogHref(address, dialog)} label={t(dialog)} />
  const commands = room.active
    ? [
        may.cleaned ? command('cleaned', 'complete-room-cleaning') : null,
        may.inspect ? command('pass', 'inspect-room', { passed: '1' }) : null,
        may.inspect ? open('fail') : null,
        may.block ? open('block') : null,
      ].filter((item) => item !== null)
    : []
  const sections: TemplateResult[] = []
  if (block)
    sections.push(
      <Section
        title={t(block.kind)}
        body={
          <Stack
            items={[
              <Badge label={t(block.kind)} />,
              <Text variant="bodySm">
                {[
                  `${block.dateFrom} → ${addCalendarDays(block.dateTo, -1)}`,
                  block.reason,
                  ...(block.plannedBackAt ? [time(block.plannedBackAt)] : []),
                ].join(' · ')}
              </Text>,
              may.reopen ? open('reopen') : null,
            ]}
          />
        }
      />,
    )
  else if (commands.length) sections.push(<Section title={t('actions')} body={<Stack items={commands} />} />)
  if (history.length)
    sections.push(
      <Section
        title={t('history')}
        body={
          <Stack
            items={history.map((event) => (
              <Text variant="bodySm">
                {[
                  time(event.occurredAt),
                  t(`event.${event.action}`),
                  ...(event.actorId ? [event.actorName ?? event.actorId] : []),
                ].join(' · ')}
              </Text>
            ))}
          />
        }
      />,
    )
  return sections
}
