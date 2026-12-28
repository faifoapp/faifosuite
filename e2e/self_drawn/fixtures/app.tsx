// The server half of the trial: a module with its own document and frame, its pages, their reads and
// writes, over sample data held in memory, beside the public modules a person signs in with. Nothing here
// is real data.
import {
  composeWorkspace,
  defineDeployment,
  defineModule,
  fragment,
  isNavigationRequest,
  json,
  NAVIGATION_HEADER,
  NAVIGATION_TYPE,
  NAVIGATION_VERSION,
  page,
  text,
  withHeaders,
} from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { defineIsland, html, renderIsland, trustedMarkup, type TemplateResult } from '@faifoapp/ketjs-view'
import {
  address,
  backendSecurityHeaders,
  BLOCK_TYPES,
  company,
  partner,
  resolveUserSession,
  user,
  workingContextCookie,
} from 'faifosuite'
import { viewerOf } from 'faifosuite/backend'
import { listIsland, overviewIsland, recordIsland } from './client.tsx'
import { queryOf, type TrialItem, type TrialQuery } from './shared.tsx'

type Req = Parameters<Route>[1]

const items: TrialItem[] = Array.from({ length: 45 }, (_, index) => ({
  id: `item-${index + 1}`,
  title: `${index % 2 ? 'Việc lẻ' : 'Việc chẵn'} ${String(index + 1).padStart(2, '0')}`,
  revision: 1,
}))

// The company every page works in, until the switch below.
let workingCompany = 'Công ty A'

