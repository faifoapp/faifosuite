// The page parts a client view may load. `ui/index.ts` also exports server helpers
// (`backendPage`), so a screen that runs in the browser imports from here instead.
export { LinkButton } from 'faifo-design'
export { actionGroup, button, linkButton } from './actions.tsx'
export {
  barChart as BarChart,
  changeOf,
  chart as Chart,
  delta as Delta,
  type ChartKey,
} from './charts.tsx'
export { bulkActions, listChrome } from './chrome.tsx'
export { DashboardPage } from './dashboard-page.tsx'
export {
  collectionActions,
  collectionControls,
  collectionSelection,
  prepareCollectionTable,
} from './collection.tsx'
export { kanbanCard, kanbanGrid, progressBar as Progress } from './data.tsx'
export { FormPage } from './form-page.tsx'
export {
  formCluster as FormCluster,
  inPlaceFormNotice,
  recordActions,
  recordActions as RecordActions,
  recordForm,
  recordForm as RecordForm,
  type FormField,
  type FormOption,
} from './form.tsx'
export { formatMoney, formatNumber } from './format.ts'
export { icon } from './icons.ts'
export { inLocale } from './in-locale.ts'
export {
  definitionList,
  definitionList as DefinitionList,
  listScreen as ListScreen,
  recordScreen as RecordScreen,
  shell,
  workspaceScreen as WorkspaceScreen,
  type Frame,
} from './layout.tsx'
export { filterChips, filterDates, filterMenu } from './link-filters.tsx'
export { ListPage } from './list-page.tsx'
export { listBack, trailBack } from './list-return.ts'
export { fromMarkup, markupOf } from './markup-data.ts'
export { modalForm, modalSheet as ModalSheet, modalWorkspace } from './modal.tsx'
export {
  pageContext,
  pageTrailFromFrame,
  pageTrailItems,
  tabs,
  tabs as Tabs,
  type Tab,
} from './navigation.tsx'
export { badge, code, inline, tag, type Tone } from './primitives.tsx'
export {
  defineRecordModalIsland,
  defineRecordPageIsland,
  readRecordModalTarget,
  RECORD_NEW_ID,
  recordModalClosedHref,
  recordModalCreateHref,
  recordModalHref,
  recordPanelLoading,
  type RecordPageIslandProps,
} from './record-islands.tsx'
export { recordWorkspace as RecordWorkspace } from './record.tsx'
export { RecordPage } from './record-page.tsx'
export { rowListIslands } from './row-list-islands.ts'
export { ROW_LIST_SHOWN_EVENT, type RowListProps, type RowListShown } from './client/row-list-island.tsx'
export { copyScope, inFrameScope, inScope, scopeQuery } from './scope.ts'
export { emptyState, liveRegion, notice, notice as Notice } from './state.tsx'
export {
  cardGrid,
  cardGrid as CardGrid,
  columns,
  contentCard,
  contentCard as ContentCard,
  metric,
  metric as Metric,
  section,
  section as Section,
  stack,
  surface,
  surface as Surface,
} from './surfaces.tsx'
export { collectionTable, dataTable, type Column, type DataTable, type TableGroup } from './table.tsx'
export { UserWorkflow, userWorkflowPath } from './user-workflow.tsx'
export { WorkspacePage } from './workspace-page.tsx'
export { clientPageBehaviors } from './client-bundles.ts'
