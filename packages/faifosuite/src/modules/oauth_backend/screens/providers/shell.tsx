import { collectionPageView, collectionScreen } from '../../../user_backend/screens/collection-page.tsx'
import { providerGuide } from './help-content.ts'

/** The sign-in providers, drawn by the server on a direct visit and by the client inside a warm shell. */
export const providersPageView = collectionPageView(
  collectionScreen({
    title: 'oauth_backend.providers.title',
    create: 'oauth_backend.providers.create',
    help: { id: 'oauth-providers-help', guide: providerGuide },
  }),
)
