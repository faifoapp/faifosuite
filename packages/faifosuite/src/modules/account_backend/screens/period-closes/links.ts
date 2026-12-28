// Where each check of a close sends the accountant, and what the page asks other modules about.
import { encodeListState, parseListState, type ServeContext } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { viewerMenu } from '../../../backend/viewer-menu.ts'
import type { Req } from '../../page.ts'
import type { AnyRow } from '../../route-kit.ts'
import { customerInvoiceListSearch, journalEntryListSearch, vendorBillListSearch } from '../../search.ts'

/**
 * Ask every installed accounting standard to restate its close evidence for one period. A
 * standard offers it as `<module>.syncCloseEvidence({ closeId })`; one the reader may not run
 * is left as it stands, and the checklist then reports what is missing.
 */
export const syncLocalEvidence = async (ctx: ServeContext, closeId: string, url: URL, req: Req) => {
  for (const name of Object.keys(ctx.manifest.functions ?? {})
    .filter((fn) => fn.endsWith('.syncCloseEvidence'))
    .sort())
    if (await ctx.allows(name, url, req)) await ctx.call(name, { closeId }, url, req)
}

/** Of the given pages, those this viewer's menu holds, each kept in the request's scope. */
const composedPages = async <K extends string>(
  ctx: ServeContext,
  url: URL,
  req: Req,
  pages: Record<K, string>,
): Promise<Partial<Record<K, string>>> => {
  const held = new Set<string>()
  const walk = (nodes: Awaited<ReturnType<typeof viewerMenu>>): void => {
    for (const node of nodes) {
      if (node.path) held.add(node.path.split('?')[0]!)
      walk(node.children)
    }
  }
  walk(await viewerMenu(ctx, url, req))
  return Object.fromEntries(
    Object.entries<string>(pages)
      .filter(([, path]) => held.has(path))
      .map(([key, path]) => [key, inScope(url, path)]),
  ) as Partial<Record<K, string>>
}

/**
 * A document list opened on the drafts dated inside a period, for the close checklist to send the
 * accountant to. The empty query keeps a saved default search from replacing the filter on arrival.
 */
const draftsInPeriodHref = (
  spec: Parameters<typeof parseListState>[0],
  path: string,
  url: URL,
  from: string,
  to: string,
): string => {
  const base = new URL(inScope(url, path), url)
  const { state } = parseListState(spec, base)
  const href = new URL(
    encodeListState(
      {
        ...state,
        presets: ['draft'],
        filters: [{ kind: 'rule', field: 'accountingDate', operator: 'between', value: [from, to] }],
      },
      base,
    ),
    base,
  )
  href.searchParams.set('q', '')
  return `${href.pathname}${href.search}`
}

export const DRAFT_LISTS = ['customerInvoices', 'vendorBills', 'entries'] as const
export type CloseLinks = {
  drafts?: Record<(typeof DRAFT_LISTS)[number], string>
  trialBalance?: string
  /** The queue of bank lines still to match, when the deployment composes one. */
  bank?: string
  /** The cash counts, when the deployment composes them. */
  cash?: string
}

export const closeLinks = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  from: string,
  to: string,
): Promise<CloseLinks> => {
  const [listsMoves, readsTrialBalance, composed] = await Promise.all([
    ctx.allows('account.listMoves', url, req),
    ctx.allows('account.trialBalance', url, req),
    // The queue and the counts live in whichever module the deployment composes for them;
    // link only to a page this viewer's menu actually holds.
    composedPages(ctx, url, req, {
      bank: '/admin/accounting/bank-reconciliation',
      cash: '/admin/accounting/cash-counts',
    }),
  ])
  const base = '/admin/accounting'
  return {
    ...composed,
    ...(listsMoves
      ? {
          drafts: {
            customerInvoices: draftsInPeriodHref(
              customerInvoiceListSearch,
              `${base}/customer-invoices`,
              url,
              from,
              to,
            ),
            vendorBills: draftsInPeriodHref(vendorBillListSearch, `${base}/vendor-bills`, url, from, to),
            entries: draftsInPeriodHref(journalEntryListSearch, `${base}/entries`, url, from, to),
          },
        }
      : {}),
    ...(readsTrialBalance
      ? { trialBalance: inScope(url, `${base}/trial-balance?dateFrom=${from}&dateTo=${to}`) }
      : {}),
  }
}

/**
 * The documents behind each piece of evidence. Providers own their document routes; core only links
 * to same-origin pages whose named reader is installed and permitted for this viewer.
 */
export const evidenceDocuments = async (ctx: ServeContext, url: URL, req: Req, evidence: AnyRow[]) => {
  const documents: Record<string, Array<{ text: string; href: string }>> = {}
  for (const item of evidence) {
    const links = ((item.evidence ?? {}) as AnyRow).links
    for (const link of (Array.isArray(links) ? links : []) as AnyRow[]) {
      if (
        typeof link.href !== 'string' ||
        !link.href.startsWith('/admin/') ||
        typeof link.readFunction !== 'string' ||
        !ctx.manifest.functions[link.readFunction] ||
        !(await ctx.allows(link.readFunction, url, req))
      )
        continue
      if (new URL(link.href, url).origin !== url.origin) continue
      ;(documents[String(item.id)] ??= []).push({
        text: String(link.label ?? ''),
        href: inScope(url, link.href),
      })
    }
  }
  return documents
}
