// The routes of a program: its form, and the workspace with its conditions, rewards and simulation.
import { minorText, multiplyToMinor, scaleOf } from '../account/money.ts'
import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, Row, ServeContext, Translator } from '@faifoapp/ketjs'
import { adminClientPage } from '../backend/client-page.ts'
import { readForm, seeOther } from '../backend/forms.ts'
import { inScope } from '../../ui/scope.ts'
import { PROGRAM_TYPES } from '../loyalty/types.ts'
import { bool, rows, type Catalog, type Choice } from './screens/program/fields.ts'
import { programPageView, type ProgramModal } from './screens/program/page.tsx'
import { PROGRAMS_PATH } from './screens/program/record-frame.tsx'
import { newProgramPageView } from './screens/program-new/page.tsx'

const MODALS: readonly ProgramModal[] = ['rule', 'reward', 'activate', 'archive', 'restore']
/** The program types and reward kinds are named by the loyalty module itself. */
const PROGRAM_WORDS = ['loyalty_backend.', 'loyalty.program.', 'loyalty.reward.']

const selected = (form: Record<string, string>, key: string) =>
  Object.keys(form)
    .filter((name) => name.startsWith(`${key}:`) && bool(form[name]))
    .map((name) => name.slice(key.length + 1))
const errorsOf = (_: Translator, result: Row) =>
  rows(result.errors).map((error) => _(String(error.code), error.params as Row))
const pathFor = (url: URL, path: string) => inScope(url, path)
const safePost = (req: Parameters<Route>[1]) => {
  if (!req.headers.origin) return true
  try {
    return new URL(String(req.headers.origin)).host === String(req.headers.host)
  } catch {
    return false
  }
}
/** The records a program's forms choose from, by id and name: a page carries no more of them. */
const choicesOf = (records: unknown): Choice[] =>
  rows(records).map((row) => ({ id: String(row.id), name: String(row.name) }))
const catalogOf = async (ctx: ServeContext, url: URL, req: Parameters<Route>[1]): Promise<Catalog> => {
  const [templates, pricelists, partners, warehouses] = await Promise.all([
    ctx.call('product.listTemplates', { withVariants: true }, url, req),
    ctx.call('pricing.listPricelists', {}, url, req),
    ctx.call('partner.listPartners', { includeArchived: false }, url, req),
    ctx.call('stock.listWarehouses', {}, url, req),
  ])
  return {
    products: rows(templates)
      .filter((template) => template.active && template.saleOk)
      .flatMap((template) =>
        rows(template.variants)
          .filter((product) => product.active)
          .map(
            (product): Choice => ({
              id: String(product.id),
              name: `${String(template.name)}${product.defaultCode ? ` · ${String(product.defaultCode)}` : ''}`,
            }),
          ),
      ),
    warehouses: choicesOf(warehouses),
    pricelists: choicesOf(pricelists),
    partners: choicesOf(partners),
  }
}
const programValues = (form: Record<string, string>, program: Row): Row => ({
  name: form.name ?? '',
  programType: program.programType,
  ...(program.currency ? { currency: program.currency } : {}),
  startDate: form.startDate || null,
  endDate: form.endDate || null,
  availableSale: bool(form.availableSale),
  availablePos: bool(form.availablePos),
  appliesOn: form.appliesOn ?? 'both',
  pointName: form.pointName || undefined,
  limitUsage: bool(form.limitUsage),
  maxUsage: form.maxUsage ? Number(form.maxUsage) : undefined,
  portalVisible: bool(form.portalVisible),
  pricelistIds: selected(form, 'pricelistIds'),
  voucherValidityDays: Number(form.voucherValidityDays || 30),
})
const configure = (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  program: Row,
  form: Record<string, string>,
  entity: string,
  values: Row,
  entityId?: string,
) =>
  ctx.call(
    'loyalty.program.configure',
    {
      id: program.id,
      expectedVersion: Number(form.version),
      entity,
      ...(entityId ? { entityId } : {}),
      values,
    },
    url,
    req,
  ) as Promise<Row>

export const newProgramRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (!['GET', 'POST'].includes(req.method ?? '')) return text('GET or POST', { status: 405 })
    const catalog = await catalogOf(ctx, url, req)
    let program: Row = { programType: url.searchParams.get('type') ?? 'loyalty' }
    if (!PROGRAM_TYPES.includes(String(program.programType) as never))
      return text('Invalid program type', { status: 400 })
    let errors: string[] = []
    if (req.method === 'POST') {
      if (!safePost(req)) return text('Forbidden', { status: 403 })
      const form = await readForm(req)
      const id = randomUUID()
      const result = await configure(
        ctx,
        url,
        req,
        { ...program, id },
        { ...form, version: '0' },
        'program',
        programValues(form, program),
      )
      if (result.ok) return seeOther(pathFor(url, `${PROGRAMS_PATH}/${id}`))
      errors = errorsOf(ctx.translate(ctx.localeOf(url, req)), result)
      program = { ...program, ...programValues(form, program) }
    }
    return adminClientPage(ctx, url, req, {
      title: 'loyalty_backend.action.createProgram',
      words: PROGRAM_WORDS,
      view: newProgramPageView,
      prepare: () => ({ action: url.pathname + url.search, program, catalog, errors }),
    })
  }

