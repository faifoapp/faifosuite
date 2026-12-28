import { collectionPageView, collectionScreen } from '../../../user_backend/screens/collection-page.tsx'
import { outboxGuide } from './help-content.ts'

/** The outbox, on the server and in a warm shell alike. Business actions fill it; nobody writes here. */
export const outboxPageView = collectionPageView(
  collectionScreen({
    title: 'mail_transport_backend.title',
    help: { id: 'mail-outbox-help', guide: outboxGuide },
  }),
)
