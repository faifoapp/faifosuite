import type { Frame } from '../../../ui/page-kit.ts'
import { fromMarkup } from '../../../ui/markup-data.ts'

/** A screen's guide as markup: its renderer and its text stay on the server. */
export type GuideData = { markup: string; label?: string }

/** The frame with the guide in the content slot, and the shell's help button named after it. */
export const withGuide = (frame: Frame, guide: GuideData | null): Frame => ({
  ...frame,
  extras: { ...frame.extras, ...(guide ? { 'screen.help': fromMarkup(guide.markup) } : {}) },
  ...(guide?.label && frame.applications
    ? { applications: { ...frame.applications, helpLabel: guide.label } }
    : {}),
})
