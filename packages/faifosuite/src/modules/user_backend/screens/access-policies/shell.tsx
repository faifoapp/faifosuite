import { collectionPageView, collectionScreen } from '../collection-page.tsx'
import { accessPolicyListHelp } from '../list-help.tsx'

/** The access-rules collection: which roles a person gets from who they are. */
export const accessPoliciesScreen = collectionScreen({
  title: 'user_backend.policy.title',
  create: 'user_backend.action.createPolicy',
  help: { id: 'user-policy-help', guide: accessPolicyListHelp },
})

export const accessPoliciesPageView = collectionPageView(accessPoliciesScreen)
