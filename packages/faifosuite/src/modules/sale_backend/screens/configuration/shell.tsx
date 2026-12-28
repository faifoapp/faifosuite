import type { Translator } from '@faifoapp/ketjs'
import { html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import { shell, type Frame } from '../../../../ui/page-kit.ts'
import { defineRecordPageIsland, type RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { HELP } from '../../../product_backend/screens/help-words.ts'

export const salesConfigurationIsland = defineRecordPageIsland({
  kind: 'sale.configuration',
  client: 'sales-configuration-page.mjs',
  export: 'salesConfigurationPage',
})

export const configurationPageView = (_: Translator, frame: Frame, props: RecordPageIslandProps) =>
  shell(
    _,
    _('sale_backend.configuration.title'),
    html`${trustedMarkup(
      renderIsland(
        'sale.configuration-page',
        (props) => salesConfigurationIsland.view!(props as unknown as RecordPageIslandProps),
        props,
      ),
    )}`,
    {
      ...frame,
      topbar: false,
      titled: false,
      ...(frame.applications
        ? {
            applications: { ...frame.applications, helpLabel: HELP[_.locale === 'en' ? 'en' : 'vi'].trigger },
          }
        : {}),
    },
  )
