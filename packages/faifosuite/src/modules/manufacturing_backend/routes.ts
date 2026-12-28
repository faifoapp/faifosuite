import { optionalRead } from '../backend/optional-read.ts'
import { copyScope, inScope, sameScope } from '../../ui/scope.ts'
import { forbiddenCommand } from './forbidden.ts'
import { keepReturn, productionScope, recordBackHref, returnPath } from './navigation.ts'
import { rowListReadRoute } from '../backend/row-list-islands.ts'
import { rowListAnswer, rowListTarget } from '../backend/row-list-read.ts'
import type { RowListAnswer } from '../backend/row-list-read.ts'
import {
  bomListSearch,
  ORDER_SOURCES,
  productionListSearch,
  qualityTemplateListSearch,
  varianceListSearch,
  workCenterListSearch,
  workOrderListSearch,
} from './search.ts'
import { encodeListState, json, parseListState, text, withHeaders } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import type { Translator } from '@faifoapp/ketjs'
import type { FormField } from '../../ui/index.ts'
import { formRefusal, formRefusalIssues, readForm, seeOther } from '../backend/forms.ts'
import { adminClientPage } from '../backend/client-page.ts'
import type { ClientPageView } from '../../ui/client-page.ts'
import type { FormPageProps, FormPageScreen } from './screens/components/page-runtime.tsx'
import { choices, resultErrors } from '../backend/screen.ts'
import type { AnyRow } from '../backend/screen.ts'
import { type WorkOrderPageOptions, workOrderScreen } from './screens/work/record.tsx'
import { orderCreatePageView } from './screens/order/create.tsx'
import { orderPageView } from './screens/order/shell.tsx'
import { qualityTemplatePageView } from './screens/quality-templates/record.tsx'
import { type WorkCenterFormScreenOptions, workCenterPageView } from './screens/work-centers/record.tsx'
import { makeToOrderPageView } from './screens/make-to-order/shell.tsx'
import { operatorSkillsPageView } from './screens/skills/shell.tsx'
import { bomListProps } from './screens/boms/props.ts'
import { bomsPageView } from './screens/boms/shell.tsx'
import { consumptionListProps } from './screens/consumption/props.ts'
import { consumptionPageView } from './screens/consumption/shell.tsx'
import { orderListProps } from './screens/orders/props.ts'
import { ordersPageView } from './screens/orders/shell.tsx'
import {
  BOMS_PATH,
  CONSUMPTION_PATH,
  MAKE_TO_ORDER_PATH,
  ORDERS_PATH,
  QUALITY_TEMPLATES_PATH,
  SKILLS_PATH,
  WORK_CENTERS_PATH,
  WORK_PATH,
} from './screens/paths.ts'
import { qualityTemplateListProps } from './screens/quality-templates/props.ts'
import { qualityTemplatesPageView } from './screens/quality-templates/shell.tsx'
import { workListProps } from './screens/work/props.ts'
import { workPageView } from './screens/work/shell.tsx'
import { workCenterListProps } from './screens/work-centers/props.ts'
import { type WorkCentersPageData, workCentersPageView } from './screens/work-centers/shell.tsx'
import type { OrderRecordInput } from './screens/order/view.tsx'
import {
  orderFormId,
  productionCommandForms,
  productionCommandName,
  productionCreateForm,
} from './screens/order/form.ts'
import type { ManufacturingOrderSource } from './screens/order/types.ts'
import type { RefusedOrderForm } from './screens/order/form.ts'
import type { WorkCenterFormValues, WorkCenterQueueRow } from './screens/index.ts'
import type { QualityTemplateCriterion, QualityTemplateRecord } from './screens/quality-templates/record.tsx'
import type { OperatorSkillRow } from './screens/skills/shell.tsx'
import { bomContext } from './screens/bom/context.ts'
import { bomRecordCommand } from './screens/bom/command.ts'
import { bomNewRoute, bomPageRoute } from './screens/bom/routes.ts'
import { deliveryTime } from '../../ui/delivery-time.ts'
import { formatNumber } from '../../ui/number-format.ts'

const crossSite = (req: Parameters<Route>[1]): boolean => {
  const origin = req.headers.origin as string | undefined
  if (!origin) return false
  try {
    return new URL(origin).host !== String(req.headers.host ?? '')
  } catch {
    return true
  }
}

const options = (rows: AnyRow[], empty = false) => choices(rows, empty)
/** The lines a record of use dropped (`removed`) or added on the order, with their product. */
const changedLines = (report: AnyRow, kind: 'removed' | 'added'): AnyRow[] => {
  const changes = report.changes as AnyRow | null | undefined
  return Array.isArray(changes?.[kind]) ? (changes[kind] as AnyRow[]) : []
}
const optionsKeeping = (rows: AnyRow[], value: string | undefined) => {
  const listed = options(rows)
  return value && !listed.some((option) => option.value === value)
    ? [{ value, label: value }, ...listed]
    : listed
}

type ProductionChoices = { boms: AnyRow[]; variants: AnyRow[]; units: AnyRow[]; locations: AnyRow[] }
type ProductionFormValues = Record<string, string>

const productionFields = (
  _: Translator,
  data: ProductionChoices,
  values: ProductionFormValues = {},
): FormField[] => [
  {
    name: 'name',
    label: _('manufacturing_backend.field.name'),
    value: values.name,
    required: true,
  },
  // M11: the product alone is enough. Its BOM in use starts the lines when it has one; without one
  // the order starts empty and its lines are added as it is made.
  {
    name: 'productId',
    label: _('manufacturing_backend.field.product'),
    type: 'select',
    value: values.productId,
    options: [
      { value: '', label: _('manufacturing_backend.orders.productFromBom') },
      ...data.variants
        .filter((row) => row.active !== false)
        .map((row) => ({ value: String(row.id), label: String(row.displayName ?? row.name ?? row.id) })),
    ],
    help: _('manufacturing_backend.orders.productHelp'),
  },
  {
    name: 'bomId',
    label: _('manufacturing_backend.field.bom'),
    type: 'select',
    value: values.bomId,
    // An order is made from the version in use; drafts and versions in review make nothing yet.
    options: [
      { value: '', label: _('manufacturing_backend.orders.bomInUse') },
      ...optionsKeeping(
        data.boms
          .filter((row) => row.state === 'active')
          .map((row) => ({ ...row, code: row.familyCode ?? row.code })),
        values.bomId,
      ),
    ],
  },
  {
    name: 'productQty',
    label: _('manufacturing_backend.field.quantity'),
    type: 'decimal',
    value: values.productQty ?? 1,
    required: true,
  },
  {
    name: 'productUomId',
    label: _('manufacturing_backend.field.uom'),
    type: 'select',
    value: values.productUomId,
    options: optionsKeeping(data.units, values.productUomId),
    required: true,
  },
  {
    name: 'sourceLocationId',
    label: _('manufacturing_backend.field.source'),
    type: 'select',
    value: values.sourceLocationId,
    options: optionsKeeping(
      data.locations.filter((row) => ['internal', 'transit'].includes(String(row.usage))),
      values.sourceLocationId,
    ),
    required: true,
  },
  {
    name: 'productionLocationId',
    label: _('manufacturing_backend.field.production'),
    type: 'select',
    value: values.productionLocationId,
    options: optionsKeeping(
      data.locations.filter((row) => row.usage === 'production'),
      values.productionLocationId,
    ),
    required: true,
  },
  {
    name: 'destinationLocationId',
    label: _('manufacturing_backend.field.destination'),
    type: 'select',
    value: values.destinationLocationId,
    options: optionsKeeping(
      data.locations.filter((row) => ['internal', 'transit'].includes(String(row.usage))),
      values.destinationLocationId,
    ),
    required: true,
  },
  {
    name: 'scheduledStart',
    label: _('manufacturing_backend.field.scheduledStart'),
    type: 'datetime-local',
    value: values.scheduledStart,
    required: true,
  },
]

const productionValues = (form: ProductionFormValues): ProductionFormValues => ({
  id: form.id ?? '',
  name: form.name ?? '',
  productId: form.productId ?? '',
  bomId: form.bomId ?? '',
  productQty: form.productQty || '1',
  productUomId: form.productUomId ?? '',
  sourceLocationId: form.sourceLocationId ?? '',
  productionLocationId: form.productionLocationId ?? '',
  destinationLocationId: form.destinationLocationId ?? '',
  scheduledStart: form.scheduledStart || new Date().toISOString(),
})

/** Every manufacturing list shares one set of functions; see `search-functions.ts`. */
const manufacturingSearchFunctions = {
  apply: 'manufacturing_backend.applySearchFilter',
  saveFavorite: 'manufacturing_backend.saveSearchFavorite',
  deleteFavorite: 'manufacturing_backend.deleteSearchFavorite',
  setDefaultFavorite: 'manufacturing_backend.setDefaultSearchFavorite',
}

/** A production state, or an archived work center, in the reader's language. */
const manufacturingGroupLabel = (_: Translator, key: string, value: unknown): string => {
  const raw = value == null ? '' : String(value)
  if (key === 'active') return _(`manufacturing_backend.state.${raw === 'false' ? 'archived' : 'active'}`)
  if (!raw) return _('backend.chrome.groupEmpty')
  const message = `manufacturing_backend.state.${raw}`
  if (key === 'state' && _.resolves(message)) return _(message)
  const version = `manufacturing_backend.bomState.${raw}`
  return key === 'state' && _.resolves(version) ? _(version) : raw
}

/** The list's own total under its table, counted over everything the filters let through. */
const withTotal = (_: Translator, title: string, answer: RowListAnswer): RowListAnswer => ({
  ...answer,
  summary: `${_(title)}: ${formatNumber(_.locale, answer.total)}`,
})

async function bomListAnswer(ctx: ServeContext, url: URL, req: Parameters<Route>[1], target: URL) {
  const _ = ctx.translate(ctx.localeOf(url, req))
  const [boms, variants] = await Promise.all([
    ctx.call('manufacturing.listBoms', {}, url, req) as Promise<AnyRow[]>,
    optionalRead<AnyRow[]>(ctx, 'product.listVariants', {}, url, req, []),
  ])
  const productsById = new Map(
    variants.map((row) => [String(row.id), String(row.templateName ?? row.name ?? row.id)]),
  )
  const answer = await rowListAnswer(ctx, url, req, {
    spec: bomListSearch,
    target,
    rows: boms.map((row) => ({
      id: String(row.id),
      code: String(row.familyCode ?? row.code ?? row.id),
      product: productsById.get(String(row.productId)) ?? String(row.productId),
      quantity: String(row.productQty),
      version: String(row.version ?? 1),
      state: String(row.state ?? 'active'),
    })),
    view: (row) => ({ ...row, versionLabel: `v${row.version}` }),
    search: {
      name: 'manufacturing-bom-filter',
      bodyId: 'manufacturing-bom-list',
      functions: manufacturingSearchFunctions,
      labels: { searchPlaceholder: _('manufacturing_backend.boms.title') },
    },
    groupLabel: (key, value) => manufacturingGroupLabel(_, key, value),
  })
  return withTotal(_, 'manufacturing_backend.boms.title', answer)
}

const bomListRead = rowListReadRoute(async (ctx, url, req, href) => {
  if (!(await ctx.allows('manufacturing.listBoms', url, req))) return null
  const target = rowListTarget(url, href, '/admin/manufacturing/boms')
  if (!target || !sameScope(target, url)) return undefined
  return bomListAnswer(ctx, url, req, target)
})

/** The Manufacturing words a client view reads. */
const PAGE_WORDS = ['manufacturing_backend.']

const bomsPage = (ctx: ServeContext, url: URL, req: Parameters<Route>[1]) =>
  adminClientPage(ctx, url, req, {
    title: 'manufacturing_backend.boms.title',
    active: BOMS_PATH,
    words: PAGE_WORDS,
    view: bomsPageView,
    prepare: async (_) => {
      const [initial, mayCreate] = await Promise.all([
        bomListAnswer(ctx, url, req, url),
        ctx.allows('manufacturing.saveBom', url, req),
      ])
      const scope = productionScope(url)
      return {
        list: bomListProps(_, initial, scope),
        createHref: mayCreate ? `${BOMS_PATH}/new${scope}` : null,
      }
    },
  })

