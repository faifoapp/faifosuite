// The document page from data alone, so the server and the client draw the same page.

import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { Frame } from '../../../../ui/page-kit.ts'
import { fromMarkup } from '../../../../ui/markup-data.ts'
import { type GuideData, withGuide } from '../guide-data.ts'
import { isPending, type PendingDocument, pendingDocumentView } from '../document-pending/view.tsx'
import { moveDetailScreen, type MoveDetailScreenOptions } from '../move-detail.tsx'

export type MoveDetailData = Omit<
  MoveDetailScreenOptions,
  'frame' | 'linesGrid' | 'collaboration' | 'printActions'
> & {
  /** What only the server draws: the line grid, the discussion panel and the print links. */
  markup: { linesGrid?: string; collaboration?: string; printActions?: string }
  help: GuideData | null
}

export const moveDetailView = (
  _: Translator,
  frame: Frame,
  data: MoveDetailData | PendingDocument,
): TemplateResult => {
  if (isPending(data)) return pendingDocumentView(_, frame, data)
  const { markup, help, ...rest } = data
  return moveDetailScreen(_, {
    ...rest,
    frame: withGuide(frame, help),
    linesGrid: fromMarkup(markup.linesGrid),
    collaboration: fromMarkup(markup.collaboration) ?? '',
    printActions: fromMarkup(markup.printActions),
  })
}
