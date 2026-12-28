// The controller every sales screen shares. A screen says what it draws; this follows its links in place,
// opens its dialogs, keeps its drafts and reads the page again after a write.
import { attachClientModalInteractions } from 'faifo-design'
import { effect } from '@faifoapp/ketjs-view'
import type { IslandController, JSXChild } from '@faifoapp/ketjs-view'
import { confirmNativeDraft } from '../../../../ui/client/native-draft-confirm.tsx'
import { softNavigate } from '../../../../ui/client/soft-navigate.ts'
import { sameScope } from '../../../../ui/scope.ts'
import { loadingState } from '../../../../ui/state.tsx'
import { adminSalesRoutes } from '../routes.mjs'
import type { CommandReply, FormSpec } from './command.ts'
import { createFormHost, type FormHost } from './form-host.ts'
import { createKit, type Kit } from './kit.tsx'
import { createScreenStore, type ScreenStore } from './screen-store.ts'
import type { SalesNotice, SalesPageProps } from './types.ts'

export type HistoryMode = 'push' | 'replace' | 'none'
export type ScreenApi = {
  props: SalesPageProps
  store: ScreenStore
  forms: FormHost
  t: (vi: string, en: string) => string
  /**
   * Shows another address of this screen in place, or leaves for another page. Answers whether that
   * added a history entry; the address already shown gets no second one.
   */
  go: (href: string, mode?: HistoryMode) => boolean
  /** Draws the page again from what it already holds. */
  kit: () => Kit
  /** Sends a command that has no form on screen. */
  run: (spec: FormSpec) => Promise<void>
}
export type Mounted = { root: HTMLElement; lifetime: AbortSignal }
export type ScreenDefinition = {
  page: (k: Kit) => JSXChild
  dialog?: (k: Kit) => JSXChild
  mount?: (mounted: Mounted) => void
  /** After each drawing of the page. */
  rendered?: (root: HTMLElement) => void
  dispose?: () => void
}

const copy = {
  leave: ['Bỏ thay đổi chưa lưu trước khi rời trang?', 'Discard changes before leaving?'],
  other: [
    'Bỏ thay đổi ở form khác trước khi thực hiện thao tác này?',
    'Discard the other unsaved form before this action?',
  ],
} as const
const dialogKeys = ['dialog', 'id', 'activity', 'quote', 'group', 'configId', 'memberId']

/** The notice of a write whose result is another page, until that page says it. */
let carried: SalesNotice | null = null

/** The browser's own list of entries, where it has one. */
const nativeHistory = () =>
  (window as { navigation?: EventTarget & { currentEntry: { index: number } | null } }).navigation
const samePage = (one: string, other: string) => one.split('#', 1)[0] === other.split('#', 1)[0]

const plainClick = (event: MouseEvent) =>
  !event.defaultPrevented &&
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey

