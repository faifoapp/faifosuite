import { Text } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from './kit.tsx'

/** When a planned activity is due, in the tone of its urgency. */
export const dueText = (k: Kit, dueAt: string, variant: 'bodyMd' | 'bodySm' = 'bodyMd'): JSXChild => {
  const due = k.fmt.due(dueAt)
  return Text({
    children: due.label,
    variant,
    tone: due.tone === 'neutral' ? 'default' : (due.tone as 'danger' | 'warning'),
  })
}
