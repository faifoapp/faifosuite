import { formPage } from '../components/form-page.tsx'
import { MAKE_TO_ORDER_PATH } from '../paths.ts'
import { makeToOrderParts, type MakeToOrderPageData } from './shell.tsx'

/** The grid alone runs on the runtime; the page keeps its title and guide. */
export const makeToOrderPage = formPage<MakeToOrderPageData>({
  kind: 'manufacturing.make-to-order',
  path: () => MAKE_TO_ORDER_PATH,
  command: `${MAKE_TO_ORDER_PATH}/command`,
  parts: makeToOrderParts,
  grids: ['products'],
  panel: true,
  commands: { save: {} },
})
