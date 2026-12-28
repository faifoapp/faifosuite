import { defineIsland, html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { RecordPageRuntimeHost } from '../../../../ui/record-islands.tsx'
import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'

/** The Manufacturing screens whose forms the shared page runtime takes over. */
export type FormPageScreen = 'work' | 'work-center' | 'quality-template' | 'skills' | 'make-to-order'

export type FormPageProps = Pick<RecordPageIslandProps, 'id' | 'title' | 'envelope'> & {
  screen: FormPageScreen
}

const emptyPage = () => () => html``

export const formPageIsland = defineIsland<FormPageProps>()({
  props: { screen: 'text', id: 'id', title: 'text', envelope: 'json?' },
  client: 'form-page.mjs',
  export: 'mountManufacturingForm',
  view: emptyPage,
})

/**
 * The server's page with the island that takes it over. Without props the page stays native, as for
 * a reader who may only look.
 */
export const withFormPage = (page: TemplateResult, props?: FormPageProps): TemplateResult =>
  props ? (
    <RecordPageRuntimeHost
      page={page}
      island={html`${trustedMarkup(renderIsland('manufacturing.form-page', emptyPage, props, { tag: 'div', key: ['screen', 'id'] }))}`}
    />
  ) : (
    page
  )
