// The island of a screen that draws itself: it reads the answer for its address, says what it is doing
// while it waits and reads again when its records change. Nothing here draws a component, so a screen
// with its own look takes this without the design system; `screen-island.tsx` adds the standard drawing.
//
// State lives in the controller this function returns, created per island: nothing here is held at
// module level.

import type { Translator } from '@faifoapp/ketjs'
import type { IslandController, JSXChild } from '@faifoapp/ketjs-view'
import { IslandRegion } from './island-markup.tsx'
import { messageTranslator } from './message-translator.ts'
import { createScreenRead, windowBrowser } from './screen-read.ts'

export type ScreenFailure = 'failed' | 'offline' | 'denied'

/** What the server gives a screen island: where to read, for which address, and what to say first. */
export type ScreenProps = {
  key: string
  lang: 'vi' | 'en'
  source: string
  href: string
  labels: { loading: string; loadError: string; offline: string; denied: string; retry: string }
}

/** An answer carries the messages the screen translates with. */
export type ScreenValue = { lang: 'vi' | 'en'; messages: Record<string, string> }

export function screenIsland<A extends ScreenValue>(
  props: ScreenProps,
  options: {
    /** `data-<marker>` on the region, for tests and the runtime. */
    marker: string
    initial?: A
    /** The screen once its answer is in. */
    body: (_: Translator, answer: A) => JSXChild
    /** A changed record of one of these kinds (a prefix) makes the screen read again. */
    kinds: readonly string[]
    /** The wait for the first answer. */
    loading: () => JSXChild
    /** Why it cannot read. A retry is a control with `id="<marker>-retry"`, which a denied read has none of. */
    failure: (phase: ScreenFailure, labels: ScreenProps['labels']) => JSXChild
  },
): IslandController {
  const store = createScreenRead<A>({
    source: props.source,
    href: props.href,
    browser: windowBrowser(),
    initial: options.initial,
  })
  const labels = props.labels
  return {
    view: () => {
      const answer = store.value(),
        phase = store.phase()
      const failed = phase === 'failed' || phase === 'offline' || phase === 'denied'
      return (
        <IslandRegion marker={options.marker} busy={phase === 'loading'}>
          {failed
            ? options.failure(phase, labels)
            : answer
              ? options.body(messageTranslator(answer.messages, answer.lang), answer)
              : options.loading()}
        </IslandRegion>
      )
    },
    mount: (ctx) => {
      const root = ctx.root as unknown as HTMLElement
      root.addEventListener(
        'click',
        (event) => {
          const target = event.target instanceof Element ? event.target : null
          if (!target?.closest(`#${options.marker}-retry`)) return
          event.preventDefault()
          store.retry()
        },
        { signal: ctx.lifetime },
      )
      window.addEventListener('online', () => store.retry(), { signal: ctx.lifetime })
      document.addEventListener(
        'faifo:records-changed',
        (event) => {
          const kind = (event as CustomEvent).detail?.kind
          if (kind && !options.kinds.some((prefix) => String(kind).startsWith(prefix))) return
          // This screen reads again by itself; the shell need not fetch the fragment a second time.
          event.preventDefault()
          store.retry()
        },
        { signal: ctx.lifetime },
      )
      ctx.lifetime.addEventListener('abort', () => store.dispose(), { once: true })
      if (options.initial === undefined) void store.load()
    },
  }
}
