// The browser half of the trial: a frame, a list and a record drawn here, standing only on the public
// entries of FaifoSuite. No component and no stylesheet of Faifo Design.
import type { BrowserBehavior } from '@faifoapp/ketjs'
import { defineFormContract, defineFormSchema, signal } from '@faifoapp/ketjs-view'
import type { FormSubmission, IslandController, IslandProps } from '@faifoapp/ketjs-view'
import { BLOCK_TYPES } from 'faifosuite/livedoc/blocks'
import { createPagedCollectionStore } from 'faifosuite/list-client'
import {
  announceContextChange,
  createScreenRead,
  guardLeaving,
  softNavigate,
  NAVIGATE_EVENT,
  onContextChange,
  type NavigateDetail,
  whileDraftHeld,
  windowBrowser,
} from 'faifosuite/page-client'
import { screenIsland, type ScreenValue } from 'faifosuite/screen-island'
import { attachHelpDrawers } from 'faifo-design/help/runtime'
import { createWriteForm, writeTransport } from 'faifosuite/write-form'
import { listHref, queryOf, type TrialItem, type TrialPage, type TrialQuery } from './shared.tsx'

/** The frame has no shell of FaifoSuite, so it answers for the navigation and the leave question itself. */
export const trialShell: BrowserBehavior = ({ document, navigation, lifetime }) => {
  // A behaviour runs on every page of the deployment, the sign-in page included: this one is the frame's.
  if (!document.querySelector('[data-trial-frame]')) return
  const unregister = navigation.registerRouter!(whileDraftHeld(document, { resolve: () => undefined }))
  document.addEventListener(
    NAVIGATE_EVENT,
    (event) => {
      event.preventDefault()
      void navigation.navigate((event as CustomEvent<NavigateDetail>).detail.href)
    },
    { signal: lifetime },
  )
  // Help is the design system's behaviour over this frame's own button and dialog.
  const help = attachHelpDrawers(document)
  // Another tab may change the company: the cookie the server sent names the change, and the screens read
  // again as they do for a changed record.
  onContextChange(
    () => document.dispatchEvent(new CustomEvent('faifo:records-changed', { cancelable: true })),
    lifetime,
  )
  document.addEventListener(
    'click',
    async (event) => {
      if (!(event.target as Element).closest('[data-trial-switch]')) return
      await fetch('/trial/switch', { method: 'POST', credentials: 'same-origin' })
      announceContextChange()
    },
    { signal: lifetime },
  )
  return () => {
    help()
    unregister()
  }
}

export function listIsland(props: IslandProps & { href: string }): IslandController {
  const served = new URL(String(props.href), 'http://trial.test')
  const store = createPagedCollectionStore<TrialQuery, TrialPage>({
    source: '/trial/read',
    query: queryOf(served),
    href: (query) => listHref(query, served),
    announce: (page) => `${page.total} mục`,
    rows: '[data-trial-rows]',
    row: '[data-trial-row]',
    browser:
      typeof window === 'undefined'
        ? undefined
        : {
            href: () => location.href,
            online: () => navigator.onLine,
            fetch: window.fetch.bind(window),
            push: (href) => history.pushState(history.state, '', href),
            replace: (href) => history.replaceState(history.state, '', href),
          },
  })
  return {
    view: () => {
      const answer = store.value()
      return (
        <section data-trial-list data-phase={store.phase()} data-dimmed={String(store.dimmed())}>
          <input data-trial-search value={store.query().q} aria-label="Tìm" />
          <p data-trial-status role="status">
            {store.announcement()}
          </p>
          <ul data-trial-rows>
            {(answer?.rows ?? []).map((row) => (
              <li data-trial-row key={row.id}>
                <a href={`/trial/record?id=${row.id}`}>{row.title}</a>
              </li>
            ))}
          </ul>
          <button type="button" data-trial-previous disabled={(answer?.page ?? 1) <= 1}>
            Trước
          </button>
          <span data-trial-page>{answer ? `${answer.page}/${answer.pages}` : ''}</span>
          <button type="button" data-trial-next disabled={!answer || answer.page >= answer.pages}>
            Sau
          </button>
        </section>
      )
    },
    mount: (ctx) => {
      const root = ctx.root as unknown as HTMLElement
      store.followHistory(ctx.lifetime, queryOf)
      root.addEventListener(
        'input',
        (event) => {
          if (event.target instanceof HTMLInputElement) store.search(event.target.value)
        },
        { signal: ctx.lifetime },
      )
      root.addEventListener(
        'click',
        (event) => {
          const target = event.target as Element
          const step = target.closest('[data-trial-next]')
            ? 1
            : target.closest('[data-trial-previous]')
              ? -1
              : 0
          if (step) store.navigate({ ...store.query(), page: store.query().page + step })
        },
        { signal: ctx.lifetime },
      )
      ctx.lifetime.addEventListener('abort', () => store.dispose(), { once: true })
      void store.load()
    },
  }
}

