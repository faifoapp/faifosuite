// The notification dialog over the inbox: the whole message, the record it is about, and "mark as read".
import {
  AppSwitcherHelp,
  Badge,
  Button,
  DescriptionList,
  RecordActions,
  Stack,
  Surface,
  Text,
} from 'faifo-design'
import {
  createRecordModal,
  type RecordContext,
  type RecordDefinition,
} from '../../../../ui/client/record-runtime.tsx'
import {
  RecordCloseTrigger,
  RecordFieldForm,
  RecordNavigationLink,
} from '../../../../ui/client/record-form.tsx'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { LIST_HELP_WORDS, listHelpDrawer } from '../../../user_backend/screens/list-help.tsx'
import { inboxGuide } from './help-content.ts'
import { NOTIFICATION_KIND, notificationContextPath } from './paths.ts'
import type { NotificationModalData } from './types.ts'

type Context = RecordContext<NotificationModalData>
const FORM = 'mail-notification-read'
const language = () =>
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi'
const t = (c: Context, key: string) => c.t(`mail_backend.${key}`)

export const notificationModalDefinition: RecordDefinition<NotificationModalData> = {
  kind: NOTIFICATION_KIND,
  size: 'default',
  labels: () => USER_RECORD_LABELS[language()],
  context: {
    route: (id) => `${notificationContextPath(encodeURIComponent(id))}?lang=${language()}`,
    query: ['company', 'branch'],
  },
  title: (c) => c.data.record.title,
  status: (c) => (
    <Badge
      label={t(c, c.data.record.read ? 'state.read' : 'state.unread')}
      tone={c.data.record.read ? 'neutral' : 'info'}
    />
  ),
  body: (c) => {
    const { at, body, kind, target } = c.data.record
    return (
      <>
        <Surface
          body={
            <Stack
              items={[
                <DescriptionList
                  items={[
                    { id: 'target', label: t(c, 'field.target'), value: target || '—' },
                    { id: 'kind', label: t(c, 'field.kind'), value: t(c, `kind.${kind}`) },
                    { id: 'at', label: t(c, 'field.at'), value: at },
                  ]}
                />,
                ...body
                  .split(/\n+/u)
                  .filter((line) => line.trim())
                  .map((line) => <Text>{line}</Text>),
              ]}
            />
          }
        />
        {c.data.permissions.read ? (
          <RecordFieldForm id={FORM} kind={c.kind} command="read" fields={[]} />
        ) : null}
        {listHelpDrawer('mail-notification-help', inboxGuide[c.data.lang], c.data.lang)}
      </>
    )
  },
  actions: (c) => (
    <RecordActions
      actions={[
        <AppSwitcherHelp label={LIST_HELP_WORDS[c.data.lang].trigger} />,
        ...(c.data.record.href
          ? [
              <RecordNavigationLink
                label={t(c, 'action.openRecord')}
                href={c.data.record.href}
                variant="secondary"
              />,
            ]
          : []),
        <RecordCloseTrigger>
          <Button label={c.t('recordModal.close')} variant="secondary" />
        </RecordCloseTrigger>,
        ...(c.data.permissions.read
          ? [
              <Button
                type="submit"
                form={FORM}
                label={t(c, 'action.markRead')}
                variant="primary"
                loading={c.busy}
              />,
            ]
          : []),
      ]}
    />
  ),
  commands: {
    read: {
      fn: 'mail.markInboxRead',
      available: (c) => c.data.permissions.read,
      input: (_form, c) => ({ id: c.data.record.id, readAt: new Date().toISOString() }),
      after: 'close',
    },
  },
}

export const notificationModal = createRecordModal(notificationModalDefinition)
