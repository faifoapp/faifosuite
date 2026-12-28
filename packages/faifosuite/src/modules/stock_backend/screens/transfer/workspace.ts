import { domHost, mount, type HostNode, type IslandController } from '@faifoapp/ketjs-view'
import { readRowAnchor, rememberRowAnchor, restoreRowAnchor } from 'faifo-design'
import { NAVIGATE_EVENT, type NavigateDetail } from '../../../../ui/client/soft-navigate.ts'
import type { RecordPageOptions } from '../../../../ui/client/record-runtime.tsx'
import type { TransferPageProps } from './record.tsx'
import { sameScope } from '../../../../ui/scope.ts'

const collection = '/admin/stock/transfers'
const historyKey = 'stockTransferWorkspace'
const relative = (url: URL) => url.pathname + url.search + url.hash
const sameWorkspace = (left: URL, right: URL) => left.origin === right.origin && sameScope(left, right)

const transferId = (url: URL) => {
  const match = /^\/admin\/stock\/transfers\/([^/]+)$/u.exec(url.pathname)
  if (!match) return null
  try {
    return decodeURIComponent(match[1]!)
  } catch {
    return null
  }
}

/** The row that opened a record is hidden with its list, so the record's slot takes the focus, as on any page. */
const focusRecord = (slot: Element, root: Element) => {
  if (!(slot instanceof HTMLElement) || root.contains(document.activeElement)) return
  if (!slot.hasAttribute('tabindex')) {
    slot.setAttribute('tabindex', '-1')
    slot.addEventListener('blur', () => slot.removeAttribute('tabindex'), { once: true })
  }
  slot.focus({ preventScroll: true })
}

type PageFactory = (
  props: TransferPageProps,
  pushHistory: RecordPageOptions['pushHistory'],
) => IslandController

