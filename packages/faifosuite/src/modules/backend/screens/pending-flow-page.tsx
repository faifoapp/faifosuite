import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { WorkspacePage } from '../../../ui/workspace-page.tsx'

/** The settings and search pages before they answer, in the flowing layout both of them have. */
export const pendingFlowPage = (_: Translator, title: string, body: TemplateResult): TemplateResult => (
  <WorkspacePage variant="operational" layout="flow" context={null} title={title} body={body} />
)