const workCenterValues = (values: Record<string, unknown> = {}): WorkCenterFormValues => ({
  id: values.id == null ? undefined : String(values.id),
  code: String(values.code ?? ''),
  name: String(values.name ?? ''),
  skill: String(values.skill ?? ''),
  capacity: String(values.capacity || '1'),
  timeEfficiency: String(values.timeEfficiency || '100'),
  costPerHour: String(values.costPerHour || '0'),
})

const workCenterListPath = (url: URL): string => `/admin/manufacturing/work-centers${productionScope(url)}`

const workCenterRecordAction = (url: URL, edit?: string): string => {
  const target = new URL(WORK_CENTERS_PATH, url)
  if (edit) target.searchParams.set('edit', edit)
  else target.searchParams.set('create', '1')
  copyScope(url, target)
  const back = returnPath(url)
  if (back) target.searchParams.set('returnTo', back)
  return `${target.pathname}${target.search}`
}

const saveWorkCenter = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  values: WorkCenterFormValues,
) =>
  ctx.call(
    'manufacturing.saveWorkCenter',
    {
      id: values.id || crypto.randomUUID(),
      code: values.code ?? '',
      name: values.name ?? '',
      skill: values.skill ?? '',
      capacity: values.capacity || '1',
      timeEfficiency: values.timeEfficiency || '100',
      costPerHour: values.costPerHour || '0',
    },
    url,
    req,
  )

async function workCenterListAnswer(
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  target: URL,
  rows: AnyRow[],
) {
  const _ = ctx.translate(ctx.localeOf(url, req))
  const answer = await rowListAnswer(ctx, url, req, {
    spec: workCenterListSearch,
    target,
    rows: rows.map((row) => ({
      id: String(row.id),
      code: String(row.code),
      name: String(row.name),
      skill: String(row.skill ?? ''),
      capacity: String(row.capacity),
      timeEfficiency: String(row.timeEfficiency),
      costPerHour: String(row.costPerHour),
      active: row.active !== false,
    })),
    view: (row) => ({
      ...row,
      skillLabel: row.skill ? _(`manufacturing_backend.skill.${row.skill}`) : '—',
      state: row.active ? 'active' : 'archived',
    }),
    search: {
      name: 'manufacturing-work-center-filter',
      bodyId: 'manufacturing-work-center-list',
      functions: manufacturingSearchFunctions,
      labels: { searchPlaceholder: _('manufacturing_backend.workCenters.title') },
    },
    groupLabel: (key, value) => manufacturingGroupLabel(_, key, value),
  })
  return withTotal(_, 'manufacturing_backend.workCenters.title', answer)
}

const workCenterListRead = rowListReadRoute(async (ctx, url, req, href) => {
  if (!(await ctx.allows('manufacturing.listWorkCenters', url, req))) return null
  const target = rowListTarget(url, href, '/admin/manufacturing/work-centers')
  if (!target || !sameScope(target, url)) return undefined
  const rows = (await ctx.call(
    'manufacturing.listWorkCenters',
    { includeArchived: true },
    url,
    req,
  )) as AnyRow[]
  return workCenterListAnswer(ctx, url, req, target, rows)
})

const workCentersPage = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  rows: AnyRow[],
  values?: WorkCenterFormValues,
  errors: readonly string[] = [],
  editing = false,
  forceRecord = false,
  mode: FormPageMode = 'page',
) => {
  const configure = await ctx.allows('manufacturing.saveWorkCenter', url, req)
  const showRecord = forceRecord || url.searchParams.get('create') === '1' || url.searchParams.has('edit')
  const queue =
    editing && values?.id
      ? ((
          await optionalRead<AnyRow | null>(
            ctx,
            'manufacturing.getWorkCenter',
            { id: values.id },
            url,
            req,
            null,
          )
        )?.queue as WorkCenterQueueRow[] | undefined)
      : undefined
  const scope = productionScope(url)
  const center = editing ? rows.find((row) => row.id === values?.id) : undefined
  const lifecycle: 'archive' | 'restore' | undefined = center?.active === false ? 'restore' : 'archive'
  const canChange =
    center &&
    (await ctx.allows(
      lifecycle === 'archive' ? 'manufacturing.archiveWorkCenter' : 'manufacturing.restoreWorkCenter',
      url,
      req,
    ))
  if (!showRecord)
    return adminClientPage(ctx, url, req, {
      title: 'manufacturing_backend.workCenters.title',
      active: WORK_CENTERS_PATH,
      words: PAGE_WORDS,
      view: workCentersPageView,
      prepare: async (_): Promise<WorkCentersPageData> => ({
        list: workCenterListProps(_, await workCenterListAnswer(ctx, url, req, url, rows), scope),
        createHref: configure ? `${WORK_CENTERS_PATH}/new${scope}` : null,
      }),
    })
  return formPageAnswer(ctx, url, req, mode, {
    screen: 'work-center',
    id: values?.id ?? 'new',
    title: configure
      ? `manufacturing_backend.workCenters.${editing ? 'edit' : 'create'}`
      : String(values?.name ?? ''),
    translate: configure,
    active: WORK_CENTERS_PATH,
    editable: configure || Boolean(canChange),
    view: workCenterPageView,
    data: (): WorkCenterFormScreenOptions => ({
      action: editing && values?.id ? workCenterRecordAction(url, values.id) : workCenterRecordAction(url),
      cancelHref: recordBackHref(url, WORK_CENTERS_PATH),
      editing,
      errors,
      values,
      queue,
      readOnly: !configure,
      lifecycle: canChange ? lifecycle : undefined,
    }),
  })
}

const saveProduction = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  values: ProductionFormValues,
) =>
  ctx.call(
    'manufacturing.saveProduction',
    {
      ...values,
      // Blank means the product's BOM in use, if any; the server never reads '' as a BOM.
      bomId: values.bomId || undefined,
      productId: values.productId || undefined,
      id: values.id || crypto.randomUUID(),
    },
    url,
    req,
  )

async function productionChoices(ctx: ServeContext, url: URL, req: Parameters<Route>[1]) {
  const [boms, variants, units, locations] = await Promise.all([
    optionalRead<AnyRow[]>(ctx, 'manufacturing.listBoms', {}, url, req, []),
    optionalRead<AnyRow[]>(ctx, 'product.listVariants', {}, url, req, []),
    optionalRead<AnyRow[]>(ctx, 'uom.listUnits', {}, url, req, []),
    optionalRead<AnyRow[]>(ctx, 'stock.listLocations', {}, url, req, []),
  ])
  return { boms, variants, units, locations }
}

async function orderMessages(ctx: ServeContext, req: Parameters<Route>[1], lang: 'en' | 'vi') {
  const manifest = await ctx.live(req)
  return Object.fromEntries(
    Object.entries(manifest.messages?.[lang] ?? {}).filter(
      ([key, value]) =>
        typeof value === 'string' &&
        (key.startsWith('manufacturing_backend.') ||
          key.startsWith('manufacturing.error.') ||
          key.startsWith('ketviet_manufacturing.error.') ||
          key.startsWith('stock.error.') ||
          key.startsWith('product.') ||
          key.startsWith('backend.relation.') ||
          key.startsWith('backend.validation.')),
    ),
  )
}

type FormPageMode = 'page' | 'context' | 'command'

/** Why a form page's route may not run in this mode, or null. Its context reads, its command writes. */
const formPageRefusal = (mode: FormPageMode, req: Parameters<Route>[1]) => {
  if (crossSite(req)) return text('Forbidden', { status: 403 })
  if (mode === 'context' && req.method !== 'GET') return text('GET', { status: 405 })
  if (mode === 'command' && req.method !== 'POST') return text('POST', { status: 405 })
  if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
  return null
}

/** A write its reader may not make: said in their language to the page runtime, plain to a native submit. */
const writeRefusal = (mode: FormPageMode, ctx: ServeContext, url: URL, req: Parameters<Route>[1]) =>
  mode === 'command' ? forbiddenCommand(ctx, url, req) : text('Forbidden', { status: 403 })

/** What a form's write answers: JSON to the page runtime, null to a native submit, which goes on in HTML. */
const formCommandAnswer = (mode: FormPageMode, result: unknown, id: unknown) =>
  mode !== 'command'
    ? null
    : (result as AnyRow).ok
      ? json({ ok: true, value: { id } })
      : json({ ok: false, errors: (result as AnyRow).errors ?? [] }, { status: 422 })

/**
 * A command route whose reader may no longer write, such as after a role was taken away with the page
 * open, says so in their language: the page shows a refusal's message as it comes.
 */
export const commandRoute =
  (route: (ctx: ServeContext) => Route) =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    try {
      return await route(ctx)(url, req, params)
    } catch (error) {
      if ((error as { code?: string }).code !== 'E_FN_NOT_PERMITTED') throw error
      return forbiddenCommand(ctx, url, req)
    }
  }

/** A form page as its document, as the client router's data, or as the runtime's context read. */
async function formPageAnswer<View extends object>(
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  mode: FormPageMode,
  page: {
    screen: FormPageScreen
    id: string
    title: string
    translate: boolean
    active: string
    /** Whether the reader may change anything here; a page to read needs no runtime. */
    editable: boolean
    data: (_: Translator) => View
    view: ClientPageView<View & { runtime?: FormPageProps }>
  },
) {
  const lang = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
  const _ = ctx.translate(lang)
  const data = page.data(_)
  // A refused native submit stays native: its answer already shows what was typed and why it failed.
  const envelope =
    req.method === 'GET' && (page.editable || mode === 'context')
      ? { data: { view: data, lang }, messages: await orderMessages(ctx, req, lang) }
      : undefined
  if (mode === 'context') return withHeaders(json(envelope), { 'cache-control': 'no-store' })
  return adminClientPage(ctx, url, req, {
    title: page.title,
    translate: page.translate,
    active: page.active,
    words: PAGE_WORDS,
    view: page.view,
    prepare: () => ({
      ...data,
      ...(envelope
        ? {
            runtime: {
              screen: page.screen,
              id: page.id,
              title: page.translate ? _(page.title) : page.title,
              envelope,
            },
          }
        : {}),
    }),
  })
}

async function productionCreateContext(
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  lang: 'en' | 'vi',
  values: ProductionFormValues = {},
) {
  const [choices, messages] = await Promise.all([
    productionChoices(ctx, url, req),
    orderMessages(ctx, req, lang),
  ])
  const fields = productionFields(ctx.translate(lang), choices, values)
  const back = recordBackHref(url, ORDERS_PATH)
  return { data: { fields, lang, back, draftId: crypto.randomUUID() }, messages }
}

const productionCreatePage = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  action: string,
  values?: ProductionFormValues,
  errors: readonly string[] = [],
  fieldError: (name: string) => string | null = () => null,
) => {
  if (!(await ctx.allows('manufacturing.saveProduction', url, req))) return text('Forbidden', { status: 403 })
  const lang = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
  const _ = ctx.translate(lang)
  const envelope = await productionCreateContext(ctx, url, req, lang, values)
  const { fields, back } = envelope.data
  return adminClientPage(ctx, url, req, {
    title: 'manufacturing_backend.orders.create',
    words: PAGE_WORDS,
    view: orderCreatePageView,
    prepare: () => ({
      options: {
        fields: fields.map((field) => ({ ...field, error: fieldError(field.name) })),
        action,
        cancelHref: back,
        errors,
      },
      runtime:
        values === undefined
          ? { id: 'new', title: _('manufacturing_backend.orders.create'), envelope }
          : undefined,
    }),
  })
}

