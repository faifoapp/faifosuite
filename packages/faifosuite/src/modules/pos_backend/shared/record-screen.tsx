import type { Translator } from '@faifoapp/ketjs'
import {
  html,
  type IslandController,
  type JSXChild,
  renderIsland,
  type TemplateResult,
  trustedMarkup,
} from '@faifoapp/ketjs-view'
import { shell, type Frame } from '../../../ui/page-kit.ts'
import type { RecordPageIslandProps } from '../../../ui/record-islands.tsx'
import { HELP } from '../../product_backend/screens/help-words.ts'
import type { PosLang } from './fields.tsx'
import { PosHelp, type PosGuide } from './help.tsx'
import { posRecordIslands, type PosRecordIsland } from './islands.ts'

export type PosRecordPageData = {
  island: PosRecordIsland
  guide: PosGuide
  lang: PosLang
  props: RecordPageIslandProps
}

/**
 * An island host. The server draws the island's own controller, which the browser then takes over; a page the
 * client opens starts from the loading frame.
 */
export const posIslandHost = (
  name: PosRecordIsland,
  props: RecordPageIslandProps,
  controller?: (props: RecordPageIslandProps) => IslandController,
): JSXChild =>
  html`${trustedMarkup(
    renderIsland(
      name,
      (values) => {
        const revived = values as unknown as RecordPageIslandProps
        return controller ? controller(revived) : posRecordIslands[name].view!(revived)
      },
      props,
    ),
  )}`

/** A record page's shell: the island is the whole page, and its guide sits beside it. */
export const posRecordShell = (
  _: Translator,
  frame: Frame,
  { title, guide, lang, body }: { title: string; guide: PosGuide; lang: PosLang; body: JSXChild },
): TemplateResult =>
  shell(
    _,
    title,
    <>
      {body}
      <PosHelp guide={guide} lang={lang} />
    </>,
    {
      ...frame,
      topbar: false,
      titled: false,
      ...(frame.applications
        ? { applications: { ...frame.applications, helpLabel: HELP[lang].trigger } }
        : {}),
    },
  )

/** What the browser draws for every record page of the module; the server fills the same host. */
export const posRecordPageView = (_: Translator, frame: Frame, data: PosRecordPageData): TemplateResult =>
  posRecordShell(_, frame, {
    title: data.props.title,
    guide: data.guide,
    lang: data.lang,
    body: posIslandHost(data.island, data.props),
  })
