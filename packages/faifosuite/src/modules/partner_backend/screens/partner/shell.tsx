import { html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { Translator } from '@faifoapp/ketjs'
import { shell, type Frame } from '../../../../ui/page-kit.ts'
import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { withHelp } from '../../help-frame.ts'
import { PARTNER_PAGE_ISLAND } from '../../paths.ts'
import { partnerPageIsland } from './island.ts'

/** The partner page's document: the shell around the record island, which reads the partner itself. */
export const partnerScreen = (_: Translator, frame: Frame, props: RecordPageIslandProps) =>
  shell(
    _,
    props.title,
    html`${trustedMarkup(
      renderIsland(
        PARTNER_PAGE_ISLAND,
        (value) => partnerPageIsland.view!(value as unknown as RecordPageIslandProps),
        props,
      ),
    )}`,
    { ...frame, topbar: false, titled: false, ...withHelp(_, frame) },
  )