async function submitProductionCreate(
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  action: string,
  command = false,
) {
  if (crossSite(req)) return text('Forbidden', { status: 403 })
  if (!(await ctx.allows('manufacturing.saveProduction', url, req)))
    return writeRefusal(command ? 'command' : 'page', ctx, url, req)
  const values = productionValues(await readForm(req))
  const _ = ctx.translate(ctx.localeOf(url, req))
  const refusal = formRefusal(_)
  if (!refusal.check(productionCreateForm, values))
    return command
      ? json({ ok: false, errors: formRefusalIssues(refusal, productionCreateForm) }, { status: 422 })
      : productionCreatePage(ctx, url, req, action, values, refusal.sentences(), refusal.error)
  const result = (await saveProduction(ctx, url, req, values)) as AnyRow
  if (command) return result.ok ? json({ ok: true }) : json(result, { status: 422 })
  if (result.ok) return seeOther(returnPath(url) ?? `/admin/manufacturing${productionScope(url)}`)
  const fields = productionCreateForm.fields
  const messages = new Map<string, string>()
  const errors: string[] = []
  for (const issue of ((result as AnyRow).errors as AnyRow[] | undefined) ?? []) {
    const field = String(issue.field ?? '')
    const code = typeof issue.code === 'string' ? issue.code : ''
    const message = code
      ? _(code, issue.params as AnyRow)
      : String(issue.message ?? _('manufacturing_backend.error.invalid'))
    if (field && field !== 'id' && Object.hasOwn(fields, field)) messages.set(field, message)
    else errors.push(message)
  }
  return productionCreatePage(ctx, url, req, action, values, errors, (field) => messages.get(field) ?? null)
}

/** Deployment-owned choices for the order page; domain capabilities and permissions are unchanged. */
export type ManufacturingOrderOptions = {
  /**
   * A function that tells, per component, whether it is counted in pieces and how many pieces its
   * recorded use makes: `{lines: [{id, productId, counted}]}` to `[{id, enabled, pieces}]`, the
   * contract of the stock count's. The use grid then shows a Pieces column, editable only where
   * enabled; the deployment's `manufacturing.consumeProduction` turns posted pieces into the total.
   */
  countPieces?: string
}

/** A reading in the reader's own decimals, with its unit. */
const shownReading = (_: Translator, value: unknown, unit: unknown) => {
  const number = Number(value)
  const shown = Number.isFinite(number) ? formatNumber(_.locale, number, 6) : String(value ?? '')
  return unit ? `${shown} ${String(unit)}` : shown
}

/** A template check as the order page reads it: its criteria worded while pending, its results once checked. */
const qualityTemplateView = (_: Translator, check: AnyRow) => ({
  criteria: ((check.criteria as AnyRow[] | undefined) ?? []).map((criterion) => {
    const range = criterion.kind !== 'passFail'
    const unit = criterion.unit ? ` ${String(criterion.unit)}` : ''
    const requirement = !range
      ? _('manufacturing_backend.quality.requirementPass')
      : criterion.min != null && criterion.max != null
        ? `${shownReading(_, criterion.min, null)}–${shownReading(_, criterion.max, null)}${unit}`
        : criterion.min != null
          ? `≥ ${shownReading(_, criterion.min, null)}${unit}`
          : `≤ ${shownReading(_, criterion.max, null)}${unit}`
    return {
      id: String(criterion.id),
      name: String(criterion.name),
      requirement,
      range,
      required: criterion.required !== false,
    }
  }),
  results: ((check.results as AnyRow[] | undefined) ?? [])
    .filter((result) => result.value != null)
    .map((result) => ({
      name: String(result.name),
      value:
        result.kind === 'passFail'
          ? _(`manufacturing_backend.quality.sensory.${String(result.value) === 'pass' ? 'pass' : 'fail'}`)
          : shownReading(_, result.value, result.unit),
      passed: result.passed == null ? null : result.passed === true,
    })),
})

/** A template's own address, for its form and after a save: its Back stays where the reader came from. */
const templatePath = (url: URL, id: string) =>
  keepReturn(url, inScope(url, `${QUALITY_TEMPLATES_PATH}/${encodeURIComponent(id)}`))

/** The finished products a template can check: those some BOM makes, by their names. */
const templateProducts = async (ctx: ServeContext, url: URL, req: Parameters<Route>[1]) => {
  const boms = (await ctx.call('manufacturing.listBoms', {}, url, req)) as AnyRow[]
  const ids = [...new Set(boms.map((bom) => String(bom.productId)))]
  if (!ids.length) return []
  const variants = (await ctx.call('product.listVariants', { ids }, url, req)) as AnyRow[]
  return ids
    .map((id) => ({ value: id, label: String(variants.find((row) => row.id === id)?.displayName ?? id) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'vi'))
}

const criterionOf = (row: AnyRow): QualityTemplateCriterion => ({
  id: String(row.id ?? ''),
  name: String(row.name ?? ''),
  kind: row.kind === 'passFail' ? 'passFail' : 'range',
  min: row.min == null || row.min === '' ? null : String(row.min),
  max: row.max == null || row.max === '' ? null : String(row.max),
  unit: row.unit == null || row.unit === '' ? null : String(row.unit),
  required: row.required !== false && row.required !== 'false',
})

/**
 * The criteria grid's changes applied to the saved criteria, each found by its own id. `gone` says an
 * edited criterion is no longer there: it was removed elsewhere, and its edit belongs to no other row.
 */
const postedCriteria = (saved: QualityTemplateCriterion[], raw: unknown) => {
  let posted: {
    added?: Array<{ id: string; index: number; values: AnyRow }>
    updated?: Array<{ id: string; values: AnyRow }>
    removed?: string[]
    order?: string[] | null
  } = {}
  try {
    posted = JSON.parse(String(raw || '{}'))
  } catch {}
  const known = new Set(saved.map((criterion) => criterion.id))
  const gone = (posted.updated ?? []).some((change) => !known.has(String(change.id)))
  const rows = saved
    .map((criterion) => ({ key: criterion.id, row: criterion as unknown as AnyRow }))
    .filter((entry) => !(posted.removed ?? []).map(String).includes(entry.key))
  for (const change of posted.updated ?? []) {
    const entry = rows.find((row) => row.key === String(change.id))
    if (entry) entry.row = { ...entry.row, ...change.values, id: entry.key }
  }
  for (const change of [...(posted.added ?? [])].sort((a, b) => a.index - b.index))
    rows.splice(Math.min(Math.max(0, Number(change.index)), rows.length), 0, {
      key: String(change.id),
      // The save names a new criterion itself.
      row: { kind: 'range', required: true, ...change.values, id: '' },
    })
  if (Array.isArray(posted.order)) {
    const at = new Map(posted.order.map((key, index) => [String(key), index]))
    rows.sort((a, b) => (at.get(a.key) ?? rows.length) - (at.get(b.key) ?? rows.length))
  }
  return { criteria: rows.map((entry) => criterionOf(entry.row)), gone }
}

const qualityTemplateRoute =
  (mode: FormPageMode = 'page') =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    const refused = formPageRefusal(mode, req)
    if (refused) return refused
    const command = mode === 'command' ? await readForm(req) : null
    const recordId = command ? String(command.id ?? '') : params.id
    const creating = !recordId || recordId === 'new'
    const configure = await ctx.allows('manufacturing.saveQualityTemplate', url, req)
    const held = creating
      ? null
      : ((await ctx.call('manufacturing.getQualityTemplate', { id: recordId }, url, req)) as AnyRow | null)
    if (!creating && !held) return text('not found', { status: 404 })
    let record: QualityTemplateRecord = held
      ? {
          id: String(held.id),
          name: String(held.name),
          productId: held.productId == null ? null : String(held.productId),
          active: held.active !== false,
          version: Number(held.version),
          criteria: ((held.criteria as AnyRow[]) ?? []).map(criterionOf),
        }
      : { id: '', name: '', productId: null, active: true, version: null, criteria: [] }
    let result: unknown = { ok: true }
    let posted: string | undefined
    if (req.method === 'POST') {
      if (!configure) return writeRefusal(mode, ctx, url, req)
      const form = command ?? (await readForm(req))
      const id = record.id || crypto.randomUUID()
      // A checkbox posts its value only when ticked.
      const active = form.active !== undefined && form.active !== '' && form.active !== 'false'
      record = {
        ...record,
        name: String(form.name ?? ''),
        productId: form.productId ? String(form.productId) : null,
        active,
      }
      // The grid sends changes to the rows its reader saw; the saved ones stay what the page shows.
      posted = form.criteria ? String(form.criteria) : undefined
      // The revision the form was filled in against; a caller that sends none means the current one.
      const version = form.version ? Number(form.version) : (record.version ?? undefined)
      const { criteria, gone } = postedCriteria(record.criteria, posted)
      // An old revision is refused as such by the save; this is the next try, over the rows as they are.
      result =
        gone && version === record.version
          ? { ok: false, errors: [{ field: 'criteria', code: 'manufacturing_backend.error.criterionGone' }] }
          : await ctx.call(
              'manufacturing.saveQualityTemplate',
              { id, name: record.name, productId: record.productId, active, version, criteria },
              url,
              req,
            )
      for (const error of ((result as AnyRow).errors as AnyRow[] | undefined) ?? [])
        if (error.field === 'criteria') delete error.field
      const answer = formCommandAnswer(mode, result, id)
      if (answer) return answer
      if ((result as AnyRow).ok === true) {
        const here = templatePath(url, id)
        return seeOther(`${here}${here.includes('?') ? '&' : '?'}saved=1`)
      }
    }
    const products = configure ? await templateProducts(ctx, url, req) : []
    if (record.productId && !products.some((option) => option.value === record.productId))
      products.push({ value: record.productId, label: record.productId })
    return formPageAnswer(ctx, url, req, mode, {
      screen: 'quality-template',
      id: creating ? 'new' : record.id,
      title: creating ? 'manufacturing_backend.qualityTemplates.create' : record.name,
      translate: creating,
      active: QUALITY_TEMPLATES_PATH,
      editable: configure,
      view: qualityTemplatePageView,
      data: (_) => ({
        record,
        options: {
          action: templatePath(url, creating ? 'new' : record.id),
          backHref: recordBackHref(url, QUALITY_TEMPLATES_PATH),
          products,
          configure,
          errors: resultErrors(result, _, 'manufacturing_backend.error.invalid'),
          saved: req.method === 'GET' && url.searchParams.get('saved') === '1',
          posted,
        },
      }),
    })
  }

const typed = (value: unknown) => value != null && value !== ''

/**
 * A draft's materials as its grid leaves them (M11), or null when the grid changed nothing: its rows
 * with their changes, the rows added after them, in the order shown. A row keeps its unit while it
 * keeps its product; one given another product is in that product's own unit.
 */
const postedPlan = (value: unknown, rows: AnyRow[]): AnyRow[] | null => {
  let posted: {
    added?: Array<{ id: string; index: number; values: AnyRow }>
    updated?: Array<{ id: string; values: AnyRow }>
    removed?: string[]
    order?: string[] | null
  }
  try {
    posted = JSON.parse(String(value || '{}'))
  } catch {
    return null
  }
  const added = [...(posted.added ?? [])].sort((a, b) => a.index - b.index)
  const removed = new Set((posted.removed ?? []).map(String))
  const changes = new Map((posted.updated ?? []).map((change) => [String(change.id), change.values]))
  if (!added.length && !changes.size && !removed.size && !posted.order?.length) return null
  const lines = [
    ...rows
      .filter((row) => !removed.has(String(row.id)))
      .map((row) => {
        const change = changes.get(String(row.id)) ?? {}
        const productId = typed(change.productId) ? String(change.productId) : String(row.productId)
        return {
          id: String(row.id),
          productId,
          quantity: change.quantity !== undefined ? change.quantity : row.quantity,
          ...(productId === String(row.productId) && row.uomId ? { uomId: String(row.uomId) } : {}),
        }
      }),
    ...added
      .filter((row) => !removed.has(String(row.id)))
      .map((row) => ({ id: String(row.id), productId: row.values.productId, quantity: row.values.quantity })),
  ]
  const order = posted.order
  if (order?.length) lines.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  return lines.map(({ id: _id, ...line }) => ({
    ...line,
    productId: typed(line.productId) ? String(line.productId) : '',
    quantity: line.quantity == null ? '' : String(line.quantity),
  }))
}

