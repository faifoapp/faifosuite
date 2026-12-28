import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { framedPageRoute, outlineWords, type PageOutline } from '../../ui/framed-page.tsx'
import { bomPageView } from './screens/bom/help.tsx'
import { makeToOrderPageView } from './screens/make-to-order/shell.tsx'
import { orderCreatePageView } from './screens/order/create.tsx'
import { orderPageView } from './screens/order/shell.tsx'
import { qualityTemplatePageView } from './screens/quality-templates/record.tsx'
import { operatorSkillsPageView } from './screens/skills/shell.tsx'
import { workCenterPageView } from './screens/work-centers/record.tsx'
import { workOrderScreen } from './screens/work/record.tsx'
import { bomsPageView } from './screens/boms/shell.tsx'
import { consumptionPageView } from './screens/consumption/shell.tsx'
import { listFrame } from './screens/components/list-frame.ts'
import { listWords } from './screens/components/list-words.ts'
import { bomListProps } from './screens/boms/props.ts'
import { consumptionListProps } from './screens/consumption/props.ts'
import { orderListProps } from './screens/orders/props.ts'
import { qualityTemplateListProps } from './screens/quality-templates/props.ts'
import { workListProps } from './screens/work/props.ts'
import { workCenterListProps } from './screens/work-centers/props.ts'
import { ordersPageView } from './screens/orders/shell.tsx'
import {
  BOMS_PATH,
  CONSUMPTION_PATH,
  MAKE_TO_ORDER_PATH,
  ORDERS_PATH,
  PAGES_READY,
  QUALITY_TEMPLATES_PATH,
  SKILLS_PATH,
  WORK_CENTERS_PATH,
  WORK_PATH,
} from './screens/paths.ts'
import { qualityTemplatesPageView } from './screens/quality-templates/shell.tsx'
import { workPageView } from './screens/work/shell.tsx'
import { workCentersPageView } from './screens/work-centers/shell.tsx'

const page = framedPageRoute(outlineWords('manufacturing_backend', listWords))
const named = (key: keyof typeof listWords.vi) => `manufacturing_backend.${key}`

/** A record is named by its answer: until then the page says which list it belongs to, or what it creates. */
const record = (
  collection: keyof typeof listWords.vi,
  create?: keyof typeof listWords.vi,
  outline: Partial<PageOutline> = {},
): PageOutline => ({
  title: (url) => named(create && url.pathname.endsWith('/new') ? create : collection),
  shape: 'record',
  width: 'wide',
  actions: 'compact',
  ...outline,
})

/** A saved record says its state under its name; a new one has none yet. */
const saved = { status: (url: URL) => !url.pathname.endsWith('/new') }

const settings = (title: keyof typeof listWords.vi): PageOutline => ({
  title: named(title),
  shape: 'board',
  actions: 'empty',
})

/** The Manufacturing pages the client opens, each with the view its server route renders. */
export const manufacturingClientPages = clientPages(
  [
    clientPageRoute(ORDERS_PATH, ordersPageView, {
      frame: listFrame('manufacturing_backend.orders.title', 'manufacturing-order-filter', orderListProps),
    }),
    clientPageRoute(BOMS_PATH, bomsPageView, {
      frame: listFrame('manufacturing_backend.boms.title', 'manufacturing-bom-filter', bomListProps),
    }),
    clientPageRoute(WORK_PATH, workPageView, {
      frame: listFrame('manufacturing_backend.work.title', 'manufacturing-work-filter', workListProps),
    }),
    clientPageRoute(WORK_CENTERS_PATH, workCentersPageView, {
      frame: listFrame(
        'manufacturing_backend.workCenters.title',
        'manufacturing-work-center-filter',
        workCenterListProps,
      ),
    }),
    clientPageRoute(QUALITY_TEMPLATES_PATH, qualityTemplatesPageView, {
      frame: listFrame(
        'manufacturing_backend.qualityTemplates.title',
        'manufacturing-quality-template-filter',
        qualityTemplateListProps,
      ),
    }),
    clientPageRoute(CONSUMPTION_PATH, consumptionPageView, {
      frame: listFrame(
        'manufacturing_backend.variance.title',
        'manufacturing-variance-filter',
        consumptionListProps,
      ),
    }),
    page(`${ORDERS_PATH}/new`, orderCreatePageView, record('orders.title', 'orders.create')),
    page(
      `${ORDERS_PATH}/orders/{id}`,
      orderPageView,
      record('orders.title', undefined, { ...saved, namedByRow: true }),
    ),
    page(
      `${BOMS_PATH}/{id}`,
      bomPageView,
      record('boms.title', 'bom.create', {
        islands: { body: 'manufacturing.bom-page' },
        // A new version is a draft from the start.
        actions: 'toolbar',
        status: () => true,
      }),
    ),
    page(`${WORK_PATH}/{id}`, workOrderScreen, record('work.title', undefined, { ...saved, titleLines: 2 })),
    page(`${WORK_CENTERS_PATH}/{id}`, workCenterPageView, record('workCenters.title', 'workCenters.create')),
    page(
      `${QUALITY_TEMPLATES_PATH}/{id}`,
      qualityTemplatePageView,
      record('qualityTemplates.title', 'qualityTemplates.create', saved),
    ),
    page(SKILLS_PATH, operatorSkillsPageView, settings('skills.title')),
    page(MAKE_TO_ORDER_PATH, makeToOrderPageView, settings('makeToOrder.title')),
  ],
  PAGES_READY,
)
