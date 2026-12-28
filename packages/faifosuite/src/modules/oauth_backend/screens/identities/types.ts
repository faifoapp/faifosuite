import type { Choice } from '../providers/types.ts'

export type IdentityRow = {
  id: string
  providerId: string
  userId: string
  issuer: string
  subject: string
  email?: string | null
  displayName?: string | null
  preferredUsername?: string | null
  lastLoginAt?: string | null
  provider?: { name?: string; code?: string } | null
  user?: { name?: string; login?: string } | null
}

export type IdentityModalData = {
  lang: 'vi' | 'en'
  record: {
    id: string
    providerId: string
    userId: string
    provider: string
    user: string
    subject: string
    email: string
    displayName: string
    preferredUsername: string
    lastLogin: string
  }
  choices: { providers: Choice[]; users: Choice[] }
  permissions: { link: boolean; unlink: boolean }
}