type RecordAnswer = { item: TrialItem; blocks: number }
const contract = defineFormContract<{ title: string }>(
  'trial.item',
  defineFormSchema<{ title: string }>({ fields: { title: { type: 'text', required: true } } }),
)

export function recordIsland(props: IslandProps & { href: string }): IslandController {
  const read = createScreenRead<RecordAnswer>({
    source: '/trial/record-read',
    href: String(props.href),
    browser: windowBrowser(),
  })
  const dirty = signal(false)
  const refused = signal('')
  // What the form holds and what was last saved; both unset until the reader types or saves.
  let typed: string | undefined
  let saved: string | undefined
  const baseline = () => saved ?? read.value()?.item.title
  let form: ReturnType<typeof createWriteForm<{ title: string }, unknown>> | undefined
  return {
    view: () => {
      const answer = read.value()
      return (
        <section data-trial-record data-phase={read.phase()}>
          {answer ? (
            <form data-trial-form>
              <label>
                Tên <input name="title" value={answer.item.title} />
              </label>
              <button type="submit">Lưu</button>
              <p role="status" data-trial-saved>
                {dirty() ? 'Chưa lưu' : 'Đã lưu'}
              </p>
              <p role="alert">{refused()}</p>
              <p data-trial-blocks>{answer.blocks} loại khối</p>
            </form>
          ) : (
            <p role="status">Đang tải…</p>
          )}
          <button type="button" data-trial-back>
            Về danh sách
          </button>
        </section>
      )
    },
    mount: (ctx) => {
      const root = ctx.root as unknown as HTMLElement
      guardLeaving(
        document,
        {
          dirty: () => dirty.peek(),
          loses: () => true,
          ask: async () => window.confirm('Bỏ thay đổi chưa lưu?'),
          release: () => dirty.set(false),
        },
        ctx.lifetime,
      )
      root.addEventListener(
        'input',
        (event) => {
          typed = (event.target as HTMLInputElement).value
          dirty.set(typed !== baseline())
        },
        { signal: ctx.lifetime },
      )
      root.addEventListener(
        'click',
        (event) => {
          if ((event.target as Element).closest('[data-trial-back]')) softNavigate('/trial')
        },
        { signal: ctx.lifetime },
      )
      root.addEventListener(
        'submit',
        async (event) => {
          event.preventDefault()
          const item = read.value()!.item
          form ??= createWriteForm(contract, {
            lang: 'vi',
            recordId: item.id,
            revision: String(item.revision),
            initial: { title: item.title },
            say: () => 'Cần nhập tên.',
            transport: writeTransport<{ title: string }, unknown>(
              (submission: Readonly<FormSubmission<{ title: string }>>, gone) =>
                fetch('/trial/save', {
                  method: 'POST',
                  credentials: 'same-origin',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify(submission),
                  signal: gone,
                }),
              (body) => body.outcome as never,
            ),
          })
          const sent = typed ?? baseline()!
          form.session.set('title', sent)
          await form.session.submit()
          refused.set(form.state().messages.join(' '))
          if (form.session.status() !== 'committed') return
          saved = sent
          dirty.set(typed !== undefined && typed !== saved)
        },
        { signal: ctx.lifetime },
      )
      ctx.lifetime.addEventListener(
        'abort',
        () => {
          read.dispose()
          form?.dispose()
        },
        { once: true },
      )
      void read.load()
    },
  }
}

/** A screen that only reads: the wait and the failure are its own. */
export function overviewIsland(props: IslandProps & { href: string }): IslandController {
  return screenIsland<ScreenValue & { total: number; company: string }>(
    {
      key: 'overview',
      lang: 'vi',
      source: '/trial/overview-read',
      href: String(props.href),
      labels: {
        loading: 'Đang tải…',
        loadError: 'Không đọc được.',
        offline: 'Mất mạng.',
        denied: 'Không có quyền.',
        retry: 'Thử lại',
      },
    },
    {
      marker: 'trial-overview',
      kinds: ['trial.'],
      body: (_, answer) => (
        <>
          <p data-trial-total>{answer.total} dòng</p>
          <p data-trial-company>{answer.company}</p>
        </>
      ),
      loading: () => <p role="status">Đang tải…</p>,
      failure: (phase, labels) => (
        <div role="alert">
          {labels[phase === 'denied' ? 'denied' : phase === 'offline' ? 'offline' : 'loadError']}
          {phase === 'denied' ? null : (
            <button type="button" id="trial-overview-retry">
              {labels.retry}
            </button>
          )}
        </div>
      ),
    },
  )
}

export const trialBlocks = BLOCK_TYPES.length