/** A component's pieces as the use grid takes them: editable only where it is counted in pieces. */
const piecesOf = (fact: AnyRow | undefined) => ({
  enabled: fact?.enabled === true,
  value: fact?.enabled === true && fact.pieces != null ? String(fact.pieces) : null,
})

export const orderRoute =
  (options: ManufacturingOrderOptions = {}, mode: 'page' | 'context' | 'command' = 'page') =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (crossSite(req)) return text('Forbidden', { status: 403 })
    if (mode === 'context' && req.method !== 'GET') return text('GET', { status: 405 })
    if (mode === 'command' && req.method !== 'POST') return text('POST', { status: 405 })
    const lang = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
    const _ = ctx.translate(lang)
    const commandForm = mode === 'command' ? await readForm(req) : null
    const id = commandForm?.id ?? params.id
    if (!(await ctx.allows('manufacturing.getProduction', url, req))) return writeRefusal(mode, ctx, url, req)
    let result: unknown = { ok: true }
    // A refused native form is shown again as posted, to be corrected rather than typed again.
    let refused: RefusedOrderForm | undefined
    let row = (await ctx.call('manufacturing.getProduction', { id }, url, req)) as AnyRow | null
    if (!row) return text('not found', { status: 404 })
    // Opened from another page, such as the sale that opened it (M11): its Back returns there, and
    // the order's own forms keep it. Only a path on this site's admin is followed.
    const back = returnPath(url)
    const own = new URL(
      `/admin/manufacturing/orders/${encodeURIComponent(String(row.id))}${productionScope(url)}`,
      'http://ket.local',
    )
    if (back) own.searchParams.set('returnTo', back)
    const self = `${own.pathname}${own.search}`
    if (req.method === 'POST') {
      const form = commandForm ?? (await readForm(req))
      if ((commandForm || form.version !== undefined) && String(row.version) !== form.version) {
        const code = 'manufacturing.error.version'
        return commandForm
          ? json({ ok: false, errors: [{ code }] }, { status: 409 })
          : text(_(code), { status: 409 })
      }
      const command = productionCommandName(form.action)
      if (commandForm && command !== 'apply') {
        const schema = productionCommandForms[command]
        const refusal = formRefusal(_)
        if (!refusal.check(schema, form))
          return json({ ok: false, errors: formRefusalIssues(refusal, schema) }, { status: 422 })
      }
      const workOrderId = commandForm?.workOrderId ?? url.searchParams.get('workOrderId')
      const workOrderVersion = Number(
        commandForm?.workOrderVersion ?? url.searchParams.get('workOrderVersion'),
      )
      // A draft's own form saves when submitted without a button; confirming is a button's choice.
      const plan =
        row.state === 'draft' ? postedPlan(form.plan, (row.plan as AnyRow[] | undefined) ?? []) : null
      if (form.action === 'confirm')
        result = await ctx.call(
          'manufacturing.confirmProduction',
          {
            id: row.id,
            version: Number(row.version),
            // What the order is made of, when its grid changed it (M11).
            ...(plan ? { plan } : {}),
            updateBom: Boolean(form.updateBom) && form.updateBom !== 'false',
          },
          url,
          req,
        )
      else if (form.action === 'plan' || (form.action === undefined && form.planForm))
        result = plan
          ? await ctx.call(
              'manufacturing.saveProduction',
              {
                id: row.id,
                version: Number(row.version),
                name: row.name,
                bomId: row.bomId ?? null,
                productId: row.productId,
                productQty: row.productQty,
                productUomId: row.productUomId,
                sourceLocationId: row.sourceLocationId,
                productionLocationId: row.productionLocationId,
                destinationLocationId: row.destinationLocationId,
                scheduledStart: row.scheduledStart,
                scheduledFinish: row.scheduledFinish ?? null,
                origin: row.origin ?? null,
                plan,
              },
              url,
              req,
            )
          : { ok: true }
      else if (form.action === 'start')
        result = await ctx.call(
          'manufacturing.startProduction',
          { id: row.id, version: Number(row.version) },
          url,
          req,
        )
      else if (form.action === 'complete')
        result = await ctx.call(
          'manufacturing.completeProduction',
          { id: row.id, version: Number(row.version) },
          url,
          req,
        )
      else if (form.action === 'cancel')
        result = String(form.reason ?? '').trim()
          ? await ctx.call(
              'manufacturing.cancelProduction',
              { id: row.id, version: Number(row.version), reason: form.reason },
              url,
              req,
            )
          : { ok: false, errors: [{ field: 'reason', code: 'manufacturing.error.reasonRequired' }] }
      else if (form.action === 'output')
        result = await ctx.call(
          'manufacturing.recordOutput',
          {
            id: row.id,
            quantity: form.quantity,
            version: Number(row.version),
            lotName: form.lotName || null,
            weight: form.weight || null,
          },
          url,
          req,
        )
      else if (form.action === 'return')
        result = await ctx.call(
          'manufacturing.returnComponents',
          {
            id: row.id,
            version: Number(row.version),
            components: [{ productId: form.productId, quantity: form.quantity }],
          },
          url,
          req,
        )
      else if (form.action === 'scrap')
        result = await ctx.call(
          'manufacturing.scrapProduction',
          {
            id: row.id,
            productId: form.productId,
            version: Number(row.version),
            quantity: String(form.quantity ?? ''),
            reason: form.reason,
          },
          url,
          req,
        )
      else if (form.action === 'quality') {
        // A template check posts its criteria grid; each row is a criterion's reading or verdict.
        let posted: { updated?: Array<{ id: string; values: AnyRow }> } | null = null
        if (form.results !== undefined)
          try {
            posted = JSON.parse(String(form.results || '{}'))
          } catch {
            posted = {}
          }
        result = await ctx.call(
          'manufacturing.checkQuality',
          posted
            ? {
                id: form.checkId,
                results: (posted.updated ?? []).map((change) => ({
                  criterionId: change.id,
                  value: String(change.values.value ?? change.values.verdict ?? ''),
                })),
                note: form.note || null,
              }
            : {
                id: form.checkId,
                ph: String(form.ph ?? ''),
                sensory: String(form.sensory ?? ''),
                note: form.note || null,
              },
          url,
          req,
        )
        // A refusal names its criterion in its own words.
        for (const error of ((result as AnyRow).errors as AnyRow[] | undefined) ?? [])
          if (error.field === 'results') delete error.field
      } else if (form.action === 'close')
        result = await ctx.call(
          'manufacturing.completeProduction',
          { id: row.id, version: Number(row.version), rest: form.rest },
          url,
          req,
        )
      else if (form.action === 'consume') {
        // The grid posts its changes; each changed row is a component's new total. A row is a
        // component by its product, so a row given another product drops the old line for the new one.
        let posted: {
          added?: Array<{ id: string; values: AnyRow }>
          updated?: Array<{ id: string; values: AnyRow }>
          removed?: string[]
        } = {}
        try {
          posted = JSON.parse(String(form.components || '{}'))
        } catch {}
        const removed = (posted.removed ?? []).map(String)
        // Pieces typed on a component counted in pieces travel beside it for the server to convert.
        const use = (values: AnyRow) => ({
          ...(values.consumed !== undefined && values.consumed !== null
            ? { consumed: String(values.consumed) }
            : {}),
          ...(typed(values.pieces) ? { pieces: String(values.pieces) } : {}),
        })
        const components: AnyRow[] = []
        // Before anything is recorded on an order whose lines are free, the page shows what the BOM
        // asks as each line's use (M12): a line left as shown is recorded as shown.
        const lines = (await ctx.allows('manufacturing.getConsumption', url, req))
          ? ((await ctx.call('manufacturing.getConsumption', { id: row.id }, url, req)) as AnyRow)
          : null
        // The grid posts only the fields a row changed, so a prefilled row whose product or note
        // changed but whose figure did not still uses the figure it shows: its line's BOM need.
        const shown = new Map<string, string>()
        if (lines?.prefill === true) {
          const touched = new Set([...removed, ...(posted.updated ?? []).map((change) => change.id)])
          for (const line of (lines.components as AnyRow[] | undefined) ?? [])
            if (Number(line.need) > 0) {
              shown.set(String(line.productId), String(line.need))
              if (!touched.has(String(line.productId)))
                components.push({ productId: String(line.productId), consumed: String(line.need) })
            }
        }
        const figure = (values: AnyRow) =>
          (values.consumed !== undefined && values.consumed !== null) || typed(values.pieces)
        const usage = (id: string, values: AnyRow) =>
          figure(values) ? use(values) : shown.has(id) ? { consumed: shown.get(id) } : null
        for (const change of posted.updated ?? []) {
          const swapped = typed(change.values.productId) && String(change.values.productId) !== change.id
          const used = usage(change.id, change.values)
          if (swapped) {
            removed.push(change.id)
            components.push({ productId: String(change.values.productId), ...(used ?? {}) })
          } else if (used) components.push({ productId: change.id, ...used })
        }
        for (const change of posted.added ?? [])
          if (typed(change.values.productId))
            components.push({ productId: String(change.values.productId), ...use(change.values) })
        result = await ctx.call(
          'manufacturing.consumeProduction',
          {
            id: row.id,
            version: Number(row.version),
            components,
            ...(removed.length ? { removed } : {}),
            confirmOveruse: Boolean(form.confirmOveruse) && form.confirmOveruse !== 'false',
            // Who on the floor reported the figures; sales must say (M11).
            ...(typed(form.reportedBy) ? { reportedBy: String(form.reportedBy) } : {}),
          },
          url,
          req,
        )
        // A refusal names its component in its own words; the grid field name adds nothing.
        for (const error of ((result as AnyRow).errors as AnyRow[] | undefined) ?? [])
          if (error.field === 'components') delete error.field
      } else if (form.action === 'start-work' && workOrderId)
        result = await ctx.call(
          'manufacturing.startWorkOrder',
          { id: workOrderId, version: workOrderVersion },
          url,
          req,
        )
      else if (form.action === 'pause-work' && workOrderId)
        result = await ctx.call(
          'manufacturing.pauseWorkOrder',
          { id: workOrderId, version: workOrderVersion },
          url,
          req,
        )
      else if (form.action === 'finish-work' && workOrderId)
        result = await ctx.call(
          'manufacturing.finishWorkOrder',
          { id: workOrderId, version: workOrderVersion },
          url,
          req,
        )
      else return text('unknown action', { status: 400 })
      if ((result as AnyRow).ok)
        return commandForm ? json({ ok: true, value: { id: row.id } }) : seeOther(self)
      if (commandForm) return json({ ok: false, errors: (result as AnyRow).errors }, { status: 422 })
      const refusals = ((result as AnyRow).errors as AnyRow[] | undefined) ?? []
      refused = {
        id: orderFormId(form),
        values: form,
        errors: Object.fromEntries(
          refusals
            .filter((error) => error.field)
            .map(({ field, ...error }) => [
              String(field),
              resultErrors({ errors: [error] }, _, 'manufacturing_backend.error.invalid')[0]!,
            ]),
        ),
      }
      // These refusals say what is wrong in words; the posted field name adds nothing.
      for (const error of refusals)
        if (
          [
            'components',
            'weight',
            'reason',
            'quantity',
            'lotName',
            'rest',
            'productId',
            'reportedBy',
            'ph',
            'sensory',
            'updateBom',
          ].includes(String(error.field)) ||
          String(error.field ?? '').startsWith('plan.')
        )
          delete error.field
      row = (await ctx.call('manufacturing.getProduction', { id: params.id }, url, req)) as AnyRow
    } else if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    // The queue decides what an open order is short of, against every order ahead of it.
    const queued = ['draft', 'confirmed', 'in_progress', 'to_close'].includes(String(row.state))
      ? (await optionalRead<AnyRow[]>(ctx, 'manufacturing.productionQueue', {}, url, req, [])).find(
          (entry) => entry.id === row!.id,
        )
      : undefined
    const shortages = (queued?.shortages as AnyRow[] | undefined) ?? []
    const variants = shortages.length
      ? await optionalRead<AnyRow[]>(
          ctx,
          'product.listVariants',
          { ids: shortages.map((entry) => entry.productId) },
          url,
          req,
          [],
        )
      : []
    const names = new Map(
      variants.map((variant) => [String(variant.id), String(variant.displayName ?? variant.name)]),
    )
    // The server says whether this reader records this order's use, and for sales or as the floor:
    // a salesperson records on the orders of their own sales only (M11).
    const recordingOptions =
      ['confirmed', 'in_progress'].includes(String(row.state)) &&
      (await ctx.allows('manufacturing.consumeProduction', url, req)) &&
      (await ctx.allows('manufacturing.recordingOptions', url, req))
        ? ((await ctx.call('manufacturing.recordingOptions', { id: row.id }, url, req)) as AnyRow)
        : null
    const recording = recordingOptions?.record === true
    const reports = (await ctx.allows('manufacturing.listConsumptionReports', url, req))
      ? ((await ctx.call(
          'manufacturing.listConsumptionReports',
          { productionId: row.id },
          url,
          req,
        )) as AnyRow[])
      : []
    const workLinks = await ctx.allows('manufacturing.getWorkOrder', url, req)
    // Sales reading the order it records for may not run it: only what the reader holds is offered.
    const may = {
      confirm: await ctx.allows('manufacturing.confirmProduction', url, req),
      start: await ctx.allows('manufacturing.startProduction', url, req),
      complete: await ctx.allows('manufacturing.completeProduction', url, req),
      cancel: await ctx.allows('manufacturing.cancelProduction', url, req),
      work: await ctx.allows('manufacturing.startWorkOrder', url, req),
    }
    // The order's lines, whether they are fixed (Q18) and whether its page starts them from the BOM
    // (M12): read with the lines, so a reader who records use needs no BOM of their own (Q20).
    const lineRead = recording
      ? ((await ctx.call('manufacturing.getConsumption', { id: row.id }, url, req)) as AnyRow)
      : null
    const consumption = (lineRead?.components as AnyRow[] | undefined) ?? []
    const searchProducts = recording && (await ctx.allows('product.listVariants', url, req))
    // A line added to an order may be counted in pieces too, so the column shows on an empty order.
    const countsPieces = Boolean(
      recording && options.countPieces && (await ctx.allows(options.countPieces, url, req)),
    )
    // Pieces are a way of entering use, never a stored figure of the grid's own.
    const pieceFacts =
      consumption.length && options.countPieces && (await ctx.allows(options.countPieces, url, req))
        ? new Map(
            (
              await optionalRead<AnyRow[]>(
                ctx,
                options.countPieces,
                {
                  lines: consumption.map((entry) => ({
                    id: entry.productId,
                    productId: entry.productId,
                    counted: entry.consumed ?? null,
                  })),
                },
                url,
                req,
                [],
              )
            ).map((entry) => [String(entry.id), entry]),
          )
        : null
    const cost =
      row.state !== 'draft' && (await ctx.allows('manufacturing.getProductionCost', url, req))
        ? ((await ctx.call('manufacturing.getProductionCost', { id: row.id }, url, req)) as AnyRow)
        : null
    const open = ['confirmed', 'in_progress'].includes(String(row.state))
    // BOMs stay with those who read them: sales recording use reads the policy with the lines (Q20).
    const bom =
      open && row.bomId && (await ctx.allows('manufacturing.getBom', url, req))
        ? ((await ctx.call('manufacturing.getBom', { id: row.bomId }, url, req)) as AnyRow | null)
        : null
    const floorManage = open && (await ctx.allows('manufacturing.scrapProduction', url, req))
    const checks = (
      (await ctx.allows('manufacturing.listQualityChecks', url, req))
        ? await ctx.call('manufacturing.listQualityChecks', { productionId: row.id }, url, req)
        : []
    ) as AnyRow[]
    const mayCheck = checks.length > 0 && (await ctx.allows('manufacturing.checkQuality', url, req))
    // P12: the sale or rule an order was drafted from opens for a reader who may read it.
    const kind = ['sale', 'rule'].includes(String(row.orderSource)) ? String(row.orderSource) : 'manual'
    const sourceDocument =
      kind === 'sale' && row.saleOrderId
        ? {
            label: String(row.origin ?? row.saleOrderId),
            href: (await ctx.allows('sale.getOrder', url, req))
              ? inScope(url, `/admin/sales/orders/${encodeURIComponent(String(row.saleOrderId))}`)
              : null,
          }
        : kind === 'rule' && row.orderpointId
          ? {
              label: ctx.translate(ctx.localeOf(url, req))('manufacturing_backend.source.openRule'),
              href: (await ctx.allows('stock.getOrderpointSupply', url, req))
                ? inScope(url, `/admin/stock/replenishment/${encodeURIComponent(String(row.orderpointId))}`)
                : null,
            }
          : null
    const productName = floorManage
      ? (((await ctx.call('product.listVariants', { ids: [row.productId] }, url, req)) as AnyRow[])[0]
          ?.displayName ?? null)
      : null
    const output = {
      record: open && (await ctx.allows('manufacturing.recordOutput', url, req)),
      close: open && (await ctx.allows('manufacturing.completeProduction', url, req)),
    }
    // A draft's materials, for a reader who may save or confirm it (M11).
    const draft = row.state === 'draft'
    const savesPlan = draft && (await ctx.allows('manufacturing.saveProduction', url, req))
    const planRows = draft && (may.confirm || savesPlan) ? ((row.plan as AnyRow[] | undefined) ?? []) : null
    // What the order makes is read in the reader's words where they may read products and units (Q23).
    const readsProducts = await ctx.allows('product.listVariants', url, req)
    const readsUnits = await ctx.allows('uom.listUnits', url, req)
    const [componentNames, unitNames] =
      readsProducts ||
      readsUnits ||
      consumption.length ||
      reports.length ||
      output.record ||
      output.close ||
      row.closedShort ||
      cost
        ? await Promise.all([
            readsProducts || consumption.length || reports.length
              ? (ctx.call(
                  'product.listVariants',
                  {
                    ids: [
                      ...new Set([
                        ...(readsProducts ? [String(row.productId)] : []),
                        ...(planRows ?? []).map((line) => String(line.productId)),
                        ...consumption.map((entry) => String(entry.productId)),
                        ...reports.flatMap((report) =>
                          [
                            ...((report.lines as AnyRow[] | undefined) ?? []),
                            ...changedLines(report, 'removed'),
                            ...changedLines(report, 'added'),
                          ].map((line) => String(line.productId)),
                        ),
                      ]),
                    ],
                  },
                  url,
                  req,
                ) as Promise<AnyRow[]>)
              : Promise.resolve([] as AnyRow[]),
            readsUnits ||
            consumption.length ||
            reports.length ||
            output.record ||
            output.close ||
            row.closedShort ||
            cost
              ? (ctx.call('uom.listUnits', {}, url, req) as Promise<AnyRow[]>)
              : Promise.resolve([] as AnyRow[]),
          ])
        : [[], []]
    const updatesBom =
      planRows !== null &&
      Boolean(row.bomId) &&
      may.confirm &&
      (await ctx.allows('manufacturing.saveBom', url, req))
    const searchesPlan = planRows !== null && readsProducts
    const nameOf = (rows: AnyRow[], id: unknown, field = 'name') =>
      String(rows.find((entry) => entry.id === id)?.[field] ?? id)
    const input: OrderRecordInput = [
      row!,
      resultErrors(result, _, 'manufacturing_backend.error.invalid'),
      self,
      shortages.map((entry) =>
        _('manufacturing_backend.orders.shortItem', {
          product: names.get(String(entry.productId)) ?? String(entry.productId),
          need: String(entry.need),
          available: String(entry.available),
          incoming: String(entry.incoming),
        }),
      ),
      consumption.map((entry) => ({
        productId: String(entry.productId),
        product: nameOf(componentNames, entry.productId, 'displayName'),
        unit: nameOf(unitNames, entry.uomId),
        need: String(entry.need),
        consumed: String(entry.consumed),
        returned: String(entry.returned ?? '0'),
        extra: entry.extra === true,
        used:
          entry.recorded === true ||
          [entry.consumed, entry.returned, entry.scrapped].some((value) => Number(value ?? 0) > 1e-9),
        short: String(entry.short ?? '0'),
        ...(pieceFacts ? { pieces: piecesOf(pieceFacts.get(String(entry.productId))) } : {}),
      })),
      { ...output, unit: nameOf(unitNames, row!.productUomId) },
      cost
        ? {
            provisional: String(cost.provisional),
            issued: String(cost.issued),
            actual: cost.actual == null ? null : String(cost.actual),
            currency: String(cost.currency),
            labour: cost.labour == null ? null : String(cost.labour),
            varianceHeld: cost.varianceHeld == null ? null : String(cost.varianceHeld),
            varianceSold: cost.varianceSold == null ? null : String(cost.varianceSold),
          }
        : null,
      {
        what: {
          product: nameOf(componentNames, row!.productId, 'displayName'),
          unit: nameOf(unitNames, row!.productUomId),
          scheduled: row!.scheduledStart ? String(row!.scheduledStart) : null,
        },
        ...(planRows
          ? {
              plan: {
                rows: planRows.map((line) => ({
                  id: String(line.id),
                  productId: String(line.productId),
                  product: nameOf(componentNames, line.productId, 'displayName'),
                  quantity: String(line.quantity),
                  unit: nameOf(unitNames, line.uomId),
                })),
                saved: row!.planSaved === true,
                bom: Boolean(row!.bomId),
                updateBom: updatesBom,
                searchProducts: searchesPlan,
                save: savesPlan,
              },
            }
          : {}),
        refused,
        warning: (lineRead ? lineRead.policy : bom?.consumption) === 'warning',
        fixedLines: lineRead?.fixed === true,
        prefill: lineRead?.prefill === true,
        weigh:
          Number(bom?.unitWeight ?? 0) > 0
            ? { unitWeight: String(bom!.unitWeight), tolerance: String(bom!.weightTolerance ?? 0) }
            : null,
        product: { id: String(row!.productId), name: String(productName ?? row!.productId) },
        manage: floorManage,
        recordUse: recording,
        searchProducts,
        countPieces: countsPieces,
        forSale: recordingOptions?.forSale === true,
        reporters: ((recordingOptions?.reporters as AnyRow[] | undefined) ?? []).map((person) => ({
          id: String(person.id),
          name: String(person.name),
        })),
        workLinks,
        may,
        back: recordBackHref(url, ORDERS_PATH),
        reports: reports.map((report) => ({
          id: String(report.id),
          pickingId: report.pickingId == null ? null : String(report.pickingId),
          recordedAt: String(report.recordedAt),
          recordedBy: (report.recordedBy as AnyRow | null)?.name
            ? String((report.recordedBy as AnyRow).name)
            : '',
          reportedBy: (report.reportedBy as AnyRow | null)?.name
            ? String((report.reportedBy as AnyRow).name)
            : '',
          forSale: report.forSale === true,
          lines: ((report.lines as AnyRow[] | undefined) ?? []).map((line) => ({
            product: nameOf(componentNames, line.productId, 'displayName'),
            quantity: String(line.quantity),
            unit: nameOf(unitNames, line.uomId),
            pieces: line.pieces == null ? null : String(line.pieces),
          })),
          removed: changedLines(report, 'removed').map((line) =>
            nameOf(componentNames, line.productId, 'displayName'),
          ),
          added: changedLines(report, 'added').map((line) =>
            nameOf(componentNames, line.productId, 'displayName'),
          ),
        })),
      },
      {
        check: mayCheck,
        checks: checks.map((check) => ({
          id: String(check.id),
          lotName: String(check.lotName ?? check.lotId),
          state: String(check.state),
          ph: check.ph == null ? null : String(check.ph),
          sensory: check.sensory == null ? null : String(check.sensory),
          note: check.note == null ? null : String(check.note),
          range: `${String(check.phMin ?? '—')}–${String(check.phMax ?? '—')}`,
          ...(check.templateId ? { template: qualityTemplateView(_, check) } : {}),
        })),
      },
      {
        kind: kind as 'sale' | 'rule' | 'manual',
        document: sourceDocument,
        delivery: (row!.delivery as ManufacturingOrderSource['delivery'] | undefined) ?? null,
        notice: row!.saleNotice === 'cancelled' || row!.saleNotice === 'changed' ? row!.saleNotice : null,
        done: row!.state === 'done',
      },
    ]
    const runtimeInput = (): OrderRecordInput => {
      const [record, ...detail] = input
      const { id, name, state, version, productQty, quantityProduced, closedShort, cancelReason } = record
      return [
        {
          id,
          name,
          state,
          version,
          productQty,
          quantityProduced,
          closedShort,
          cancelReason,
          workOrders: ((record.workOrders as AnyRow[]) ?? []).map(({ id, name, state, version }) => ({
            id,
            name,
            state,
            version,
          })),
          moves: ((record.moves as AnyRow[]) ?? []).map(({ id, kind, move }) => ({
            id,
            kind,
            move: { productUomQty: (move as AnyRow | undefined)?.productUomQty },
          })),
        },
        ...detail,
      ]
    }
    const envelope =
      req.method === 'GET'
        ? { data: { input: runtimeInput(), lang }, messages: await orderMessages(ctx, req, lang) }
        : undefined
    if (mode === 'context') return withHeaders(json(envelope), { 'cache-control': 'no-store' })
    const title = String(row.name)
    return adminClientPage(ctx, url, req, {
      title,
      translate: false,
      active: ORDERS_PATH,
      words: PAGE_WORDS,
      view: orderPageView,
      prepare: () => ({
        input,
        runtime: envelope ? { id: String(row.id), title, envelope } : undefined,
      }),
    })
  }

