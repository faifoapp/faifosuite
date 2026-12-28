// The identity dialog over the list: link a person to an outside account, or read one link and remove it.
import {
  AppSwitcherHelp,
  Button,
  DescriptionList,
  RecordActions,
  Surface,
  type FieldProps,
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
import { recordRelationField } from '../../../../ui/client/record-relation-field.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { LIST_HELP_WORDS, listHelpDrawer } from '../../../user_backend/screens/list-help.tsx'
import { identityForm } from './form.ts'
import { identityGuide } from './help-content.ts'
import { IDENTITY_KIND, identityContextPath } from './paths.ts'
import type { IdentityModalData } from './types.ts'

type Context = RecordContext<IdentityModalData>
const FORM = 'oauth-identity-form'
const UNLINK_FORM = 'oauth-identity-unlink'
const language = () =>
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi'
const t = (c: Context, key: string) => c.t(`oauth_backend.${key}`)

const field = (
  c: Context,
  name: 'providerId' | 'userId' | 'subject' | 'email' | 'displayName' | 'preferredUsername',
  props: Partial<FieldProps> = {},
): FieldProps => ({
  id: `${FORM}-${name}`,
  name,
  label: t(c, `field.${name === 'providerId' ? 'provider' : name === 'userId' ? 'user' : name}`),
  value: c.draft(name, c.data.record[name]),
  error: c.fieldError(name),
  disabled: c.busy,
  ...props,
})

const linkFields = (c: Context): FieldProps[] => [
  field(c, 'providerId', {
    type: 'select',
    required: true,
    options: [
      ...(c.data.record.providerId ? [] : [{ value: '', label: t(c, 'link.choose') }]),
      ...c.data.choices.providers,
    ],
  }),
  recordRelationField(c, field(c, 'userId', { required: true }), c.data.choices.users),
  field(c, 'subject', { required: true, help: t(c, 'identities.subjectHelp'), span: 'full' }),
  field(c, 'email', { type: 'email', help: t(c, 'identities.emailHelp') }),
  field(c, 'displayName'),
  field(c, 'preferredUsername'),
]

const facts = (c: Context) => {
  const { provider, subject, email, displayName, preferredUsername, lastLogin } = c.data.record
  return (
    <DescriptionList
      items={(
        [
          ['provider', provider],
          ['subject', subject],
          ['email', email],
          ['displayName', displayName],
          ['preferredUsername', preferredUsername],
          ['lastLogin', lastLogin],
        ] as const
      ).map(([id, value]) => ({ id, label: t(c, `field.${id}`), value: value || '—' }))}
    />
  )
}

export const identityModalDefinition: RecordDefinition<IdentityModalData> = {
  kind: IDENTITY_KIND,
  size: 'default',
  labels: () => USER_RECORD_LABELS[language()],
  context: {
    route: (id, creating) =>
      `${identityContextPath(creating ? 'new' : encodeURIComponent(id))}?lang=${language()}`,
    query: ['company', 'branch', 'provider', 'user'],
  },
  title: (c) => (c.creating ? t(c, 'identities.link') : c.data.record.user),
  description: (c) => (c.creating ? t(c, 'identities.linkHint') : null),
  body: (c) => (
    <>
      <Surface
        body={
          c.creating ? (
            <RecordFieldForm
              kind={c.kind}
              id={FORM}
              command="link"
              columns={2}
              fields={linkFields(c)}
              noValidate
            />
          ) : (
            facts(c)
          )
        }
      />
      {listHelpDrawer('oauth-identity-record-help', identityGuide[c.data.lang], c.data.lang)}
    </>
  ),
  actions: (c) => (
    <RecordActions
      actions={[
        <AppSwitcherHelp label={LIST_HELP_WORDS[c.data.lang].trigger} />,
        ...(!c.creating && c.data.permissions.unlink
          ? [
              <RecordDialogTrigger dialog="unlink">
                <Button label={t(c, 'action.unlink')} variant="secondary" disabled={c.busy} />
              </RecordDialogTrigger>,
            ]
          : []),
        <RecordCloseTrigger>
          <Button label={c.creating ? t(c, 'action.cancel') : c.t('recordModal.close')} variant="secondary" />
        </RecordCloseTrigger>,
        ...(c.creating
          ? [
              <Button
                type="submit"
                form={FORM}
                label={t(c, 'action.link')}
                variant="primary"
                loading={c.busy}
              />,
            ]
          : []),
      ]}
    />
  ),
  dialogs: {
    unlink: {
      title: (c) => t(c, 'identities.unlinkTitle'),
      view: (c) => <RecordFieldForm id={UNLINK_FORM} kind={c.kind} command="unlink" fields={[]} />,
      confirmation: {
        message: (c) => t(c, 'identities.unlinkConfirm'),
        label: (c) => t(c, 'action.unlink'),
        cancelLabel: (c) => t(c, 'action.cancel'),
        form: () => UNLINK_FORM,
        command: 'unlink',
        variant: 'destructive',
        disabled: (c) => c.busy || !c.data.permissions.unlink,
      },
    },
  },
  commands: {
    link: {
      fn: 'oauth.linkIdentity',
      form: identityForm,
      available: (c) => c.data.permissions.link,
      input: (form, c) => {
        const value = (name: string) => String(form.get(name) ?? '')
        return {
          id: c.data.record.id,
          providerId: value('providerId'),
          userId: value('userId'),
          subject: value('subject'),
          email: value('email') || null,
          displayName: value('displayName') || null,
          preferredUsername: value('preferredUsername') || null,
        }
      },
      after: 'close',
    },
    unlink: {
      fn: 'oauth.unlinkIdentity',
      available: (c) => c.data.permissions.unlink,
      input: (_form, c) => ({ id: c.data.record.id }),
      after: 'close',
    },
  },
}

export const identityModal = createRecordModal(identityModalDefinition)
