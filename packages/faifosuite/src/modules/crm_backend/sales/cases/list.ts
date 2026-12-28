// The rows of the record list: one page of `sales.search` for the address, beside the page's own reading.
import type { ReadonlySignal } from '@faifoapp/ketjs-view'
import { adminSalesRoutes } from '../routes.mjs'
import { SALES_TAG, type ScreenStore } from '../shared/screen-store.ts'
import type { CasesPage, Lang } from '../shared/types.ts'
import { caseListInput } from './query.ts'

type ListKey = readonly ['crm.sales.list', Record<string, string>]

export const createCaseList = (
  store: ScreenStore,
  lang: Lang,
  first: CasesPage | undefined,
  query: string,
) => {
  const key = (address: string): ListKey => ['crm.sales.list', caseListInput(address)]
  if (first) store.mirror.seed(key(query), first, { tags: [SALES_TAG] })
  store.also(key)
  const reading = store.mirror.read<ListKey, CasesPage>({
    key: () => key(store.address()),
    load: ([, input], { signal }) =>
      store.read(adminSalesRoutes.search(lang === 'en' ? 'lang=en' : ''), input, signal),
    parse: (raw) => raw as CasesPage,
    tags: () => [SALES_TAG],
    keepPrevious: true,
  })
  return {
    page: reading.data as ReadonlySignal<CasesPage | undefined>,
    /** Rows of another address are still on screen. */
    waiting: reading.previous,
    failed: () => reading.status() === 'failed',
    dispose: () => reading.dispose(),
  }
}
export type CaseList = ReturnType<typeof createCaseList>