const CLOSED = ['done', 'cancelled']
/** What the list sorts by: orders still to make by when they are due, then undated ones, then closed ones. */
const dueOrder = (row: AnyRow) => {
  if (CLOSED.includes(String(row.state))) return Number.MAX_SAFE_INTEGER
  return row.deadline ? Date.parse(String(row.deadline)) : Number.MAX_SAFE_INTEGER - 1
}
const dueText = (locale: string, row: AnyRow) => {
  const delivery = row.delivery as ManufacturingOrderSource['delivery'] | undefined
  return deliveryTime(locale, delivery?.day, delivery?.window) ?? ''
}

const productionListAnswer = async (ctx: ServeContext, url: URL, req: Parameters<Route>[1], target: URL) => {
  const _ = ctx.translate(ctx.localeOf(url, req))
  // Sales can read the queue without the BOM, work centre and location grants used for planning.
  const [variants, rows] = await Promise.all([
    optionalRead<AnyRow[]>(ctx, 'product.listVariants', {}, url, req, []),
    ctx.call('manufacturing.productionQueue', {}, url, req) as Promise<AnyRow[]>,
  ])
  const productsById = new Map(
    variants.map((row) => [String(row.id), String(row.templateName ?? row.name ?? row.id)]),
  )
  const answer = await rowListAnswer(ctx, url, req, {
    spec: productionListSearch,
    target,
    view: (row) => row,
    rows: rows.map((row, index) => ({
      id: String(row.id),
      name: String(row.name),
      product: productsById.get(String(row.productId)) ?? String(row.productId),
      quantity: String(row.productQty),
      state: String(row.state),
      material: row.material ? String(row.material) : '',
      orderSource: String(row.orderSource ?? 'manual'),
      queue: index,
      deadline: dueText(_.locale, row),
      due: dueOrder(row),
    })),
    search: {
      name: 'manufacturing-order-filter',
      bodyId: 'manufacturing-order-list',
      functions: manufacturingSearchFunctions,
      labels: { searchPlaceholder: _('manufacturing_backend.orders.title') },
      fieldChoices: {
        orderSource: ORDER_SOURCES.map((value) => ({
          value,
          label: _(`manufacturing_backend.orderSource.${value}`),
        })),
      },
    },
    groupLabel: (key, value) =>
      key === 'orderSource'
        ? _(`manufacturing_backend.orderSource.${String(value || 'manual')}`)
        : manufacturingGroupLabel(_, key, value),
  })
  // The list has room for five columns beside the menu; sorted by when it is due, it shows that column.
  return withTotal(_, 'manufacturing_backend.orders.title', {
    ...answer,
    ...(answer.sorted?.key === 'due'
      ? { columns: ['name', 'product', 'deadline', 'state', 'material'] }
      : {}),
  })
}

