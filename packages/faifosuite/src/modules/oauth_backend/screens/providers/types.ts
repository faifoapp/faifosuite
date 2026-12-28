export type ProviderRow = {
  id: string
  code: string
  name: string
  protocol: string
  issuer: string
  clientId: string
  clientAuthMethod: string
  clientSecretEnv?: string | null
  scopes: string
  redirectUri: string
  allowedAlgorithms: string
  allowLinking: boolean
  autoProvision: boolean
  requireVerifiedEmail: boolean
  defaultCompanyId?: string | null
  defaultRoleId?: string | null
  sequence: number
  active: boolean
}

export type Choice = { value: string; label: string }

export type ProviderModalData = {
  lang: 'vi' | 'en'
  record: ProviderRow
  /** A deployment-owned receiver handles these sign-ins, which fixes how the provider may be set up. */
  brokered: boolean
  choices: { companies: Choice[]; roles: Choice[] }
  permissions: { edit: boolean; archive: boolean; identities: boolean }
}
