// The provider form: one schema for creating and saving. `oauth.saveProvider` checks again, with the
// address, uniqueness and company rules only it can judge.
import { defineFormSchema } from '@faifoapp/ketjs-view'

export type ProviderFormValues = {
  name: string
  code: string
  issuer: string
  clientId: string
  clientAuthMethod: string
  clientSecretEnv: string | null
  redirectUri: string
  scopes: string
  allowedAlgorithms: string
  sequence: number
  allowLinking: boolean
  autoProvision: boolean
  requireVerifiedEmail: boolean
  defaultCompanyId: string | null
  defaultRoleId: string | null
}

export const providerForm = defineFormSchema<ProviderFormValues>({
  fields: {
    name: { type: 'text', required: true, trim: true },
    code: { type: 'text', required: true, trim: true },
    issuer: { type: 'text', required: true, trim: true },
    clientId: { type: 'text', required: true, trim: true },
    clientAuthMethod: { type: 'text', required: true },
    clientSecretEnv: { type: 'text', nullable: true, trim: true },
    redirectUri: { type: 'text', required: true, trim: true },
    scopes: { type: 'text', required: true, trim: true },
    allowedAlgorithms: { type: 'text', required: true, trim: true },
    sequence: { type: 'int' },
    allowLinking: { type: 'bool' },
    autoProvision: { type: 'bool' },
    requireVerifiedEmail: { type: 'bool' },
    defaultCompanyId: { type: 'id', nullable: true },
    defaultRoleId: { type: 'id', nullable: true },
  },
})
