export function revealLegacyRecordSection(
  root: HTMLElement,
  source: URL,
  lifetime: AbortSignal,
  sections: ReadonlyMap<string, string>,
) {
  let pending: string | undefined
  let frame = 0
  const reveal = () => {
    cancelAnimationFrame(frame)
    const selector = pending
    if (!selector) return
    frame = requestAnimationFrame(() => {
      const url = new URL(location.href)
      if (url.pathname !== source.pathname || sections.get(url.searchParams.get('tab') ?? '') !== selector)
        return
      const section = root.querySelector(selector)
      if (!section) return
      pending = undefined
      section.scrollIntoView({ block: 'start' })
    })
  }
  const queue = (url: URL) => {
    pending = url.pathname === source.pathname ? sections.get(url.searchParams.get('tab') ?? '') : undefined
    reveal()
  }
  const observer = new MutationObserver(reveal)
  observer.observe(root, { childList: true, subtree: true })
  window.addEventListener('popstate', () => queue(new URL(location.href)), { signal: lifetime })
  document.addEventListener('ket:navigation-complete', reveal, { signal: lifetime })
  lifetime.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    },
    { once: true },
  )
  queue(source)
}
