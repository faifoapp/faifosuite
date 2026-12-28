import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { Messages } from '@faifoapp/ketjs-view/i18n'
import type { Frame } from './layout.tsx'

export const CLIENT_PAGE_HEADER = 'x-faifosuite-page'
export const CLIENT_PAGE_VERSION = 'data-v1'

/**
 * The frame as JSON. Other modules fill `extras` from server templates (the inbox and activity
 * indicators, say), so those travel as markup; without them a client page would drop them from the shell.
 */
export type ClientPageFrame = Omit<Frame, 'applications' | 'chrome' | 'extras' | 'navigation'> & {
  extras: Record<string, string>
}

export type ClientPagePayload<Data> = {
  locale: string
  messages: Messages
  frame: ClientPageFrame
  data: Data
}

export type ClientPageView<Data> = (translate: Translator, frame: Frame, data: Data) => TemplateResult

/**
 * What a page's own view draws between the click and the answer. `data` holds nothing the server has not
 * confirmed: no rows, no action a permission grants. `last` is what the page showed in this window
 * before, for its layout only. `name` is what the reader pressed in a list's row to open the page. `words`
 * are the few the frame shows before any page has brought the rest.
 */
export type ClientPageFrameOf<Data> = {
  words: Messages
  data: (translate: Translator, url: URL, last?: Data, name?: string) => Data
  /** Whether a page opened from a list's row starts at its top with the click, not with its answer. */
  topFromRow?: boolean
}
