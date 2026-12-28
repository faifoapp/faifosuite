// Taking a room out of service or back, for a reader who may set its status but not run its operations.
import { RecordForm, Surface } from 'faifo-design'
import type { Translator } from '@faifoapp/ketjs'
import type { RoomPageData } from '../room.ts'

export const roomStatusForm = (_: Translator, data: RoomPageData) => {
  const { room, address, attempted, canSetStatus } = data
  const t = (key: string) => _(`hospitality_core.housekeeping.rooms.${key}`)
  if (!canSetStatus) return null
  const hidden = { operation: 'set-status', expectedStatus: room.status, lang: _.locale }
  if (room.status === 'available' || room.status === 'dirty')
    return (
      <Surface
        title={t('section.service')}
        description={t('section.serviceHint')}
        body={
          <RecordForm
            action={address}
            method="post"
            submitLabel={t('action.takeOut')}
            unsavedPrompt={_('hospitality_core.roomOperations.unsaved')}
            initialDraft={Boolean(attempted)}
            submitVariant="destructive"
            hidden={hidden}
            fields={[
              {
                id: 'housekeeping-room-status',
                name: 'status',
                layout: 'inline',
                label: t('field.targetStatus'),
                type: 'select',
                value: attempted?.status ?? 'maintenance',
                required: true,
                options: ['maintenance', 'out_of_order'].map((value) => ({
                  value,
                  label: _(`hospitality_core.roomStatus.${value}`),
                })),
              },
              {
                id: 'housekeeping-room-note',
                name: 'note',
                layout: 'inline',
                label: t('field.reason'),
                type: 'textarea',
                required: true,
                span: 'full',
                value: attempted?.note,
              },
            ]}
          />
        }
      />
    )
  if (room.status === 'maintenance' || room.status === 'out_of_order')
    return (
      <Surface
        title={t('section.release')}
        description={t('section.releaseHint')}
        body={
          <RecordForm
            action={address}
            method="post"
            submitLabel={t('action.release')}
            submitVariant="primary"
            hidden={{ ...hidden, status: 'dirty' }}
            fields={[]}
          />
        }
      />
    )
  return null
}
