import { collectionPageView, collectionScreen } from '../collection-page.tsx'
import { roleListHelp } from '../list-help.tsx'

/** The roles collection. Roles come only from role templates, so its route never offers a create action. */
export const rolesScreen = collectionScreen({
  title: 'user_backend.roles.title',
  create: 'user_backend.action.createRole',
  help: { id: 'user-roles-help', guide: roleListHelp },
})

export const rolesPageView = collectionPageView(rolesScreen)
