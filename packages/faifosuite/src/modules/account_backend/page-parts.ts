// A module that adds its own Accounting pages registers them with FaifoSuite's router and views, so the
// browser holds one copy of both.
export { clientPages } from '../../ui/client/client-pages.ts'
export { framedPageRoute, outlineWords, type PageOutline, rowListOutline } from '../../ui/framed-page.tsx'
export { accountingListView } from './components/list-view.tsx'
export { accountingPageView } from './components/page-view.tsx'
