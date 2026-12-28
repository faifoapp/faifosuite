// The provider dialog over the list: create, edit, archive and restore.
import { AppSwitcherHelp, Badge, Button, Notice, RecordActions, Stack, Surface } from 'faifo-design'
import {
  createRecordModal,
  type RecordContext,
  type RecordDefinition,
  type RecordDialog,
} from '../../../../ui/client/record-runtime.tsx'
import {
  RecordCloseTrigger,
  RecordDialogTrigger,
  RecordFieldForm,
  RecordNavigationLink,
} from '../../../../ui/client/record-form.tsx'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { LIST_HELP_WORDS, listHelpDrawer } from '../../../user_backend/screens/list-help.tsx'
import { IDENTITIES_PATH } from '../identities/paths.ts'
import { PROVIDER_FORM_ID, ProviderFields } from './components/provider-fields.tsx'
import { providerForm } from './form.ts'
import { providerGuide } from './help-content.ts'
import { callbackUri, PROVIDER_KIND, providerContextPath } from './paths.ts'
import type { ProviderModalData } from './types.ts'

type Context = RecordContext<ProviderModalData>
const language = () =>
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi'
const t = (c: Context, key: string) => c.t(`oauth_backend.${key}`)

const lifecycle = (name: 'archive' | 'restore'): RecordDialog<ProviderModalData> => ({
  title: (c) => t(c, `providers.${name}Title`),
  view: (c) => <RecordFieldForm id={`oauth-provider-${name}`} kind={c.kind} command={name} fields={[]} />,
  confirmation: {
    message: (c) => t(c, `providers.${name}Confirm`),
    label: (c) => t(c, `action.${name}`),
    cancelLabel: (c) => t(c, 'action.cancel'),
    form: () => `oauth-provider-${name}`,
    command: name,
    variant: name === 'archive' ? 'destructive' : 'primary',
    disabled: (c) => c.busy || !c.data.permissions.archive,
  },
})

const setActive = (active: boolean) => ({
  fn: 'oauth.archiveProvider',
  available: (c: Context) => c.data.permissions.archive,
  input: (_form: FormData, c: Context) => ({ id: c.data.record.id, active }),
  after: 'reload' as const,
})

/** What the form holds; a brokered provider keeps the settings its receiver fixes and the form hides. */
export const providerInput = (form: FormData, c: Pick<Context, 'data'>, origin: string) => {
  const { record, brokered } = c.data
  const value = (name: string) => String(form.get(name) ?? '').trim()
  const code = value('code').toLowerCase()
  return {
    id: record.id,
    protocol: record.protocol,
    active: record.active,
    name: value('name'),
    code,
    issuer: value('issuer'),
    clientId: value('clientId'),
    clientAuthMethod: brokered ? record.clientAuthMethod : value('clientAuthMethod'),
    clientSecretEnv: brokered ? (record.clientSecretEnv ?? null) : value('clientSecretEnv') || null,
    redirectUri: value('redirectUri') || (code && !brokered ? callbackUri(origin, code) : ''),
    scopes: value('scopes'),
    allowedAlgorithms: value('allowedAlgorithms'),
    sequence: Number(value('sequence') || 10),
    allowLinking: form.has('allowLinking'),
    autoProvision: !brokered && form.has('autoProvision'),
    requireVerifiedEmail: form.has('requireVerifiedEmail'),
    defaultCompanyId: value('defaultCompanyId') || null,
    defaultRoleId: brokered ? null : value('defaultRoleId') || null,
  }
}

const save = {
  fn: 'oauth.saveProvider',
  form: providerForm,
  available: (c: Context) => c.data.permissions.edit,
  input: (form: FormData, c: Context) => providerInput(form, c, location.origin),
  after: 'close' as const,
}

/** The identities this provider signs in, in the scope the list shows. */
const identitiesHref = (id: string): string => {
  const target = new URL(IDENTITIES_PATH, location.origin)
  for (const key of ['lang', 'company', 'branch'])
    for (const value of new URLSearchParams(location.search).getAll(key))
      target.searchParams.append(key, value)
  target.searchParams.set('provider', id)
  return `${target.pathname}${target.search}`
}

export const providerModalDefinition: RecordDefinition<ProviderModalData> = {
  kind: PROVIDER_KIND,
  size: 'default',
  labels: () => USER_RECORD_LABELS[language()],
  context: {
    route: (id, creating) =>
      `${providerContextPath(creating ? 'new' : encodeURIComponent(id))}?lang=${language()}`,
    query: ['company', 'branch'],
  },
  title: (c) => (c.creating ? t(c, 'providers.create') : c.data.record.name),
  status: (c) =>
    c.creating ? undefined : (
      <Badge
        label={t(c, c.data.record.active ? 'state.active' : 'state.archived')}
        tone={c.data.record.active ? 'positive' : 'neutral'}
      />
    ),
  body: (c) => (
    <>
      <Stack
        items={[
          c.data.brokered ? (
            <Notice tone="info" title={t(c, 'providers.brokered')} message={t(c, 'providers.brokeredHint')} />
          ) : null,
          <Surface
            body={
              <RecordFieldForm
                kind={c.kind}
                id={PROVIDER_FORM_ID}
                command={c.creating ? 'create' : 'save'}
                fields={[]}
                body={<ProviderFields c={c} />}
                noValidate
              />
            }
          />,
          !c.creating && c.data.permissions.identities ? (
            <RecordNavigationLink
              label={t(c, 'action.viewIdentities')}
              href={identitiesHref(c.data.record.id)}
              variant="tertiary"
            />
          ) : null,
        ]}
      />
      {listHelpDrawer('oauth-provider-record-help', providerGuide[c.data.lang], c.data.lang)}
    </>
  ),
  actions: (c) => (
    <RecordActions
      actions={[
        <AppSwitcherHelp label={LIST_HELP_WORDS[c.data.lang].trigger} />,
        ...(!c.creating && c.data.permissions.archive
          ? [
              <RecordDialogTrigger dialog={c.data.record.active ? 'archive' : 'restore'}>
                <Button
                  label={t(c, c.data.record.active ? 'action.archive' : 'action.restore')}
                  variant="secondary"
                  disabled={c.busy}
                />
              </RecordDialogTrigger>,
            ]
          : []),
        <RecordCloseTrigger>
          <Button
            label={c.data.permissions.edit ? t(c, 'action.cancel') : c.t('recordModal.close')}
            variant="secondary"
          />
        </RecordCloseTrigger>,
        ...(c.data.permissions.edit
          ? [
              <Button
                type="submit"
                form={PROVIDER_FORM_ID}
                label={t(c, c.creating ? 'action.create' : 'action.save')}
                variant="primary"
                loading={c.busy}
              />,
            ]
          : []),
      ]}
    />
  ),
  dialogs: { archive: lifecycle('archive'), restore: lifecycle('restore') },
  commands: { create: save, save, archive: setActive(false), restore: setActive(true) },
}

export const providerModal = createRecordModal(providerModalDefinition)
