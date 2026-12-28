// The delivery dialog over the outbox: how one email is doing, then send it again or stop it.
// The rendered subject and body are private, so the dialog says so rather than show them.
import {
  AppSwitcherHelp,
  Badge,
  Button,
  DescriptionList,
  Notice,
  RecordActions,
  Stack,
  Surface,
} from 'faifo-design'
import {
  createRecordModal,
  type RecordContext,
  type RecordDefinition,
} from '../../../../ui/client/record-runtime.tsx'
import {
  RecordCloseTrigger,
  RecordDialogTrigger,
  RecordFieldForm,
} from '../../../../ui/client/record-form.tsx'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { LIST_HELP_WORDS, listHelpDrawer } from '../../../user_backend/screens/list-help.tsx'
import { DELIVERY_TONES } from './components/columns.ts'
import { outboxGuide } from './help-content.ts'
import { DELIVERY_KIND, deliveryContextPath } from './paths.ts'
import type { DeliveryModalData } from './types.ts'

type Context = RecordContext<DeliveryModalData>
const RETRY_FORM = 'mail-delivery-retry'
const CANCEL_FORM = 'mail-delivery-cancel'
const language = () =>
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi'
const t = (c: Context, key: string) => c.t(`mail_transport_backend.${key}`)

const facts = (c: Context) => {
  const { attempts, providerId, queuedAt, recipients, sentAt, target } = c.data.record
  return (
    <DescriptionList
      items={(
        [
          ['recipients', recipients],
          ['target', target],
          ['queuedAt', queuedAt],
          ['sentAt', sentAt],
          ['attempts', attempts],
          ['providerId', providerId],
        ] as const
      ).map(([id, value]) => ({ id, label: t(c, `field.${id}`), value: value || '—' }))}
    />
  )
}

export const deliveryModalDefinition: RecordDefinition<DeliveryModalData> = {
  kind: DELIVERY_KIND,
  size: 'default',
  labels: () => USER_RECORD_LABELS[language()],
  context: {
    route: (id) => `${deliveryContextPath(encodeURIComponent(id))}?lang=${language()}`,
    query: ['company', 'branch'],
  },
  title: (c) => c.data.record.title,
  description: (c) => t(c, 'private'),
  status: (c) => (
    <Badge
      label={t(c, `state.${c.data.record.state}`)}
      tone={DELIVERY_TONES[c.data.record.state] ?? 'neutral'}
    />
  ),
  body: (c) => (
    <>
      <Stack
        items={[
          c.data.record.failed ? (
            <Notice tone="danger" title={t(c, 'failure')} message={t(c, 'failureHint')} />
          ) : null,
          <Surface body={facts(c)} />,
          c.data.permissions.retry ? (
            <RecordFieldForm id={RETRY_FORM} kind={c.kind} command="retry" fields={[]} />
          ) : null,
        ]}
      />
      {listHelpDrawer('mail-delivery-help', outboxGuide[c.data.lang], c.data.lang)}
    </>
  ),
  actions: (c) => (
    <RecordActions
      actions={[
        <AppSwitcherHelp label={LIST_HELP_WORDS[c.data.lang].trigger} />,
        ...(c.data.permissions.cancel
          ? [
              <RecordDialogTrigger dialog="cancel">
                <Button label={t(c, 'cancel')} variant="secondary" disabled={c.busy} />
              </RecordDialogTrigger>,
            ]
          : []),
        <RecordCloseTrigger>
          <Button label={c.t('recordModal.close')} variant="secondary" />
        </RecordCloseTrigger>,
        ...(c.data.permissions.retry
          ? [
              <Button
                type="submit"
                form={RETRY_FORM}
                label={t(c, 'retry')}
                variant="primary"
                loading={c.busy}
              />,
            ]
          : []),
      ]}
    />
  ),
  dialogs: {
    cancel: {
      title: (c) => t(c, 'cancelTitle'),
      visible: (c) => c.data.permissions.cancel,
      view: (c) => <RecordFieldForm id={CANCEL_FORM} kind={c.kind} command="cancel" fields={[]} />,
      confirmation: {
        message: (c) => t(c, 'cancelConfirm'),
        label: (c) => t(c, 'cancel'),
        cancelLabel: (c) => t(c, 'back'),
        form: () => CANCEL_FORM,
        command: 'cancel',
        variant: 'destructive',
        disabled: (c) => c.busy || !c.data.permissions.cancel,
      },
    },
  },
  commands: {
    retry: {
      fn: 'mail_transport.retry',
      available: (c) => c.data.permissions.retry,
      input: (_form, c) => ({ id: c.data.record.id }),
      after: 'close',
    },
    cancel: {
      fn: 'mail_transport.cancel',
      available: (c) => c.data.permissions.cancel,
      input: (_form, c) => ({ id: c.data.record.id }),
      after: 'close',
    },
  },
}

export const deliveryModal = createRecordModal(deliveryModalDefinition)
