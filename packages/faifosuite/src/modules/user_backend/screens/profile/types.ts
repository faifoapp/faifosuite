import type { ProfileResult } from './paths.ts'

export type ProfileSession = {
  id: string
  current: boolean
  startedAt: number
  /** Where that session works, by name. */
  company: string | null
  branch: string | null
  /** Ends the session; absent for the one reading the page. */
  revokeAction: string | null
}

export type PasswordErrors = { currentPassword?: string; newPassword?: string; form: string[] }

export type ProfilePageData = {
  account: { name: string; login: string; email: string | null; accessKind: string }
  timezone: { action: string; value: string; choices: string[]; error: string | null }
  /** Null when the sign-in provider owns the password rather than this app. */
  password: { action: string; errors: PasswordErrors | null } | null
  sessions: ProfileSession[]
  /** Links other modules add for this person, as markup. */
  integration: string
  result: ProfileResult | null
}
