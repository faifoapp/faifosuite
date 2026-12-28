// Linking a person to an outside account. `oauth.linkIdentity` checks again, with the account and the
// uniqueness only it can judge.
import { defineFormSchema } from '@faifoapp/ketjs-view'

export type IdentityFormValues = {
  providerId: string
  userId: string
  subject: string
  email: string | null
  displayName: string | null
  preferredUsername: string | null
}

export const identityForm = defineFormSchema<IdentityFormValues>({
  fields: {
    providerId: { type: 'id', required: true },
    userId: { type: 'id', required: true },
    subject: { type: 'text', required: true, trim: true },
    email: { type: 'text', nullable: true, trim: true },
    displayName: { type: 'text', nullable: true, trim: true },
    preferredUsername: { type: 'text', nullable: true, trim: true },
  },
})
