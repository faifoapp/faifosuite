// The browser entry for pages a deployment's own modules let the client open, with the frame such a page
// may show while it loads. Everything here is safe to bundle for the browser: import views from
// `ui/page-kit`, and answer the page on the server with `adminClientPage` from `backend`.
export {
  clientPageDownload,
  clientPageRoute,
  clientPages,
  type ClientPage,
} from './ui/client/client-pages.ts'
export type { ClientPageFrameOf, ClientPageView } from './ui/client-page.ts'
export { frameHref, frameLanguage, rowListFrame, rowListFrameBar } from './ui/row-list-frame.ts'
export { pendingPageRoute } from './ui/client/pending-page.tsx'
export { rowListIslands } from './ui/row-list-islands.ts'
export { rowListLabels } from './ui/row-list-labels.ts'
export { collectionFrameWords } from './modules/backend/collection-words.ts'
export { framedPageRoute, outlineWords, type PageOutline, rowListOutline } from './ui/framed-page.tsx'
export { moduleFrameWords } from './modules/backend/frame-words.ts'
export { frameWords as userFrameWords } from './modules/user_backend/frame-words.ts'
export { hospitalityCollectionView } from './modules/hospitality_core/screens/collection-view.ts'
export { hospitalityPageView } from './modules/hospitality_core/screens/page-view.tsx'
