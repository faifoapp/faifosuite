import { Field, FormGrid, Section, Stack, type FieldProps } from 'faifo-design'
import type { RecordContext } from '../../../../../ui/client/record-runtime.tsx'
import type { ProviderModalData, ProviderRow } from '../types.ts'

type Context = RecordContext<ProviderModalData>
export const PROVIDER_FORM_ID = 'oauth-provider-form'
const t = (c: Context, key: string) => c.t(`oauth_backend.${key}`)

const base = (c: Context, name: keyof ProviderRow) => ({
  id: `${PROVIDER_FORM_ID}-${name}`,
  name,
  label: t(c, `field.${name}`),
  error: c.fieldError(name),
  disabled: c.busy || !c.data.permissions.edit,
})

const entry = (c: Context, name: keyof ProviderRow, props: Partial<FieldProps> = {}): FieldProps => ({
  ...base(c, name),
  value: c.draft(name, String(c.data.record[name] ?? '')),
  ...props,
})

const choice = (
  c: Context,
  name: 'allowLinking' | 'autoProvision' | 'requireVerifiedEmail',
  props: Partial<FieldProps> = {},
): FieldProps => ({
  ...base(c, name),
  type: 'checkbox',
  submitValue: '1',
  checked: c.draftChecked(name, '1', c.data.record[name]),
  ...props,
})

const connection = (c: Context): FieldProps[] => [
  entry(c, 'name', { required: true, help: t(c, 'providers.nameHelp') }),
  entry(c, 'code', { required: true, help: t(c, 'providers.codeHelp') }),
  entry(c, 'issuer', { required: true, placeholder: 'https://identity.example.com', span: 'full' }),
  entry(c, 'clientId', { required: true }),
  ...(c.data.brokered
    ? []
    : [
        entry(c, 'clientAuthMethod', {
          type: 'select',
          required: true,
          options: [
            { value: 'none', label: t(c, 'clientAuth.none') },
            { value: 'client_secret_basic', label: t(c, 'clientAuth.basic') },
            { value: 'client_secret_post', label: t(c, 'clientAuth.post') },
          ],
        }),
        entry(c, 'clientSecretEnv', {
          placeholder: 'KET_OAUTH_CLIENT_SECRET',
          help: t(c, 'providers.secretHelp'),
          span: 'full',
        }),
      ]),
  entry(c, 'redirectUri', {
    help: t(c, c.creating ? 'providers.redirectNewHelp' : 'providers.redirectHelp'),
    span: 'full',
  }),
]

const accounts = (c: Context): FieldProps[] => {
  const none = { value: '', label: t(c, 'option.none') }
  return [
    choice(c, 'allowLinking', { span: 'full' }),
    ...(c.data.brokered ? [] : [choice(c, 'autoProvision', { span: 'full' })]),
    choice(c, 'requireVerifiedEmail', { span: 'full' }),
    entry(c, 'defaultCompanyId', {
      type: 'select',
      options: [none, ...c.data.choices.companies],
      help: t(c, 'providers.companyHelp'),
    }),
    ...(c.data.brokered
      ? []
      : [entry(c, 'defaultRoleId', { type: 'select', options: [none, ...c.data.choices.roles] })]),
  ]
}

const protocol = (c: Context): FieldProps[] => [
  entry(c, 'scopes', { required: true }),
  entry(c, 'allowedAlgorithms', { required: true, help: t(c, 'providers.algorithmsHelp') }),
  entry(c, 'sequence', { type: 'number', align: 'end', help: t(c, 'providers.sequenceHelp') }),
]

/** The provider's fields: how to reach it, whose accounts it opens, then the protocol's details. */
export const ProviderFields = ({ c }: { c: Context }) => (
  <Stack
    items={(
      [
        ['connection', connection],
        ['accounts', accounts],
        ['protocol', protocol],
      ] as const
    ).map(([name, fields]) => (
      <Section
        title={t(c, `providers.${name}`)}
        body={<FormGrid columns={2} items={fields(c).map((item) => Field({ ...item, layout: 'inline' }))} />}
      />
    ))}
  />
)
