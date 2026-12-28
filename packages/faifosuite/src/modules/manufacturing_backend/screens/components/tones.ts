import type { Translator } from '@faifoapp/ketjs'

/** What each value of a state says, and how strongly. */
export const tones = (
  _: Translator,
  words: string,
  values: Record<string, 'positive' | 'warning' | 'danger' | 'info' | 'neutral'>,
) =>
  Object.fromEntries(
    Object.entries(values).map(([value, tone]) => [
      value,
      { label: _(`manufacturing_backend.${words}.${value}`), tone },
    ]),
  )
