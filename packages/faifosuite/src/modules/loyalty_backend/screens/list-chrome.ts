import { fromMarkup } from '../../../ui/page-kit.ts'
import type { Frame } from '../../../ui/page-kit.ts'
import type { Pager, SearchMenu } from '../../../ui/chrome.tsx'

/** What stands above and below a loyalty list. The search bar is an island only the server draws, so it travels as markup. */
export type ListChromeData = {
  searchBar?: string
  collectionUrl?: string
  tailMenus?: SearchMenu[]
  pager?: Pager | null
}

export const listFrame = (frame: Frame, data: ListChromeData): Frame => ({
  ...frame,
  ...(data.collectionUrl ? { collectionUrl: data.collectionUrl } : {}),
  chrome: {
    ...frame.chrome,
    search: null,
    searchContent: fromMarkup(data.searchBar),
    ...(data.tailMenus ? { tailMenus: data.tailMenus } : {}),
    ...(data.pager === undefined ? {} : { pager: data.pager }),
  },
})