const bodyOf = async (req: Req) => {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(Buffer.from(chunk as Buffer))
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

const islands = {
  'trial.list': defineIsland<{ href: string }>()({
    view: listIsland,
    props: { href: 'text' },
    key: ['href'],
    client: 'client.mjs',
    export: 'listIsland',
  }),
  'trial.record': defineIsland<{ href: string }>()({
    view: recordIsland,
    props: { href: 'text' },
    key: ['href'],
    client: 'client.mjs',
    export: 'recordIsland',
  }),
  'trial.overview': defineIsland<{ href: string }>()({
    view: overviewIsland,
    props: { href: 'text' },
    key: ['href'],
    client: 'client.mjs',
    export: 'overviewIsland',
  }),
}

/** A screen's guide, drawn here with the hooks the Help runtime looks for. */
const guide = (title: string) => (
  <dialog data-ui="help-drawer" class="fd-help-drawer" id={`help-${title.length}`} aria-label="Trợ giúp">
    <h2 data-trial-guide>Hướng dẫn: {title}</h2>
    <button type="button" data-ui="help-close" class="fd-help-close">
      Đóng
    </button>
  </dialog>
)

/** The account box: the data and the addresses are FaifoSuite's, the drawing is this module's. */
const account = async (ctx: ServeContext, url: URL, req: Req) => {
  const viewer = await viewerOf(ctx, url, req)
  if (!viewer) return ''
  return (
    <details data-trial-account>
      <summary>{viewer.name}</summary>
      <p data-trial-account-company>{viewer.companyName ?? viewer.company}</p>
      {viewer.signOut === null ? null : (
        <form method="post" action={viewer.signOut?.action ?? '/logout'}>
          <button type="submit">Đăng xuất</button>
        </form>
      )}
    </details>
  )
}

/** The whole frame is this module's own; only its content slot changes between pages. */
const framed = async (ctx: ServeContext, url: URL, req: Req, title: string, content: TemplateResult) => {
  const vary = { vary: 'X-Ket-Navigation' }
  if (isNavigationRequest(req))
    return withHeaders(
      fragment(
        <ket-fragments data-title={title}>
          <template data-ket-slot="trial.content">
            {content}
            {guide(title)}
          </template>
        </ket-fragments>,
        { type: NAVIGATION_TYPE },
      ),
      vary,
    )
  return withHeaders(
    page({
      body: ctx.document({
        lang: 'vi',
        title,
        body: (
          <div
            data-trial-frame
            data-ket-navigation-header={NAVIGATION_HEADER}
            data-ket-navigation-version={NAVIGATION_VERSION}
          >
            <nav>
              <a href="/trial">Danh sách</a> <a href="/trial/about">Giới thiệu</a>
              <button type="button" name="screen-help">
                Trợ giúp
              </button>
              <button type="button" data-trial-switch>
                Đổi công ty
              </button>
              {await account(ctx, url, req)}
            </nav>
            <main data-ket-slot="trial.content">
              {content}
              {guide(title)}
            </main>
          </div>
        ),
      }),
    }),
    vary,
  )
}

const islandMarkup = (name: keyof typeof islands, href: string) =>
  html`${trustedMarkup(renderIsland(name, islands[name].view, { href }, { tag: 'div', key: ['href'] }))}`

const screen =
  (title: string, content: (href: string) => TemplateResult) =>
  (ctx: ServeContext): Route =>
  async (url, req) =>
    framed(ctx, url, req, title, content(url.pathname + url.search))

const answered = (value: unknown) => withHeaders(json(value), { 'cache-control': 'no-store' })

const open = <T,>(routes: Record<string, T>) =>
  Object.fromEntries(Object.entries(routes).map(([path, handler]) => [path, { anonymous: true, handler }]))

export const trial = defineModule({
  name: 'trial',
  version: '0.0.1',
  assets: new URL('./client/', import.meta.url),
  islands,
  behaviors: { 'trial.shell': { client: 'client.mjs', export: 'trialShell' } },
  // Nobody signs in to a trial on sample data.
  routes: open({
    '/trial': screen('Danh sách', (href) => islandMarkup('trial.list', href)),
    '/trial/record': screen('Bản ghi', (href) => islandMarkup('trial.record', href)),
    '/trial/overview': screen('Tổng quan', (href) => islandMarkup('trial.overview', href)),
    '/trial/overview-read': () => async () =>
      answered({
        ok: true,
        value: { lang: 'vi', messages: {}, total: items.length, company: workingCompany },
      }),
    '/trial/switch': () => async (_url, req) => {
      if (req.method !== 'POST') return text('POST', { status: 405 })
      workingCompany = 'Công ty B'
      return withHeaders(json({ ok: true }), { 'set-cookie': workingContextCookie() })
    },
    '/trial/about': screen('Giới thiệu', () => <p data-trial-about>Trang thử tự vẽ.</p>),
    '/trial/read': () => async (_url, req) => {
      if (req.method !== 'POST') return text('POST', { status: 405 })
      const query = (await bodyOf(req)) as TrialQuery
      // One word answers late, so a test can look at the rows while they are the old ones.
      if (query.q === 'chẵn') await new Promise((resolve) => setTimeout(resolve, 1500))
      const found = items.filter((item) => item.title.toLowerCase().includes(query.q.trim().toLowerCase()))
      const pages = Math.max(1, Math.ceil(found.length / query.pageSize))
      const at = Math.min(query.page, pages)
      return answered({
        ok: true,
        value: {
          query: { ...query, page: at },
          rows: found.slice((at - 1) * query.pageSize, at * query.pageSize),
          total: found.length,
          page: at,
          pages,
          counts: {},
        },
      })
    },
    '/trial/record-read': () => async (_url, req) => {
      const { href } = await bodyOf(req)
      const id = new URL(href, 'http://trial.test').searchParams.get('id')
      const item = items.find((one) => one.id === id)
      if (!item) return withHeaders(json({ ok: false }, { status: 404 }), {})
      return answered({ ok: true, value: { lang: 'vi', messages: {}, item, blocks: BLOCK_TYPES.length } })
    },
    '/trial/save': () => async (_url, req) => {
      const { recordId, values } = await bodyOf(req)
      const item = items.find((one) => one.id === recordId)!
      item.title = values.title
      item.revision += 1
      return answered({
        outcome: {
          status: 'committed',
          accepted: values,
          revision: String(item.revision),
          value: queryOf(new URL('http://trial.test')),
        },
      })
    },
  }),
})

export const trialDeployment = defineDeployment({
  name: 'trial',
  modules: [address, partner, company, user, trial],
  datastore: 'main',
  headless: true,
  companies: true,
  serve: {
    sessions: { anonymous: { company: 'default' } },
    resolveSession: resolveUserSession,
    // One trial person, who may call what a signed-in person calls.
    permissions: async () => null,
    securityHeaders: backendSecurityHeaders,
  },
})
export const workspace = () => composeWorkspace([trialDeployment])