export const salesIsland =
  (define: (api: ScreenApi) => ScreenDefinition) =>
  (props: SalesPageProps): IslandController => {
    const store = createScreenStore(props)
    const t = (vi: string, en: string) => (props.lang === 'en' ? en : vi)
    let mounted: Mounted | null = null
    let closing: Record<string, string> | null = null
    let releaseDialog: (() => void) | null = null
    let dialogExit = ''
    let pending = false

    /** The entry the page on screen belongs to, which a refused Back or Forward returns to. */
    let committed: { url: string; state: unknown; index: number | undefined }
    let traversal: { stage: 'returning' | 'asking' | 'approved'; delta: number } | null = null
    const remember = () => {
      committed = { url: location.href, state: history.state, index: nativeHistory()?.currentEntry?.index }
    }

    const own = (url: URL) =>
      url.origin === location.origin &&
      url.pathname === location.pathname &&
      sameScope(url, new URL(location.href)) &&
      adminSalesRoutes.parse(url)?.get('screen') === props.screen

    const go = (href: string, mode: HistoryMode = 'push') => {
      const url = new URL(href, location.href)
      if (!own(url)) {
        softNavigate(url)
        return false
      }
      const next = String(adminSalesRoutes.parse(url)),
        from = new URLSearchParams(store.address.peek())
      const added = mode === 'push' && url.href !== location.href
      if (added) history.pushState(history.state, '', url.href)
      else if (mode !== 'none') history.replaceState(history.state, '', url.href)
      if (mode !== 'none') remember()
      // A dialog that closes hands focus back to the link that opened it.
      if (from.get('dialog') && !new URLSearchParams(next).get('dialog'))
        closing = Object.fromEntries(
          dialogKeys.filter((key) => from.has(key)).map((key) => [key, from.get(key)!]),
        )
      if (mode !== 'none') store.say(null)
      store.show(next)
      return added
    }

    const landed = (reply: CommandReply) => {
      const url = new URL(reply.location, location.href)
      url.searchParams.delete('notice')
      const notice = reply.notice ?? null
      if (own(url)) {
        go(url.href, 'replace')
        store.say(notice)
        void store.refresh()
        return
      }
      carried = notice
      forms.discard()
      softNavigate(url)
    }
    const forms = createFormHost({
      action: adminSalesRoutes.command,
      lang: props.lang,
      landed,
      refresh: () => store.refresh(),
    })

    const kit = () => {
      const failure = store.failure()
      return createKit(store.model(), {
        screen: props.screen,
        query: store.shown(),
        lang: props.lang,
        forms,
        notice: store.said(),
        refusal: store.refusal(),
        requestId: props.key,
        failure: failure === null ? null : failure === 0 ? 'offline' : 'error',
        closesTo: (href) => {
          dialogExit = href
        },
      })
    }
    const screen = define({
      props,
      store,
      forms,
      t,
      go,
      kit,
      run: async (spec) => {
        store.say(null)
        const refused = await forms.run(spec)
        if (refused) store.refuse(refused)
      },
    })

    const focusAfterDialog = (root: HTMLElement, from: Record<string, string>) => {
      const wanted = Object.entries(from)
      const trigger = [...root.querySelectorAll<HTMLAnchorElement>('a[href]')].find((link) => {
        const params = adminSalesRoutes.parse(new URL(link.href, location.href))
        return !!params && wanted.every(([key, value]) => params.get(key) === value)
      })
      // The row that opened it may be gone (the activity is done): the page heading takes focus instead.
      const heading = trigger ? null : root.querySelector<HTMLElement>('h1')
      if (heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1')
      ;(trigger ?? heading)?.focus()
    }

    const rendered = () => {
      if (!mounted || mounted.lifetime.aborted) return
      const { root, lifetime } = mounted
      forms.sync(root, lifetime, store.readAt.peek())
      const open = root.querySelector('[data-ui="modal-layer"][data-client-modal="true"]')
      if (open && !releaseDialog) releaseDialog = attachClientModalInteractions(root)
      else if (!open && releaseDialog) {
        releaseDialog()
        releaseDialog = null
      }
      if (closing && !open) {
        const from = closing
        closing = null
        focusAfterDialog(root, from)
      }
      if (!store.vacant.peek()) screen.rendered?.(root)
    }
    const settle = () => {
      if (!mounted || pending) return
      pending = true
      queueMicrotask(() => {
        pending = false
        rendered()
      })
    }

    const ask = (words: readonly [string, string], signal: AbortSignal) =>
      confirmNativeDraft(document, t(...words), signal)

    return {
      view: () => {
        // A reading that lands unchanged still settles the forms that waited for it.
        store.readAt()
        const k = kit()
        // Another tab changed the company: its records are read before anything of this page is drawn.
        if (store.vacant()) {
          settle()
          return (
            <>
              {k.notices()}
              {k.env.failure ? null : loadingState(t('Đang tải…', 'Loading…'))}
            </>
          )
        }
        forms.begin()
        const page = screen.page(k)
        const dialog = screen.dialog?.(k) ?? null
        settle()
        return (
          <>
            {page}
            {dialog}
            {k.actionForms()}
          </>
        )
      },
      mount: (context) => {
        const root = context.root as unknown as HTMLElement
        const { lifetime } = context
        mounted = { root, lifetime }
        store.attach(lifetime)
        if (carried) {
          store.say(carried)
          carried = null
        }
        const here = new URL(location.href)
        if (['notice', 'error', 'resolve'].some((key) => here.searchParams.has(key))) {
          for (const key of ['notice', 'error', 'resolve']) here.searchParams.delete(key)
          history.replaceState(history.state, '', here.href)
        }

        // A draft is asked about before anything leaves it: a link here, or one in the shell.
        document.addEventListener(
          'click',
          (event) => {
            const link = event.target instanceof Element ? event.target.closest('a[href]') : null
            if (
              !(link instanceof HTMLAnchorElement) ||
              !plainClick(event) ||
              link.target ||
              link.hasAttribute('download') ||
              link.getAttribute('href')!.startsWith('#') ||
              link.closest('[data-ui="help-drawer"], #native-draft-confirm') ||
              /^(tel|mailto):/.test(link.protocol) ||
              !forms.dirty()
            )
              return
            event.preventDefault()
            event.stopImmediatePropagation()
            void ask(copy.leave, lifetime).then((leave) => {
              if (!leave) return
              forms.discard()
              if (link.closest('[data-ket-reload]')) location.assign(link.href)
              else go(link.href)
            })
          },
          { capture: true, signal: lifetime },
        )
        document.addEventListener(
          'submit',
          (event) => {
            const form = event.target
            if (!(form instanceof HTMLFormElement) || !root.contains(form)) return
            const key = forms.keyOf(form)
            if (!key || !forms.dirty(key)) return
            event.preventDefault()
            event.stopImmediatePropagation()
            const submitter = event.submitter
            void ask(copy.other, lifetime).then((discard) => {
              if (!discard) return
              forms.discard(key)
              form.requestSubmit(submitter)
            })
          },
          { capture: true, signal: lifetime },
        )
        window.addEventListener(
          'beforeunload',
          (event) => {
            if (forms.dirty()) event.preventDefault()
          },
          { signal: lifetime },
        )

        root.addEventListener(
          'click',
          (event) => {
            const target = event.target instanceof Element ? event.target : null
            if (!target || !plainClick(event)) return
            if (target.closest('#crm-sales-retry')) {
              void store.refresh()
              return
            }
            const adopt = target.closest<HTMLElement>('[data-crm-adopt]')
            if (adopt && target.closest('button')) {
              void forms.adopt(adopt.dataset.crmAdopt!)
              return
            }
            // The close button, the backdrop, and Escape, which presses the button.
            if (
              target.closest(
                '[data-client-modal="true"] :is(button[data-ui="modal-close"], button[data-ui="modal-backdrop"])',
              )
            ) {
              const exit = dialogExit
              if (!forms.dirty()) go(exit)
              else
                void ask(copy.leave, lifetime).then((leave) => {
                  if (!leave) return
                  forms.discard()
                  go(exit)
                })
              return
            }
            const link = target.closest<HTMLAnchorElement>('a[href]')
            if (!link || link.target || link.hasAttribute('download') || link.closest('[data-ket-reload]'))
              return
            if (link.getAttribute('href')!.startsWith('#') || !own(new URL(link.href))) return
            event.preventDefault()
            for (
              let menu = link.closest('details[open]');
              menu;
              menu = menu.parentElement?.closest('details[open]') ?? null
            )
              if (menu.querySelector('[data-ui="menu"], [data-ui="menu-item"]')) menu.removeAttribute('open')
            go(link.href)
          },
          { signal: lifetime },
        )
        // Back and Forward leave a draft too: the reader is put back on its entry and asked, and the same
        // step is taken again once they agree.
        remember()
        nativeHistory()?.addEventListener(
          'currententrychange',
          (event) => {
            const how = (event as Event & { navigationType?: string | null }).navigationType
            if (how === 'push' || how === 'replace') remember()
          },
          { signal: lifetime },
        )
        const askLeave = (leave: () => void) =>
          void ask(copy.leave, lifetime).then((agreed) => {
            traversal = null
            if (!agreed) return
            forms.discard()
            leave()
          })
        const holdsTraversal = (): boolean => {
          if (traversal?.stage === 'returning') {
            traversal.stage = 'asking'
            const { delta } = traversal
            askLeave(() => {
              traversal = { stage: 'approved', delta }
              history.go(delta)
            })
            return true
          }
          if (traversal?.stage === 'approved') {
            traversal = null
            return false
          }
          const target = location.href
          const asking = traversal?.stage === 'asking'
          if (!asking && (!forms.dirty() || samePage(target, committed.url))) return false
          const index = nativeHistory()?.currentEntry?.index
          const delta = index === undefined || committed.index === undefined ? 0 : index - committed.index
          if (delta) {
            // Stepping again while the question is open only undoes that step.
            if (asking && samePage(target, committed.url)) return true
            if (!asking) traversal = { stage: 'returning', delta }
            history.go(-delta)
            return true
          }
          if (asking) return true
          // Without a known distance the draft's entry is written again after the one that was reached.
          history.pushState(committed.state, '', committed.url)
          remember()
          traversal = { stage: 'asking', delta: 0 }
          askLeave(() => go(target, 'replace'))
          return true
        }
        // Back and Forward inside this screen are drawn here; another page is the shell's to open.
        document.addEventListener(
          'ket:popstate',
          (event) => {
            if (holdsTraversal()) {
              event.preventDefault()
              return
            }
            remember()
            const url = new URL(location.href)
            const parsed = adminSalesRoutes.parse(url)
            if (url.pathname !== path || !sameScope(url, scope) || parsed?.get('screen') !== props.screen)
              return
            event.preventDefault()
            go(url.href, 'none')
          },
          { signal: lifetime },
        )
        const path = location.pathname,
          scope = new URL(location.href)
        // The reader lost access, or the record is gone: the server says so on a page of its own.
        const stop = effect(() => {
          if ([401, 403, 404].includes(store.failure() ?? 0)) location.reload()
        })
        lifetime.addEventListener(
          'abort',
          () => {
            stop()
            releaseDialog?.()
            releaseDialog = null
            mounted = null
          },
          { once: true },
        )
        screen.mount?.(mounted)
        settle()
      },
      dispose: () => {
        screen.dispose?.()
        forms.dispose()
        store.dispose()
      },
    }
  }
