export const CREDENTIALS_PATH = '/admin/attendance/credentials'

export const CREDENTIAL_ISSUES = ['kiosk', 'pin', 'qr'] as const
export type CredentialIssue = (typeof CREDENTIAL_ISSUES)[number]
export const credentialIssue = (value: string | null | undefined): CredentialIssue | null =>
  CREDENTIAL_ISSUES.find((issue) => issue === value) ?? null
