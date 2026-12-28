import { propertyPageView } from '../screens/property/page.tsx'
import { named, page } from './kit.ts'

/** The Content menu's address. The server answers with the Content tab of the property in scope. */
export const contentPages = [
  page('/admin/hospitality/content', propertyPageView, {
    title: named('screen.property.title'),
    shape: 'record',
  }),
]
