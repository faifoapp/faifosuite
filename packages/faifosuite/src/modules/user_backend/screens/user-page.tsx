import type { Translator } from '@faifoapp/ketjs'
import { html, trustedMarkup, type TemplateResult } from '@faifoapp/ketjs-view'
import { shell, type Frame } from '../../../ui/page-kit.ts'

/** A person's page as it travels: their name, and the record page island its joint placed. */
export type UserPageData = { title: string; page: string }

/**
 * A person's own page, inside the administration shell. The record page island
 * is the content: its frame, sections and dialogs belong to the record runtime,
 * placed through a joint (`user.record-page` here; a deployment serving its own
 * page with `userPageRoute` fills one of its own). The record page carries the
 * title, so the shell's own topbar steps aside.
 */
export const userPageView = (_: Translator, frame: Frame, { title, page }: UserPageData): TemplateResult =>
  shell(_, title, html`${trustedMarkup(page)}`, { ...frame, titled: false, topbar: false })