const productionListRead = rowListReadRoute(async (ctx, url, req, href) => {
  if (!(await ctx.allows('manufacturing.productionQueue', url, req))) return null
  const target = rowListTarget(url, href, '/admin/manufacturing')
  if (!target || !sameScope(target, url)) return undefined
  return productionListAnswer(ctx, url, req, target)
})

async function workOrderListAnswer(
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  target: URL,
  rows: AnyRow[],
) {
  const _ = ctx.translate(ctx.localeOf(url, req))
  const answer = await rowListAnswer(ctx, url, req, {
    spec: workOrderListSearch,
    target,
    rows: rows.map((row, index) => ({
      id: String(row.id),
      order: String(row.productionName),
      name: String(row.name),
      workCenter: String(row.workCenterName ?? ''),
      operator: String(row.operatorName ?? ''),
      minutes: Number(row.durationExpected),
      state: String(row.state),
      queue: index,
    })),
    view: (row) => ({ ...row, operatorLabel: row.operator || _('manufacturing_backend.work.unassigned') }),
    search: {
      name: 'manufacturing-work-filter',
      bodyId: 'manufacturing-work-list',
      functions: manufacturingSearchFunctions,
      labels: { searchPlaceholder: _('manufacturing_backend.work.title') },
    },
    groupLabel: (key, value) =>
      key === 'state' && _.resolves(`manufacturing_backend.workState.${String(value)}`)
        ? _(`manufacturing_backend.workState.${String(value)}`)
        : manufacturingGroupLabel(_, key, value),
  })
  return withTotal(_, 'manufacturing_backend.work.title', answer)
}

const workOrderListRead = rowListReadRoute(async (ctx, url, req, href) => {
  if (!(await ctx.allows('manufacturing.listWorkOrders', url, req))) return null
  const target = rowListTarget(url, href, '/admin/manufacturing/work')
  if (!target || !sameScope(target, url)) return undefined
  const rows = (await ctx.call('manufacturing.listWorkOrders', {}, url, req)) as AnyRow[]
  return workOrderListAnswer(ctx, url, req, target, rows)
})

async function qualityTemplateListAnswer(
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  target: URL,
) {
  const _ = ctx.translate(ctx.localeOf(url, req))
  const rows = (await ctx.call(
    'manufacturing.listQualityTemplates',
    { includeArchived: true },
    url,
    req,
  )) as AnyRow[]
  const ids = [...new Set(rows.flatMap((row) => (row.productId ? [String(row.productId)] : [])))]
  const variants = ids.length
    ? await optionalRead<AnyRow[]>(ctx, 'product.listVariants', { ids }, url, req, [])
    : []
  const variantsById = new Map(variants.map((row) => [String(row.id), row]))
  const answer = await rowListAnswer(ctx, url, req, {
    spec: qualityTemplateListSearch,
    target,
    rows: rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      product: row.productId
        ? String(variantsById.get(String(row.productId))?.displayName ?? row.productId)
        : '—',
      criteria: ((row.criteria as AnyRow[]) ?? []).length,
      state: row.active !== false ? 'active' : 'archived',
    })),
    view: (row) => row,
  })
  return withTotal(_, 'manufacturing_backend.qualityTemplates.title', answer)
}

const qualityTemplateListRead = rowListReadRoute(async (ctx, url, req, href) => {
  if (!(await ctx.allows('manufacturing.listQualityTemplates', url, req))) return null
  const target = rowListTarget(url, href, '/admin/manufacturing/quality-templates')
  if (!target || !sameScope(target, url)) return undefined
  return qualityTemplateListAnswer(ctx, url, req, target)
})

async function consumptionListAnswer(ctx: ServeContext, url: URL, req: Parameters<Route>[1], target: URL) {
  const _ = ctx.translate(ctx.localeOf(url, req))
  const rows = (await ctx.call('manufacturing.consumptionVariance', {}, url, req)) as AnyRow[]
  const [variants, units] = rows.length
    ? await Promise.all([
        ctx.call(
          'product.listVariants',
          { ids: [...new Set(rows.map((row) => row.productId))] },
          url,
          req,
        ) as Promise<AnyRow[]>,
        ctx.call('uom.listUnits', {}, url, req) as Promise<AnyRow[]>,
      ])
    : [[], []]
  const names = (list: AnyRow[], field: string) =>
    new Map(list.map((entry) => [entry.id, String(entry[field] ?? entry.id)]))
  const products = names(variants, 'displayName')
  const unitNames = names(units, 'name')
  const number = (value: number) => formatNumber(_.locale, value, 6)
  const signed = (value: number) => `${value > 0 ? '+' : ''}${number(value)}`
  const answer = await rowListAnswer(ctx, url, req, {
    spec: varianceListSearch,
    target,
    rows: rows.map((row, index) => {
      const difference = Number(row.difference)
      return {
        id: `${String(row.productionId)}:${String(row.productId)}`,
        productionId: String(row.productionId),
        order: String(row.productionName),
        component: products.get(row.productId) ?? String(row.productId),
        unit: unitNames.get(row.uomId) ?? String(row.uomId),
        expected: Number(row.expected),
        used: Number(row.used),
        difference,
        percent: row.percent == null ? null : Number(row.percent),
        standing: difference > 1e-9 ? 'over' : difference < -1e-9 ? 'under' : 'within',
        rank: index,
      }
    }),
    view: (row) => ({
      ...row,
      expectedLabel: `${number(row.expected)} ${row.unit}`,
      usedLabel: `${number(row.used)} ${row.unit}`,
      differenceLabel: `${signed(row.difference)} ${row.unit}${row.percent == null ? '' : ` (${signed(row.percent)}%)`}`,
    }),
    search: {
      name: 'manufacturing-variance-filter',
      bodyId: 'manufacturing-variance-list',
      functions: manufacturingSearchFunctions,
      labels: { searchPlaceholder: _('manufacturing_backend.variance.title') },
    },
    groupLabel: (key, value) =>
      key === 'standing' && _.resolves(`manufacturing_backend.variance.${String(value)}`)
        ? _(`manufacturing_backend.variance.${String(value)}`)
        : manufacturingGroupLabel(_, key, value),
  })
  return withTotal(_, 'manufacturing_backend.variance.title', answer)
}

const consumptionListRead = rowListReadRoute(async (ctx, url, req, href) => {
  if (!(await ctx.allows('manufacturing.consumptionVariance', url, req))) return null
  const target = rowListTarget(url, href, CONSUMPTION_PATH)
  if (!target || !sameScope(target, url)) return undefined
  return consumptionListAnswer(ctx, url, req, target)
})

