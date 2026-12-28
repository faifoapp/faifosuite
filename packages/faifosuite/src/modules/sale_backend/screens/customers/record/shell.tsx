import { html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { Translator } from '@faifoapp/ketjs'
import { shell } from '../../../../../ui/page-kit.ts'
import type { Frame } from '../../../../../ui/page-kit.ts'
import type { RecordPageIslandProps } from '../../../../../ui/record-islands.tsx'
import { customerPageIsland } from '../islands.ts'
import { CUSTOMER_PAGE_ISLAND } from '../paths.ts'
import { withHelp } from '../help-frame.ts'

export function customerRecordScreen(_: Translator, frame: Frame, props: RecordPageIslandProps) {
  return shell(
    _,
    _('sale_backend.customers.title'),
    html`${trustedMarkup(renderIsland(CUSTOMER_PAGE_ISLAND, (p) => customerPageIsland.view!(p as unknown as RecordPageIslandProps), props))}`,
    { ...frame, topbar: false, titled: false, ...withHelp(_, frame) },
  )
}
