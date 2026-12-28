// The island of a dashboard or analytical screen, drawn the standard way: the behaviour is
// `headless-screen-island.tsx`, the wait and the failure are the design system's.
//
// The server renders the frame, the title and this island in its loading state; everything the
// screen counts arrives through the read.

import type { Translator } from '@faifoapp/ketjs'
import type { IslandController, JSXChild } from '@faifoapp/ketjs-view'
import { Button, Notice } from 'faifo-design'
import { loadingState } from '../state.tsx'
import {
  screenIsland as headlessScreenIsland,
  type ScreenProps,
  type ScreenValue,
} from './headless-screen-island.tsx'

export type { ScreenProps, ScreenValue } from './headless-screen-island.tsx'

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
  },
): IslandController {
  return headlessScreenIsland<A>(props, {
    ...options,
    loading: () => loadingState(props.labels.loading, 6),
    failure: (phase, labels) => (
      <Notice
        tone={phase === 'denied' ? 'warning' : 'danger'}
        title={labels[phase === 'denied' ? 'denied' : phase === 'offline' ? 'offline' : 'loadError']}
        message=""
        actions={
          phase === 'denied' ? undefined : (
            <Button id={`${options.marker}-retry`} label={labels.retry} variant="secondary" />
          )
        }
      />
    ),
  })
}
