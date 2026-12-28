// biome-ignore-all lint/plugin/no-raw-jsx-tag: pending kit work — a #1044 workbench whose ConfirmDialog submits a hand-written hidden form — needs a kit confirm form
// The dialog the address opens on a room: block, reopen, failed inspection, or marking it ready.
import { ConfirmDialog, Dialog, LinkButton, RecordForm, Stack, Text } from 'faifo-design'
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { addCalendarDays } from '../../calendar.ts'
import { closedHref, dialogHref, pageUrl, roomCommands, type RoomWork } from './work.ts'

/** The fields every command of the room carries. */
export const commandFields = ({ room, requestKey }: RoomWork) => ({
  roomId: room.id,
  expectedVersion: String(room.version ?? 0),
  requestKey,
})

const blockDialog = (_: Translator, work: RoomWork, kind: 'ooo' | 'oos') => {
  const t = (key: string) => _(`hospitality_core.roomOperations.${key}`)
  const { address, today, errors, attempted } = work
  const action = closedHref(address)
  return (
    <Dialog
      id="hospitality-room-block"
      title={t('block')}
      unsavedPrompt={t('unsaved')}
      closeHref={action}
      closeLabel={t('cancel')}
      body={
        <Stack
          items={[
            <Stack
              items={(['ooo', 'oos'] as const).map((option) => (
                <LinkButton
                  href={dialogHref(address, 'block', option)}
                  label={t(option)}
                  variant={kind === option ? 'primary' : 'secondary'}
                />
              ))}
            />,
            <Text variant="bodySm">{t(kind === 'ooo' ? 'oooHint' : 'oosHint')}</Text>,
            <RecordForm
              action={action}
              method="post"
              errors={errors}
              initialDraft={Boolean(attempted)}
              submitLabel={t('block')}
              submitVariant="primary"
              hidden={{
                ...commandFields(work),
                operation: 'block-room',
                kind,
                dateFrom: today,
                dateTo: addCalendarDays(today, 1),
              }}
              fields={[
                kind === 'ooo'
                  ? {
                      id: 'block-until',
                      layout: 'inline',
                      name: 'until',
                      type: 'date',
                      locale: _.locale === 'en' ? 'en' : 'vi',
                      label: t('until'),
                      value: attempted?.until ?? today,
                      min: today,
                      required: true,
                    }
                  : {
                      id: 'block-back',
                      layout: 'inline',
                      name: 'backLocal',
                      type: 'time',
                      label: t('back'),
                      value: attempted?.backLocal,
                      required: true,
                    },
                {
                  id: 'block-reason',
                  layout: 'inline',
                  name: 'reason',
                  type: 'textarea',
                  label: t('reason'),
                  value: attempted?.reason,
                  required: true,
                },
              ]}
            />,
          ]}
        />
      }
    />
  )
}

const failedInspectionDialog = (_: Translator, work: RoomWork) => {
  const t = (key: string) => _(`hospitality_core.roomOperations.${key}`)
  const action = closedHref(work.address)
  return (
    <Dialog
      id="hospitality-room-inspection-failed"
      title={t('fail')}
      unsavedPrompt={t('unsaved')}
      closeHref={action}
      closeLabel={t('cancel')}
      body={
        <RecordForm
          action={action}
          method="post"
          errors={work.errors}
          initialDraft={Boolean(work.attempted)}
          submitLabel={t('fail')}
          hidden={{ ...commandFields(work), operation: 'inspect-room', passed: '0' }}
          fields={[
            {
              id: 'inspection-reason',
              layout: 'inline',
              name: 'reason',
              type: 'textarea',
              label: t('reason'),
              value: work.attempted?.reason,
              required: true,
            },
          ]}
        />
      }
    />
  )
}

const reopenDialog = (_: Translator, work: RoomWork, blockId: string) => {
  const t = (key: string) => _(`hospitality_core.roomOperations.${key}`)
  const action = closedHref(work.address)
  const { expectedVersion, requestKey } = commandFields(work)
  return (
    <>
      <form id="room-reopen-form" action={action} method="post">
        <input type="hidden" name="operation" value="reopen-room" autocomplete="off" />
        <input type="hidden" name="id" value={blockId} autocomplete="off" />
        <input type="hidden" name="expectedVersion" value={expectedVersion} autocomplete="off" />
        <input type="hidden" name="requestKey" value={requestKey} autocomplete="off" />
      </form>
      <ConfirmDialog
        id="room-reopen-confirm"
        title={t('reopen')}
        message={t('reopenHint')}
        closeHref={action}
        closeLabel={t('cancel')}
        confirmLabel={t('reopen')}
        confirmForm="room-reopen-form"
      />
    </>
  )
}

const readyDialog = (_: Translator, work: RoomWork, dialog: 'cleaned' | 'pass') => {
  const t = (key: string) => _(`hospitality_core.roomOperations.${key}`)
  const action = closedHref(work.address)
  return (
    <Dialog
      id="hospitality-room-ready"
      title={t(dialog)}
      closeHref={action}
      closeLabel={t('cancel')}
      body={
        <RecordForm
          action={action}
          method="post"
          errors={work.errors}
          submitLabel={t(dialog)}
          submitVariant="primary"
          hidden={{
            ...commandFields(work),
            operation: dialog === 'pass' ? 'inspect-room' : 'complete-room-cleaning',
            passed: '1',
          }}
          fields={[]}
        />
      }
    />
  )
}

/** The open dialog, or nothing when the address opens none or the room no longer allows it. */
export const roomDialog = (_: Translator, work: RoomWork): TemplateResult | null => {
  const query = pageUrl(work.address).searchParams
  const block = work.blocks[0]
  const may = roomCommands(work.room.status, Boolean(block), work.can)
  switch (query.get('dialog')) {
    case 'block':
      // Occupied and closed rooms offer no button for it; an address that opens it anyway is refused on saving.
      return work.can.blockRoom && !block
        ? blockDialog(_, work, (work.attempted?.kind ?? query.get('kind')) === 'oos' ? 'oos' : 'ooo')
        : null
    case 'fail':
      return may.inspect ? failedInspectionDialog(_, work) : null
    case 'reopen':
      return may.reopen && block ? reopenDialog(_, work, block.id) : null
    case 'cleaned':
      return may.cleaned ? readyDialog(_, work, 'cleaned') : null
    case 'pass':
      return may.inspect ? readyDialog(_, work, 'pass') : null
    default:
      return null
  }
}
