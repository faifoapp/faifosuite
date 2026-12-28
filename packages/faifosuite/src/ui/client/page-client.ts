// What a page outside this package shares with the pages in it, apart from a list
// (`faifosuite/page-client`): asking before typed words are lost, going to another address,
// the one read of a record or dashboard, the company the session works in and the parameters that keep
// it in an address. Nothing here draws.
export {
  askLayersFirst,
  draftHeld,
  guardLeaving,
  mayLeaveTo,
  releaseDrafts,
  sameAddress,
  whileDraftHeld,
  type LeaveGuard,
  type LeaveMode,
} from './leave-guard.ts'
export { NAVIGATE_EVENT, softNavigate, type NavigateDetail } from './soft-navigate.ts'
export {
  createScreenRead,
  windowBrowser,
  type ScreenAnswer,
  type ScreenBrowser,
  type ScreenPhase,
} from './screen-read.ts'
export { announceContextChange, onContextChange, readInContext } from './working-context.ts'
export { copyScope, sameScope, SCOPE_KEYS, scopeQuery } from '../scope.ts'