const workCenterRoute =
  (mode: FormPageMode = 'page') =>
  (ctx: ServeContext): Route =>
  async (url, req) => {
    const refused = formPageRefusal(mode, req)
    if (refused) return refused
    if (!(await ctx.allows('manufacturing.listWorkCenters', url, req))) {
      if (mode !== 'page') return writeRefusal(mode, ctx, url, req)
      return adminClientPage(ctx, url, req, {
        title: 'manufacturing_backend.workCenters.title',
        status: 403,
        words: PAGE_WORDS,
        view: workCentersPageView,
        prepare: (): WorkCentersPageData => ({ list: null }),
      })
    }
    const rows = (await ctx.call(
      'manufacturing.listWorkCenters',
      { includeArchived: true },
      url,
      req,
    )) as AnyRow[]
    const editId = url.searchParams.get('edit') ?? ''
    const editingRow = editId ? (rows.find((row) => String(row.id) === editId) ?? null) : null
    if (editId && !editingRow) return text('not found', { status: 404 })
    if (req.method === 'POST') {
      const form = await readForm(req)
      const command = form.action ?? ''
      if (command === 'archive' || command === 'restore') {
        const target = rows.find((row) => String(row.id) === String(form.id ?? ''))
        if (!target) return text('not found', { status: 404 })
        const values = workCenterValues(target)
        const result = await ctx.call(
          command === 'archive' ? 'manufacturing.archiveWorkCenter' : 'manufacturing.restoreWorkCenter',
          { id: values.id },
          url,
          req,
        )
        const answer = formCommandAnswer(mode, result, values.id)
        if (answer) return answer
        if ((result as AnyRow).ok) return seeOther(returnPath(url) ?? workCenterListPath(url))
        const _ = ctx.translate(ctx.localeOf(url, req))
        return workCentersPage(
          ctx,
          url,
          req,
          rows,
          values,
          resultErrors(result, _, 'manufacturing_backend.error.invalid'),
          true,
          true,
        )
      }

      const legacyId = form.id ?? ''
      const legacyRow = legacyId ? (rows.find((row) => String(row.id) === String(legacyId)) ?? null) : null
      const current = editingRow ?? legacyRow
      const values = workCenterValues({ ...form, id: editId || legacyId || undefined })
      const result = await saveWorkCenter(ctx, url, req, values)
      const answer = formCommandAnswer(mode, result, values.id ?? (result as AnyRow).id)
      if (answer) return answer
      if ((result as AnyRow).ok) return seeOther(returnPath(url) ?? workCenterListPath(url))
      const _ = ctx.translate(ctx.localeOf(url, req))
      return workCentersPage(
        ctx,
        url,
        req,
        rows,
        values,
        resultErrors(result, _, 'manufacturing_backend.error.invalid'),
        Boolean(current),
        true,
      )
    }
    return workCentersPage(
      ctx,
      url,
      req,
      rows,
      editingRow ? workCenterValues(editingRow) : undefined,
      [],
      Boolean(editingRow),
      false,
      mode,
    )
  }

/** One work center at its own address, read by the collection's route. */
const workCenterRecordRoute =
  (mode: FormPageMode) =>
  (ctx: ServeContext): Route =>
  (url, req, params) => {
    const target = new URL(url)
    if (params.id === 'new') target.searchParams.set('create', '1')
    else target.searchParams.set('edit', params.id)
    return workCenterRoute(mode)(ctx)(target, req, params)
  }

const makeToOrderRoute =
  (mode: FormPageMode = 'page') =>
  (ctx: ServeContext): Route =>
  async (url, req) => {
    const refused = formPageRefusal(mode, req)
    if (refused) return refused
    const here = inScope(url, '/admin/manufacturing/make-to-order')
    const configure = await ctx.allows('manufacturing.saveMakeToOrder', url, req)
    let result: unknown = { ok: true }
    let changes: string | undefined
    if (req.method === 'POST') {
      if (!configure) return writeRefusal(mode, ctx, url, req)
      const form = await readForm(req)
      changes = form.products ? String(form.products) : undefined
      // The grid posts its changes: a row is its product, so only added and removed rows count.
      let posted: { added?: Array<{ values: AnyRow }>; removed?: string[] } = {}
      try {
        posted = JSON.parse(changes ?? '{}')
      } catch {}
      result = await ctx.call(
        'manufacturing.saveMakeToOrder',
        {
          added: (posted.added ?? []).map((change) => String(change.values.productId ?? '')).filter(Boolean),
          removed: (posted.removed ?? []).map(String),
        },
        url,
        req,
      )
      for (const error of ((result as AnyRow).errors as AnyRow[] | undefined) ?? [])
        if (error.field === 'added' || error.field === 'removed') delete error.field
      const answer = formCommandAnswer(mode, result, 'make-to-order')
      if (answer) return answer
      if ((result as AnyRow).ok === true) return seeOther(`${here}${here.includes('?') ? '&' : '?'}saved=1`)
    }
    const listed = (await ctx.call('manufacturing.listMakeToOrder', {}, url, req)) as AnyRow[]
    const names = listed.length
      ? new Map(
          (
            (await ctx.call(
              'product.listVariants',
              { ids: listed.map((row) => row.productId) },
              url,
              req,
            )) as AnyRow[]
          ).map((variant) => [String(variant.id), String(variant.displayName ?? variant.name)]),
        )
      : new Map<string, string>()
    const searchProducts = configure && (await ctx.allows('product.listVariants', url, req))
    return formPageAnswer(ctx, url, req, mode, {
      screen: 'make-to-order',
      id: 'make-to-order',
      title: 'manufacturing_backend.makeToOrder.title',
      translate: true,
      active: MAKE_TO_ORDER_PATH,
      editable: configure,
      view: makeToOrderPageView,
      data: (_) => ({
        data: {
          rows: listed
            .map((row) => ({
              productId: String(row.productId),
              product: names.get(String(row.productId)) ?? String(row.productId),
            }))
            .sort((a, b) => a.product.localeCompare(b.product)),
          configure,
          searchProducts,
        },
        action: here,
        errors: resultErrors(result, _, 'manufacturing_backend.error.invalid'),
        saved: url.searchParams.get('saved') === '1',
        posted: changes,
      }),
    })
  }

const operatorSkillsRoute =
  (mode: FormPageMode = 'page') =>
  (ctx: ServeContext): Route =>
  async (url, req) => {
    const refused = formPageRefusal(mode, req)
    if (refused) return refused
    const here = inScope(url, '/admin/manufacturing/skills')
    const configure = await ctx.allows('manufacturing.saveOperatorSkills', url, req)
    const read = async () =>
      ((await ctx.call('manufacturing.listOperatorSkills', {}, url, req)) as AnyRow[])
        .map(
          (row): OperatorSkillRow => ({
            id: String(row.id),
            userId: String(row.userId),
            skill: String(row.skill),
            level: Number(row.level),
            lead: row.lead === true,
          }),
        )
        .sort((a, b) => a.skill.localeCompare(b.skill) || a.userId.localeCompare(b.userId))
    let result: unknown = { ok: true }
    let changes: string | undefined
    if (req.method === 'POST') {
      if (!configure) return writeRefusal(mode, ctx, url, req)
      const form = await readForm(req)
      changes = form.skills ? String(form.skills) : undefined
      // The grid posts its changes; the whole grid is saved at once, saved rows with their edits.
      let posted: {
        added?: Array<{ values: AnyRow }>
        updated?: Array<{ id: string; values: AnyRow }>
        removed?: string[]
      } = {}
      try {
        posted = JSON.parse(changes ?? '{}')
      } catch {}
      const removed = (posted.removed ?? []).map(String)
      const edits = new Map((posted.updated ?? []).map((change) => [String(change.id), change.values]))
      const rows = [
        ...(await read())
          .filter((row) => !removed.includes(row.id))
          .map((row) => ({ ...row, ...(edits.get(row.id) ?? {}), userId: row.userId, skill: row.skill })),
        ...(posted.added ?? []).map((change) => change.values),
      ].map((row) => ({ userId: row.userId, skill: row.skill, level: row.level, lead: row.lead === true }))
      result = await ctx.call('manufacturing.saveOperatorSkills', { rows, removed }, url, req)
      // A refusal names its row in its own words; the field name adds nothing.
      for (const error of ((result as AnyRow).errors as AnyRow[] | undefined) ?? [])
        if (error.field === 'rows' || error.field === 'removed') delete error.field
      const answer = formCommandAnswer(mode, result, 'skills')
      if (answer) return answer
      if ((result as AnyRow).ok === true) return seeOther(`${here}${here.includes('?') ? '&' : '?'}saved=1`)
    }
    const [rows, centers, people] = await Promise.all([
      read(),
      ctx.call('manufacturing.listWorkCenters', {}, url, req) as Promise<AnyRow[]>,
      configure
        ? (ctx.call('manufacturing.listOperatorCandidates', {}, url, req) as Promise<AnyRow[]>)
        : Promise.resolve([] as AnyRow[]),
    ])
    const skills = new Map<string, string[]>()
    for (const center of centers)
      if (center.active !== false && String(center.skill ?? '').trim())
        skills.set(String(center.skill).trim(), [
          ...(skills.get(String(center.skill).trim()) ?? []),
          String(center.name),
        ])
    // Without the configure grant the names come from the saved rows.
    const names = configure
      ? people.map((person) => ({ id: String(person.id), name: String(person.name) }))
      : [
          ...new Map(
            ((await ctx.call('manufacturing.listOperatorSkills', {}, url, req)) as AnyRow[]).map((row) => [
              String(row.userId),
              { id: String(row.userId), name: String(row.name) },
            ]),
          ).values(),
        ]
    return formPageAnswer(ctx, url, req, mode, {
      screen: 'skills',
      id: 'skills',
      title: 'manufacturing_backend.skills.title',
      translate: true,
      active: SKILLS_PATH,
      editable: configure,
      view: operatorSkillsPageView,
      data: (_) => ({
        data: {
          rows,
          people: names,
          skills: [...skills].map(([skill, list]) => ({ skill, centers: list })),
          configure,
        },
        action: here,
        errors: resultErrors(result, _, 'manufacturing_backend.error.invalid'),
        saved: req.method === 'GET' && url.searchParams.get('saved') === '1',
        posted: changes,
      }),
    })
  }

