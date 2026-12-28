// The frame a client page shows between the click and its answer. The page's own view draws it, so the
// title, the toolbar and the table stand where the answer will put them.

import { ISLAND_HOST_ATTRIBUTE } from '@faifoapp/ketjs-view'

/** The template a fragment answer holds for one slot of the shell. */
export const slotOf = (template: HTMLTemplateElement, slot: string): HTMLTemplateElement | null =>
  template.content.querySelector(`ket-fragments template[data-ket-slot="${slot}"]`)

const FRAME_ISLAND = 'data-frame-island'

/**
 * The content of a view drawn without its answer. It is inert: nothing in it can be reached, focused or
 * mounted. The skeleton appears by itself after a pause (`--faifo-skeleton-delay` in lists.css).
 */
export const pageFrameMarkup = (document: Document, markup: string, lang: string): string => {
  const template = document.createElement('template')
  template.innerHTML = markup
  const content = slotOf(template, 'backend.content')
  if (!content) throw new Error('Client page does not provide the backend outlet')
  for (const host of content.content.querySelectorAll('[data-island]')) {
    host.setAttribute(FRAME_ISLAND, host.getAttribute('data-island')!)
    for (const { name } of [...host.attributes])
      if (name.startsWith('data-island') || name.startsWith('data-ket-')) host.removeAttribute(name)
  }
  for (const part of content.content.children) {
    part.setAttribute('inert', '')
    part.setAttribute('data-page-frame', '')
  }
  const status = document.createElement('p')
  status.setAttribute('role', 'status')
  status.setAttribute('data-page-frame-status', '')
  status.textContent = lang === 'en' ? 'Loading…' : 'Đang tải…'
  content.content.append(status)
  return content.innerHTML
}

/**
 * Start the modules of the frame's islands with the click, so they come beside the page's data instead of
 * after it. The shell reads the names when it is asked; the hosts are gone before it would mount them.
 */
export const loadFrameIslands = (document: Document, frame: string): void => {
  const root = document.createElement('div')
  for (const [, name] of frame.matchAll(new RegExp(`${FRAME_ISLAND}="([^"]+)"`, 'g'))) {
    const host = document.createElement('div')
    host.setAttribute(ISLAND_HOST_ATTRIBUTE, '')
    host.setAttribute('data-island', name)
    root.append(host)
  }
  document.dispatchEvent(new CustomEvent('ket:islands-attach', { detail: { root } }))
  root.replaceChildren()
}

// Marked when the pause ends: asking for the style while the answer goes in would lay the page out once more.
const markShown = ({ animationName, target }: AnimationEvent): void => {
  if (animationName === 'faifo-skeleton-wait')
    (target as Element).closest('[data-page-frame]')?.setAttribute('data-page-frame', 'shown')
}

/** Follow the skeletons of this document; asking again changes nothing. */
export const followSkeletons = (document: Document): void =>
  document.addEventListener('animationstart', markShown)

/** The parts of the frame on screen that islands will take over, by island name. */
export const framePieces = (slot: Element): Map<string, Element> => {
  // An island that is the whole page is itself a part of the frame.
  const pieces = [
    ...slot.querySelectorAll(`[data-page-frame][${FRAME_ISLAND}], [data-page-frame] [${FRAME_ISLAND}]`),
  ]
  // Moving a part starts its pause again; one whose skeleton is already on screen keeps it there.
  const shown = slot.querySelector('[data-page-frame="shown"]')
  return new Map(
    pieces.map((piece) => {
      piece.setAttribute('data-page-frame', shown ? 'shown' : '')
      return [piece.getAttribute(FRAME_ISLAND)!, piece]
    }),
  )
}

/**
 * The shell mounts a page's islands once their modules are here, which on a first visit is a round trip
 * after the page. Until an island draws, the frame's part stays in its place.
 */
export const mountOverPieces = (root: Element, pieces: Map<string, Element>): void => {
  for (const host of root.querySelectorAll<HTMLElement>('[data-island]')) {
    const piece = pieces.get(host.getAttribute('data-island')!)
    if (!piece || host.childNodes.length) continue
    piece.setAttribute('inert', '')
    host.before(piece)
    host.hidden = true
    // The observer runs before the next paint, so the island replaces its part in one frame.
    const observer = new MutationObserver(() => {
      observer.disconnect()
      piece.remove()
      host.hidden = false
    })
    observer.observe(host, { childList: true })
  }
}