export const programWorkspaceRoute =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (!['GET', 'POST'].includes(req.method ?? '')) return text('GET or POST', { status: 405 })
    const program = (await ctx.call('loyalty.program.inspect', { id: params.id }, url, req)) as Row | null
    if (!program) return text('Not found', { status: 404 })
    const catalog = await catalogOf(ctx, url, req)
    const canWrite = await ctx.allows('loyalty.program.configure', url, req)
    const canTransition = await ctx.allows('loyalty.program.transition', url, req)
    const path = `${PROGRAMS_PATH}/${encodeURIComponent(params.id)}`
    const href = (query = '') => pathFor(url, path + query)
    const tab = url.searchParams.get('tab') ?? 'overview'
    const modal = url.searchParams.get('modal') as ProgramModal | null
    if (modal && !MODALS.includes(modal)) return text('Not found', { status: 404 })
    const entryId = url.searchParams.get('entry') ?? 'new'
    let entry: Row = {
      rewardType:
        program.programType === 'buy_x_get_y'
          ? 'product'
          : (url.searchParams.get('rewardType') ?? 'discount'),
    }
    if (modal === 'rule' || modal === 'reward') {
      if (entryId !== 'new') {
        const found = rows(program[modal === 'rule' ? 'rules' : 'rewards']).find((row) => row.id === entryId)
        if (!found) return text('Not found', { status: 404 })
        entry = found
      }
    }
    let errors: string[] = []
    let preview: Row | null = null
    let submitted: Record<string, string> = {}
    if (req.method === 'POST') {
      if (!safePost(req)) return text('Forbidden', { status: 403 })
      const form = await readForm(req)
      submitted = form
      let result: Row
      if (modal === 'activate' || modal === 'archive' || modal === 'restore')
        result = (await ctx.call(
          'loyalty.program.transition',
          { id: params.id, expectedVersion: Number(form.version), action: modal },
          url,
          req,
        )) as Row
      else if (modal === 'rule' || modal === 'reward') {
        const values: Row =
          form.operation === 'toggle'
            ? { active: !entry.active }
            : modal === 'rule'
              ? {
                  ...form,
                  productIds: selected(form, 'productIds'),
                  pointMode: form.pointMode ?? 'order',
                  pointAmount:
                    form.pointMode === 'money'
                      ? (1 / Number(form.rate)).toFixed(12).replace(/0+$/, '').replace(/\.$/, '')
                      : form.rate || '1',
                  taxMode: form.taxMode ?? 'excl',
                }
              : {
                  ...form,
                  productIds: selected(form, 'productIds'),
                  rewardType: entry.rewardType,
                  discountApplicability: form.scope === 'specific' ? 'specific' : 'order',
                  requiredPoints: form.requiredPoints || '1',
                  discountMaximum: form.discountMaximum || undefined,
                }
        result = await configure(
          ctx,
          url,
          req,
          program,
          form,
          modal,
          values,
          entryId === 'new' ? randomUUID() : entryId,
        )
        entry = { ...entry, ...values, rate: form.rate }
      } else if (tab === 'simulator') {
        const lines = [0, 1, 2, 3, 4]
          .filter((index) => form[`product${index}`])
          .map((index) => ({
            id: String(index),
            productId: form[`product${index}`],
            quantity: Number(form[`quantity${index}`] || 1),
            untaxed: minorText(
              multiplyToMinor(
                [form[`quantity${index}`] || '1', form[`price${index}`] || '0'],
                scaleOf(program.currency),
              ),
              scaleOf(program.currency),
            ),
            total: minorText(
              multiplyToMinor(
                [form[`quantity${index}`] || '1', form[`total${index}`] || form[`price${index}`] || '0'],
                scaleOf(program.currency),
              ),
              scaleOf(program.currency),
            ),
            lineKind: 'product',
          }))
        if (Number(form.shipping) > 0 && lines[0])
          lines.push({
            id: 'shipping',
            productId: lines[0].productId,
            quantity: 1,
            untaxed: form.shipping!,
            total: form.shipping!,
            lineKind: 'shipping',
          })
        result = (await ctx.call(
          'loyalty.program.preview',
          {
            id: params.id,
            expectedVersion: Number(form.version),
            ...(form.availablePoints !== '' ? { availablePoints: form.availablePoints } : {}),
            order: {
              orderId: 'preview',
              orderType: form.channel || 'sale',
              date: form.date || new Date().toISOString(),
              currency: program.currency,
              partnerId: form.partnerId || null,
              warehouseId: form.warehouseId || null,
              pricelistId: form.pricelistId || null,
              codes: form.code ? [form.code] : [],
              lines,
            },
          },
          url,
          req,
        )) as Row
        preview = result
      } else result = await configure(ctx, url, req, program, form, 'program', programValues(form, program))
      if (result.ok && !preview) {
        const target = form.returnTo ? new URL(form.returnTo, url.origin) : null
        const adminDestination =
          target?.origin === url.origin &&
          (target.pathname === '/admin' || target.pathname.startsWith('/admin/'))
        return seeOther(
          adminDestination
            ? target.pathname + target.search
            : href(`?tab=${modal === 'rule' ? 'rules' : modal === 'reward' ? 'rewards' : tab}`),
        )
      }
      errors = errorsOf(ctx.translate(ctx.localeOf(url, req)), result)
    }
    return adminClientPage(ctx, url, req, {
      title: String(program.name),
      translate: false,
      words: PROGRAM_WORDS,
      view: programPageView,
      prepare: (_) => ({
        action: url.pathname + url.search,
        program,
        held:
          req.method === 'POST' && !modal ? { ...program, ...programValues(submitted, program) } : program,
        readiness: rows(program.readiness)
          .map((error) => _(String(error.code)))
          .join(' '),
        catalog,
        canWrite,
        canTransition,
        tab,
        modal,
        entry,
        entryId,
        errors,
        submitted,
        preview,
      }),
    })
  }