export function attachTransferWorkspace(lifetime: AbortSignal, page: PageFactory) {
  let held:
    | {
        slot: Element
        origin: URL
        collectionTitle: string
        key: string
        index: number
        scroll: [number, number]
        focus?: HTMLElement
        hidden: HTMLElement[]
        root?: HTMLElement
        unmount?: () => void
      }
    | undefined

  function showCollection() {
    if (!held) return
    held.unmount?.()
    held.unmount = undefined
    held.root = undefined
    document.title = held.collectionTitle
    for (const child of held.hidden) child.hidden = false
    held.hidden = []
    const anchor = readRowAnchor(held.origin, history.state)
    window.scrollTo(...held.scroll)
    if (anchor) restoreRowAnchor(held.slot, anchor)
    else held.focus?.focus({ preventScroll: true })
  }

  function dispose() {
    if (!held) return
    held.unmount?.()
    for (const child of held.hidden) child.hidden = false
    held = undefined
  }

  function render(url: URL, id: string, opening?: HTMLElement) {
    if (!held) return
    const workspace = held
    workspace.unmount?.()
    if (!workspace.hidden.length) {
      workspace.hidden = [...workspace.slot.children].filter(
        (child): child is HTMLElement => child instanceof HTMLElement && !child.hidden,
      )
      workspace.hidden.forEach((child) => {
        child.hidden = true
      })
    }
    const root = document.createElement('div')
    root.dataset.ketIsland = 'stock.transfer-page'
    root.dataset.transferId = id
    workspace.slot.append(root)
    workspace.root = root
    const english = (url.searchParams.get('lang') ?? document.documentElement.lang) === 'en'
    const controller = page(
      {
        id,
        href: relative(url),
        back: relative(workspace.origin),
        title: opening?.textContent?.trim() || (english ? 'Transfer' : 'Phiếu kho'),
        loading: english ? 'Loading…' : 'Đang tải…',
        width: id === 'new' ? 'default' : 'wide',
      },
      (state, href) => {
        history.pushState({ ...state, [historyKey]: [workspace.key, ++workspace.index] }, '', href)
      },
    )
    const view = mount(domHost(document), root as unknown as HostNode, controller.view)
    const active = new AbortController()
    controller.mount?.({
      root: root as unknown as Parameters<NonNullable<IslandController['mount']>>[0]['root'],
      lifetime: active.signal,
    })
    workspace.unmount = () => {
      active.abort()
      view.dispose()
      controller.dispose?.()
      root.remove()
    }
    window.scrollTo(0, 0)
    focusRecord(workspace.slot, root)
  }

  function navigate(url: URL, opening?: HTMLElement) {
    let current = new URL(location.href)
    if (!sameWorkspace(current, url)) return false
    const id = transferId(url)
    if (current.pathname === collection && id) {
      const slot = document.querySelector('[data-ket-slot="backend.content"]')
      if (!slot) return false
      if (opening?.closest('[data-ui="ft-row"]')) {
        rememberRowAnchor(opening)
        current = new URL(location.href)
      }
      dispose()
      held = {
        slot,
        origin: current,
        collectionTitle: document.title,
        key: crypto.randomUUID(),
        index: 0,
        scroll: [window.scrollX, window.scrollY],
        focus: opening,
        hidden: [],
      }
      history.replaceState({ ...history.state, [historyKey]: [held.key, 0] }, '', current)
    }
    if (!held) return false
    if (relative(url) === relative(held.origin) && held.root) {
      history.go(-held.index)
      return true
    }
    if (!id || (!held.root && relative(current) !== relative(held.origin))) return false
    url.searchParams.set('returnTo', relative(held.origin))
    history.pushState({ ...history.state, [historyKey]: [held.key, ++held.index] }, '', url)
    render(url, id, opening)
    return true
  }

  function guard(root: HTMLElement, respond: (allowed: boolean) => void) {
    root.dispatchEvent(new CustomEvent('faifo:record-prepare-departure', { detail: { respond } }))
  }

  document.addEventListener(
    'click',
    (event) => {
      if (
        event.defaultPrevented ||
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      const target = event.target instanceof Element ? event.target : null
      const interactive = target?.closest('a, button, input, select, textarea, label, summary, details')
      const anchor =
        target?.closest<HTMLAnchorElement>('a[href]') ??
        (!interactive
          ? target?.closest('[data-row-href]')?.querySelector<HTMLAnchorElement>('a[href]')
          : null)
      if (!anchor || anchor.target || anchor.hasAttribute('download')) return
      const url = new URL(anchor.href)
      const current = new URL(location.href)
      if (held?.root?.contains(anchor)) {
        if (
          !sameWorkspace(current, url) ||
          url.pathname === current.pathname ||
          (!transferId(url) && relative(url) !== relative(held.origin))
        )
          return
        event.preventDefault()
        guard(held.root, (allowed) => {
          if (allowed && current.href === location.href) navigate(url, anchor)
        })
      } else if (navigate(url, anchor)) event.preventDefault()
    },
    { signal: lifetime, capture: true },
  )

  document.addEventListener(
    NAVIGATE_EVENT,
    (event) => {
      if (!event.defaultPrevented && navigate(new URL((event as CustomEvent<NavigateDetail>).detail.href)))
        event.preventDefault()
    },
    { signal: lifetime, capture: true },
  )

  document.addEventListener(
    'ket:popstate',
    (event) => {
      const workspace = held
      const entry = history.state?.[historyKey]
      if (!workspace || entry?.[0] !== workspace.key || !workspace.slot.isConnected) return
      const url = new URL(location.href)
      const id = transferId(url)
      const index = Number(entry[1])
      if (!sameWorkspace(workspace.origin, url) || (!id && index !== 0)) return
      event.preventDefault()
      if (id && workspace.root?.dataset.transferId === id) {
        workspace.index = index
        return
      }
      const apply = (allowed: boolean) => {
        if (held !== workspace || location.href !== url.href) return
        if (!allowed) {
          history.go(workspace.index - index)
          return
        }
        workspace.index = index
        if (id) render(url, id)
        else showCollection()
      }
      if (workspace.root) guard(workspace.root, apply)
      else apply(true)
    },
    { signal: lifetime },
  )

  document.addEventListener('ket:navigation-complete', dispose, { signal: lifetime })
  document.addEventListener(
    'faifo:records-changed',
    (event) => {
      const root = held?.root
      const { kind } = (event as CustomEvent<{ kind?: string }>).detail ?? {}
      if (root?.dataset.transferId !== 'new' || kind !== 'stock.transfer') return
      const currentId = transferId(new URL(location.href))
      if (currentId) root.dataset.transferId = currentId
    },
    { signal: lifetime },
  )
  lifetime.addEventListener('abort', dispose, { once: true })
  document.documentElement.setAttribute('data-stock-transfer-workspace-ready', '')
  lifetime.addEventListener(
    'abort',
    () => {
      document.documentElement.removeAttribute('data-stock-transfer-workspace-ready')
    },
    { once: true },
  )
}
