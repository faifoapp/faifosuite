import { text } from '@faifoapp/ketjs'
import type { RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { rowListBar, rowListTarget } from '../../../backend/row-list-read.ts'
import { rowListLabels, rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { inScope } from '../../../../ui/scope.ts'
import { initializeBooks, type Translator } from '../../route-kit.ts'
import { screenGuide } from '../guide.tsx'
import { documentBar, readDocuments } from './read.ts'
import { documentListView } from './shell.tsx'
import type { DocumentList, DocumentListData, Request } from './types.ts'

const listUrl = (list: DocumentList, url: URL): string => {
  const target = new URL(url)
  target.pathname = list.path
  for (const key of ['create', 'invalid', 'returnTo']) target.searchParams.delete(key)
  return `${target.pathname}${target.search}`
}

/** The list a form was opened from, when it is this list; the bare list otherwise. */
const safeReturnTo = (list: DocumentList, url: URL): string => {
  const fallback = inScope(url, list.path)
  const raw = url.searchParams.get('returnTo')
  if (!raw) return fallback
  const candidate = new URL(raw, 'http://ket.local')
  return candidate.origin === 'http://ket.local' && candidate.pathname === list.path
    ? `${candidate.pathname}${candidate.search}`
    : fallback
}

const formUrl = (list: DocumentList, url: URL, returnTo: string): string => {
  const target = new URL(inScope(url, `${list.path}/new`), url)
  target.searchParams.set('returnTo', returnTo)
  return `${target.pathname}${target.search}`
}

/** Where a row opens, in scope, with `{id}` left for the list to fill. */
const openPath = (url: URL, path: string): string => {
  const scope = new URL(inScope(url, '/'), url).search
  return `${path}${scope}`
}

/** The addresses a document list and its new form send each other to. */
export const documentPaths = (list: DocumentList) => ({
  list: (url: URL) => listUrl(list, url),
  returnTo: (url: URL) => safeReturnTo(list, url),
  form: (url: URL, returnTo: string) => formUrl(list, url, returnTo),
})

/** What the list needs before it can be drawn. */
const prepareDocuments = async (
  _: Translator,
  ctx: ServeContext,
  url: URL,
  req: Request,
  list: DocumentList,
  vendorBill = false,
): Promise<DocumentListData> => {
  await initializeBooks(ctx, url, req)
  const target = rowListTarget(url, listUrl(list, url), list.path)!
  const [mayCreate, columns, bar] = await Promise.all([
    ctx.allows(list.create, url, req),
    list.columns(_, ctx, url, req),
    documentBar(ctx, url, req, _, list).then((search) =>
      rowListBar(ctx, url, req, list.search, target, search),
    ),
  ])
  return {
    title: _(list.words.title),
    help: screenGuide(url, _.locale, vendorBill),
    list: {
      read: inScope(url, `${list.path}/read`),
      href: `${target.pathname}${target.search}`,
      marker: list.marker,
      lang: _.locale,
      columns,
      labels: rowListLabels(_, {
        empty: _(list.words.empty),
        emptyHint: _(list.words.emptyHint),
        announce: _('account_backend.documentList.announce'),
        announceNone: _('account_backend.documentList.announceNone'),
      }),
      controls: { kind: 'bar', config: bar },
      open: {
        kind: 'page',
        path: openPath(url, list.open.path),
        ...(list.open.idField ? { idField: list.open.idField } : {}),
        returnPath: list.path,
      },
      chooseColumns: true,
      ...(mayCreate
        ? {
            // The link follows the list, so leaving the form returns to the query on screen.
            headerLinks: [
              {
                label: _(list.words.create),
                variant: 'primary' as const,
                page: inScope(url, `${list.path}/new`),
              },
            ],
          }
        : {}),
    },
  }
}

/** The list page itself; the route decides what else its address answers. */
export const documentListPage = async (
  ctx: ServeContext,
  url: URL,
  req: Request,
  list: DocumentList,
  vendorBill = false,
) => {
  if (!(await ctx.allows(list.read, url, req))) return text('Forbidden', { status: 403 })
  return adminClientPage(ctx, url, req, {
    app: 'accounting',
    title: list.words.title,
    // The data carries its own words, so the client needs only the shell's.
    words: [],
    view: documentListView,
    prepare: (_) => prepareDocuments(_, ctx, url, req, list, vendorBill),
  })
}

/** The read behind the list's table and bar. */
export const documentReadRoutes = (list: DocumentList): Record<string, RouteEntry> => ({
  [`${list.path}/read`]: rowListReadRoute(readDocuments(list)),
})
