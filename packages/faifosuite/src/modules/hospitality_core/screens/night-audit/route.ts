// The night audit's address: GET reads the page for one property and business date, POST runs its two commands.
import { randomUUID } from 'node:crypto'
import { text, type RouteEntry } from '@faifoapp/ketjs'
import { hospitalityClientPage } from '../hospitality-admin-page.tsx'
import { dateKeyIn } from '../../calendar.ts'
import { propertyTimezone, redirected } from '../request/common.tsx'
import { readForm } from '../../../backend/forms.ts'
import type { PropertyRow } from '../shared/property.tsx'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import {
  scopedFrom,
  type NightAuditData,
  type NightAuditDay,
  type NightAuditPreview,
  type NightAuditRun,
  type NightAuditWorkbench,
} from './data.ts'
import { nightAuditView } from './page.tsx'

type Req = Parameters<Route>[1]

const RUNS_SHOWN = 30
/** The messages the page reads besides the shell's own. */
const WORDS = [
  'screen.nightAudit.',
  'nightAudit.',
  'auditWorkbench.',
  'feedback.',
  'form.discardDraft',
  'menu.properties',
  'col.',
].map((key) => `hospitality_core.${key}`)

/** Billing posts what the audit charges, so its command is the one to run where billing is installed. */
const requestAuditOf = (functions: Record<string, unknown>) =>
  functions['hospitality_billing.requestNightAudit']
    ? 'hospitality_billing.requestNightAudit'
    : 'hospitality_core.requestNightAudit'

/** What the reservation page asks of a reader before it opens its guarantee dialog. */
const GUARANTEE_REPAIR = [
  'hospitality_core.getReservationWorkspace',
  'hospitality_billing.getReservationGuaranteeContext',
  'hospitality_billing.setReservationGuarantee',
]

const heldChoice = (choice: string | null | undefined) =>
  choice === 'hold' || choice === 'no_show' ? choice : undefined

const runCommand = async (ctx: ServeContext, url: URL, req: Req) => {
  const form = await readForm(req)
  const page = { property: form.propertyId, auditDate: form.auditDate }
  if (form.operation === 'decide-arrival') {
    const { ok } = (await ctx.call(
      'hospitality_core.decideAuditArrival',
      {
        reservationId: form.reservationId,
        auditDate: form.auditDate,
        choice: form.choice,
        expectedVersion: Number(form.expectedVersion),
        requestKey: form.requestKey,
      },
      url,
      req,
    )) as { ok: boolean }
    return redirected(url, ok ? 'saved' : 'invalid', {
      ...page,
      arrival: ok ? undefined : form.reservationId,
      choice: ok ? undefined : heldChoice(form.choice),
    })
  }
  if (form.operation !== 'request-night-audit') return text('unknown action', { status: 400 })
  const { ok } = (await ctx.call(
    requestAuditOf((await ctx.live(req)).functions),
    {
      propertyId: form.propertyId ?? '',
      auditDate: form.auditDate ?? '',
      expectedVersion: form.expectedVersion ? Number(form.expectedVersion) : undefined,
      requestKey: form.requestKey,
    },
    url,
    req,
  )) as { ok?: boolean }
  return redirected(url, ok ? 'queued' : 'invalid', page)
}

const readDay = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  propertyId: string,
  auditDate: string,
  workbench: NightAuditWorkbench,
): Promise<NightAuditDay> => {
  const { functions } = await ctx.live(req)
  const allows = (fn: string) => ctx.allows(fn, url, req)
  const href = url.pathname + url.search
  const listOf = (path: string, state: string) =>
    scopedFrom(href, `${path}?property=${encodeURIComponent(propertyId)}&state=${state}`)
  const refused = url.searchParams.get('status') === 'invalid'
  const choice = heldChoice(url.searchParams.get('choice'))
  return {
    workbench,
    propertyId,
    auditDate,
    href,
    requestKey: randomUUID(),
    canDecide: await allows('hospitality_core.decideAuditArrival'),
    canClose: await allows(requestAuditOf(functions)),
    canRepairGuarantee: (await Promise.all(GUARANTEE_REPAIR.map(allows))).every(Boolean),
    noticeHref: (await allows('hospitality_core.searchStayNotices'))
      ? listOf('/admin/hospitality/stay-notices', 'attention')
      : undefined,
    stockHref:
      functions['fnb_hospitality.searchProductFulfillments'] &&
      (await allows('fnb_hospitality.searchProductFulfillments'))
        ? listOf('/admin/hospitality/product-fulfillments', 'uncertain')
        : undefined,
    draft: refused && choice ? { reservationId: url.searchParams.get('arrival') ?? '', choice } : undefined,
  }
}

const shownPreview = (preview: Partial<NightAuditPreview>): NightAuditPreview => ({
  inHouseCount: preview.inHouseCount ?? 0,
  roomNightCount: preview.roomNightCount ?? 0,
  heldCount: preview.heldCount ?? 0,
  serviceDue: preview.serviceDue ?? 0,
  rentDue: preview.rentDue ?? 0,
  estimatedAmount: preview.estimatedAmount ?? 0,
})

const shownRun = (run: NightAuditRun): NightAuditRun => ({
  id: run.id,
  auditDate: run.auditDate,
  state: run.state,
  heldCount: run.heldCount ?? 0,
  roomNightCount: run.roomNightCount ?? 0,
  inHouseCount: run.inHouseCount,
  servicePosted: run.servicePosted,
  rentPosted: run.rentPosted,
  totalAmount: run.totalAmount,
  attempt: run.attempt,
})

export const nightAuditRoute: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'POST') return runCommand(ctx, url, req)
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    const read = (fn: string, input: Record<string, unknown>) => ctx.call(fn, input, url, req)
    const properties = (await read('hospitality_core.listProperties', {})) as PropertyRow[]
    const requested = url.searchParams.get('property')?.trim()
    if (requested && !properties.some((row) => row.id === requested))
      return text('Not found', { status: 404 })
    const propertyId = requested || properties[0]?.id
    const today = dateKeyIn(new Date(), await propertyTimezone(ctx, propertyId, url, req))
    const asked = url.searchParams.get('auditDate')?.trim() ?? ''
    const auditDate = /^\d{4}-\d{2}-\d{2}$/u.test(asked) && asked <= today ? asked : today

    const readSelected = async (id: string): Promise<NightAuditData['selected']> => {
      const [preview, runs, workbench] = (await Promise.all([
        read('hospitality_core.previewNightAudit', { propertyId: id, auditDate }),
        read('hospitality_core.listNightAudits', { propertyId: id, limit: RUNS_SHOWN }),
        read('hospitality_core.getNightAuditWorkbench', { propertyId: id, auditDate }),
      ])) as [Partial<NightAuditPreview>, NightAuditRun[], NightAuditWorkbench]
      return {
        preview: shownPreview(preview),
        runs: runs.map(shownRun),
        day: await readDay(ctx, url, req, id, auditDate, workbench),
      }
    }
    // Read before the page is built, so a refused read answers with its own status.
    const selected = propertyId ? await readSelected(propertyId) : undefined

    return hospitalityClientPage(ctx, url, req, {
      title: 'hospitality_core.screen.nightAudit.title',
      words: WORDS,
      view: nightAuditView,
      prepare: (): NightAuditData => ({
        locale: ctx.localeOf(url, req),
        href: url.pathname + url.search,
        status: url.searchParams.get('status'),
        properties: properties.map(({ id, code, name }) => ({ id, code: code || undefined, name })),
        auditDate,
        today,
        selected,
      }),
    })
  }