const workOrderRoute =
  (mode: FormPageMode = 'page') =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    const refused = formPageRefusal(mode, req)
    if (refused) return refused
    const command = mode === 'command' ? await readForm(req) : null
    const row = (await ctx.call(
      'manufacturing.getWorkOrder',
      { id: command?.id ?? params.id },
      url,
      req,
    )) as AnyRow | null
    if (!row) return text('not found', { status: 404 })
    const path = keepReturn(url, inScope(url, `${WORK_PATH}/${encodeURIComponent(String(row.id))}`))
    let result: unknown = { ok: true }
    let values: Record<string, string> | undefined
    if (req.method === 'POST') {
      const form = command ?? (await readForm(req))
      // The revision the reader saw; a caller that sends none means the current one.
      const version = Number(form.version || row.version)
      // A run ends with the minutes it took: the page always asks, so empty is refused here.
      const minutesOf = (value: unknown) => (String(value ?? '').trim() ? String(value) : 'missing')
      if (form.action === 'start')
        result = await ctx.call('manufacturing.startWorkOrder', { id: row.id, version }, url, req)
      else if (form.action === 'pause') {
        values = { pauseMinutes: String(form.pauseMinutes ?? '') }
        result = await ctx.call(
          'manufacturing.pauseWorkOrder',
          { id: row.id, version, minutes: minutesOf(form.pauseMinutes) },
          url,
          req,
        )
      } else if (form.action === 'take') {
        values = { minutes: String(form.minutes ?? '') }
        result = await ctx.call(
          'manufacturing.takeWorkOrder',
          { id: row.id, version, minutes: row.state === 'in_progress' ? minutesOf(form.minutes) : null },
          url,
          req,
        )
      } else if (form.action === 'output') {
        values = {
          quantity: String(form.quantity ?? ''),
          lotName: String(form.lotName ?? ''),
          weight: String(form.weight ?? ''),
        }
        result = await ctx.call(
          'manufacturing.recordOutput',
          {
            id: row.productionId,
            // Output belongs to the order, so it is checked against the order's revision, not the operation's.
            version: Number(form.productionVersion || row.productionVersion),
            quantity: values.quantity,
            lotName: values.lotName || null,
            weight: values.weight || null,
          },
          url,
          req,
        )
      } else if (form.action === 'finish') {
        // The page asks for the minutes; an empty field must not fall back to the clock.
        values = {
          actualMinutes: String(form.actualMinutes ?? ''),
          note: String(form.note ?? ''),
          loss: String(form.loss ?? ''),
        }
        result = values.actualMinutes.trim()
          ? await ctx.call(
              'manufacturing.finishWorkOrder',
              {
                id: row.id,
                version,
                actualMinutes: values.actualMinutes,
                note: values.note,
                loss: values.loss,
              },
              url,
              req,
            )
          : { ok: false, errors: [{ field: 'actualMinutes', code: 'manufacturing.error.minutesInvalid' }] }
      } else if (form.action === 'assign') {
        values = {
          operatorId: String(form.operatorId ?? ''),
          assignMinutes: String(form.assignMinutes ?? ''),
        }
        result = await ctx.call(
          'manufacturing.assignWorkOrder',
          {
            id: row.id,
            version,
            operatorId: values.operatorId || null,
            minutes: row.state === 'in_progress' ? minutesOf(form.assignMinutes) : null,
          },
          url,
          req,
        )
      } else return text('unknown action', { status: 400 })
      const answer = formCommandAnswer(mode, result, row.id)
      if (answer) return answer
      if ((result as AnyRow).ok) return seeOther(path)
      // Each refusal names its own field in words; the posted field name adds nothing.
      for (const error of ((result as AnyRow).errors as AnyRow[] | undefined) ?? [])
        if (
          ['actualMinutes', 'operatorId', 'minutes', 'loss', 'weight', 'quantity'].includes(
            String(error.field),
          )
        )
          delete error.field
    }
    // The operation knows its people by their recorded skills; anyone else is named from the company's staff.
    const runs = (row.runs as AnyRow[] | undefined) ?? []
    const unnamed = (person: AnyRow) => person.operatorId && person.operatorName === person.operatorId
    if ([row, ...runs].some(unnamed)) {
      const staff = await optionalRead<AnyRow[]>(
        ctx,
        'manufacturing.listOperatorCandidates',
        {},
        url,
        req,
        [],
      )
      const names = new Map(staff.map((person) => [String(person.id), String(person.name)]))
      const unknown = ctx.translate(ctx.localeOf(url, req))('manufacturing_backend.work.operatorUnknown')
      for (const person of [row, ...runs])
        if (unnamed(person)) person.operatorName = names.get(String(person.operatorId)) ?? unknown
    }
    const me = (await ctx.requestIdentityOf(url, req))?.userId
    const may = {
      work: await ctx.allows('manufacturing.startWorkOrder', url, req),
      assign: await ctx.allows('manufacturing.assignWorkOrder', url, req),
      take:
        Boolean(me) && row.operatorId !== me && (await ctx.allows('manufacturing.takeWorkOrder', url, req)),
      output: Boolean(row.last) && (await ctx.allows('manufacturing.recordOutput', url, req)),
    }
    const order = (await ctx.allows('manufacturing.getProduction', url, req))
      ? ((await ctx.call('manufacturing.getProduction', { id: row.productionId }, url, req)) as AnyRow | null)
      : null
    const bom =
      order && may.output && order.bomId
        ? ((await ctx.call('manufacturing.getBom', { id: order.bomId }, url, req)) as AnyRow | null)
        : null
    const unit =
      order && (await ctx.allows('uom.listUnits', url, req))
        ? String(
            ((await ctx.call('uom.listUnits', {}, url, req)) as AnyRow[]).find(
              (entry) => entry.id === order.productUomId,
            )?.name ?? order.productUomId,
          )
        : ''
    return formPageAnswer(ctx, url, req, mode, {
      screen: 'work',
      id: String(row.id),
      title: `${String(row.productionName)} · ${String(row.name)}`,
      translate: false,
      active: WORK_PATH,
      editable: Object.values(may).some(Boolean),
      view: workOrderScreen,
      data: (_): WorkOrderPageOptions => ({
        row,
        action: path,
        backHref: recordBackHref(url, WORK_PATH),
        orderHref: inScope(
          url,
          `/admin/manufacturing/orders/${encodeURIComponent(String(row.productionId))}`,
        ),
        errors: resultErrors(result, _, 'manufacturing_backend.error.invalid'),
        may,
        unit,
        weigh:
          Number(bom?.unitWeight ?? 0) > 0
            ? { unitWeight: String(bom!.unitWeight), tolerance: String(bom!.weightTolerance ?? 0) }
            : null,
        ...(values ? { values } : {}),
      }),
    })
  }

export const routes: Record<string, RouteEntry> = {
  '/admin/manufacturing':
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method === 'POST')
        return submitProductionCreate(ctx, url, req, `/admin/manufacturing${productionScope(url)}`)
      if (req.method !== 'GET') return text('GET or POST', { status: 405 })
      // `?orderSource=sale` is a link a sale or a rule can hand out: it becomes the list's own filter.
      const wantedSource = url.searchParams.get('orderSource')
      if (wantedSource !== null) {
        const base = new URL(url)
        base.searchParams.delete('orderSource')
        if (!(ORDER_SOURCES as readonly string[]).includes(wantedSource))
          return seeOther(`${base.pathname}${base.search}`)
        const { state } = parseListState(productionListSearch, base)
        const filters = [
          ...state.filters.filter((filter) => !('field' in filter) || filter.field !== 'orderSource'),
          { kind: 'rule' as const, field: 'orderSource', operator: 'equals' as const, value: wantedSource },
        ]
        return seeOther(encodeListState({ ...state, filters }, base))
      }
      return adminClientPage(ctx, url, req, {
        title: 'manufacturing_backend.orders.title',
        words: PAGE_WORDS,
        view: ordersPageView,
        prepare: async (_) => {
          const [initial, plans] = await Promise.all([
            productionListAnswer(ctx, url, req, url),
            ctx.allows('manufacturing.saveProduction', url, req),
          ])
          const scope = productionScope(url)
          return {
            list: orderListProps(_, initial, scope),
            createHref: plans ? `${ORDERS_PATH}/new${scope}` : null,
          }
        },
      })
    },

  '/admin/manufacturing/read': productionListRead,

  '/admin/manufacturing/new/context':
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET') return text('GET', { status: 405 })
      if (crossSite(req) || !(await ctx.allows('manufacturing.saveProduction', url, req)))
        return text('Forbidden', { status: 403 })
      const lang = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
      const envelope = await productionCreateContext(ctx, url, req, lang)
      return withHeaders(json(envelope), { 'cache-control': 'no-store' })
    },

  '/admin/manufacturing/new/command': commandRoute(
    (ctx) => (url, req) =>
      req.method === 'POST'
        ? submitProductionCreate(ctx, url, req, url.pathname, true)
        : Promise.resolve(text('POST', { status: 405 })),
  ),

  '/admin/manufacturing/new':
    (ctx: ServeContext): Route =>
    async (url, req) => {
      const here = `${url.pathname}${url.search}`
      if (req.method === 'POST') return submitProductionCreate(ctx, url, req, here)
      if (req.method !== 'GET') return text('GET or POST', { status: 405 })
      return productionCreatePage(ctx, url, req, here)
    },

  '/admin/manufacturing/order-command': commandRoute(orderRoute({}, 'command')),
  '/admin/manufacturing/orders/{id}/context': orderRoute({}, 'context'),
  '/admin/manufacturing/orders/{id}': orderRoute(),

  // M11: the products a sale drafts an order for without a BOM, behind the settings gear.
  '/admin/manufacturing/make-to-order/command': commandRoute(makeToOrderRoute('command')),
  '/admin/manufacturing/make-to-order/context': makeToOrderRoute('context'),
  '/admin/manufacturing/make-to-order': makeToOrderRoute(),

  '/admin/manufacturing/skills/command': commandRoute(operatorSkillsRoute('command')),
  '/admin/manufacturing/skills/context': operatorSkillsRoute('context'),
  '/admin/manufacturing/skills': operatorSkillsRoute(),

  '/admin/manufacturing/quality-templates':
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET') return text('GET', { status: 405 })
      return adminClientPage(ctx, url, req, {
        title: 'manufacturing_backend.qualityTemplates.title',
        active: QUALITY_TEMPLATES_PATH,
        words: PAGE_WORDS,
        view: qualityTemplatesPageView,
        prepare: async (_) => {
          const [initial, configure] = await Promise.all([
            qualityTemplateListAnswer(ctx, url, req, url),
            ctx.allows('manufacturing.saveQualityTemplate', url, req),
          ])
          const scope = productionScope(url)
          return {
            list: qualityTemplateListProps(_, initial, scope),
            createHref: configure ? `${QUALITY_TEMPLATES_PATH}/new${scope}` : null,
          }
        },
      })
    },

  '/admin/manufacturing/quality-templates/read': qualityTemplateListRead,

  '/admin/manufacturing/quality-templates/command': commandRoute(qualityTemplateRoute('command')),
  '/admin/manufacturing/quality-templates/{id}/context': qualityTemplateRoute('context'),
  '/admin/manufacturing/quality-templates/new': qualityTemplateRoute(),

  '/admin/manufacturing/quality-templates/{id}': qualityTemplateRoute(),

  '/admin/manufacturing/consumption':
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET') return text('GET', { status: 405 })
      return adminClientPage(ctx, url, req, {
        title: 'manufacturing_backend.variance.title',
        active: CONSUMPTION_PATH,
        words: PAGE_WORDS,
        view: consumptionPageView,
        prepare: async (_) => ({
          list: consumptionListProps(
            _,
            await consumptionListAnswer(ctx, url, req, url),
            productionScope(url),
          ),
        }),
      })
    },

  '/admin/manufacturing/consumption/read': consumptionListRead,

  '/admin/manufacturing/work':
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET') return text('GET', { status: 405 })
      const rows = (await ctx.call('manufacturing.listWorkOrders', {}, url, req)) as AnyRow[]
      // `?workcenter=<id>` is a link a work center can hand out: it becomes the list's own filter
      // on that work center, which the bar counts and clears like any other.
      const centerId = url.searchParams.get('workcenter')
      if (centerId) {
        const name =
          rows.find((row) => String(row.workCenterId) === centerId)?.workCenterName ??
          ((await ctx.call('manufacturing.listWorkCenters', {}, url, req)) as AnyRow[]).find(
            (center) => String(center.id) === centerId,
          )?.name
        const base = new URL(url)
        base.searchParams.delete('workcenter')
        if (!name) return seeOther(`${base.pathname}${base.search}`)
        const { state } = parseListState(workOrderListSearch, base)
        const filters = [
          ...state.filters,
          { kind: 'rule' as const, field: 'workCenter', operator: 'equals' as const, value: String(name) },
        ]
        return seeOther(encodeListState({ ...state, filters }, base))
      }
      return adminClientPage(ctx, url, req, {
        title: 'manufacturing_backend.work.title',
        active: WORK_PATH,
        words: PAGE_WORDS,
        view: workPageView,
        prepare: async (_) => ({
          list: workListProps(_, await workOrderListAnswer(ctx, url, req, url, rows), productionScope(url)),
        }),
      })
    },

  '/admin/manufacturing/work/read': workOrderListRead,

  '/admin/manufacturing/work/command': commandRoute(workOrderRoute('command')),
  '/admin/manufacturing/work/{id}/context': workOrderRoute('context'),
  '/admin/manufacturing/work/{id}': workOrderRoute(),

  '/admin/manufacturing/boms':
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET') return text('GET', { status: 405 })
      return bomsPage(ctx, url, req)
    },

  '/admin/manufacturing/boms/read': bomListRead,
  '/admin/manufacturing/boms/record-command': commandRoute(bomRecordCommand),
  '/admin/manufacturing/boms/{id}/context': bomContext,
  '/admin/manufacturing/boms/{id}': bomPageRoute,

  '/admin/manufacturing/boms/new': bomNewRoute,

  '/admin/manufacturing/work-centers': (ctx) => (url, req, params) => {
    // The list's old addresses for its form lead to the form's own page.
    const edit = url.searchParams.get('edit')
    if (req.method === 'GET' && (edit || url.searchParams.get('create') === '1')) {
      const target = new URL(url)
      target.pathname = `${WORK_CENTERS_PATH}/${edit ? encodeURIComponent(edit) : 'new'}`
      target.searchParams.delete('edit')
      target.searchParams.delete('create')
      return seeOther(`${target.pathname}${target.search}`)
    }
    return workCenterRoute()(ctx)(url, req, params)
  },
  '/admin/manufacturing/work-centers/read': workCenterListRead,
  '/admin/manufacturing/work-centers/command': commandRoute(workCenterRoute('command')),
  '/admin/manufacturing/work-centers/{id}/context': workCenterRecordRoute('context'),
  '/admin/manufacturing/work-centers/{id}': workCenterRecordRoute('page'),
}
