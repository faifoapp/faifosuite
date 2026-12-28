import { html, renderIsland, trustedMarkup, type TemplateResult } from '@faifoapp/ketjs-view'
import { faifoGrid, type FaifoGridIslandConfig } from 'faifo-design'

/** The shared grid on a page the server and the client router both draw. */
export const gridIsland = (id: string, config: FaifoGridIslandConfig): TemplateResult =>
  html`${trustedMarkup(renderIsland('backend.ket-grid', faifoGrid, { id, config }))}`
