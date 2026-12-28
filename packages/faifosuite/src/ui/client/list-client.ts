// What a list outside this package shares with the lists in it (`faifosuite/list-client`): the
// read of one page for one typed query, its address and history, how typing becomes history, how the rows
// of an earlier query are held, and how a query read before is read again. Nothing here draws.
export {
  createListCore,
  ListReadError,
  type ListCore,
  type ListCoreOptions,
  type ListPhase,
} from './list-core.ts'
export {
  addressKey,
  createPagedCollectionStore,
  placeOf,
  type CollectionBrowser,
  type PagedAnswer,
  type PagedQuery,
  type PagedStore,
} from './paged-collection-store.ts'
export { rereadOnReturn } from './revisit.ts'
export { holdStaleRows, onStaleRows } from './stale-rows.ts'
export { typedHistory, type SearchSource } from './typed-history.ts'
