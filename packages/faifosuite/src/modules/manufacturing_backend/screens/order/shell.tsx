import { RecordPage } from '../../../../ui/record-page.tsx'
import { shell, type Frame } from '../../../../ui/page-kit.ts'
import type { Translator } from '@faifoapp/ketjs'
import { defineIsland, html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { RecordPageRuntimeHost } from '../../../../ui/record-islands.tsx'
import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { orderRecordParts, type OrderRecordInput } from './view.tsx'

type DirectOrderPageProps = Pick<RecordPageIslandProps, 'id' | 'title' | 'envelope'>

const emptyOrderPage = () => () => html``

export const orderPageIsland = defineIsland<DirectOrderPageProps>()({
  props: { id: 'id', title: 'text', envelope: 'json?' },
  client: 'order-page.mjs',
  export: 'mountProductionOrderPage',
  view: emptyOrderPage,
})

export function withOrderPageRuntime(body: TemplateResult, props?: DirectOrderPageProps): TemplateResult {
  if (!props) return body
  return (
    <RecordPageRuntimeHost
      page={body}
      island={html`${trustedMarkup(renderIsland('manufacturing.order-page', emptyOrderPage, props, { tag: 'div', key: ['id'] }))}`}
    />
  )
}

export function orderScreen(_: Translator, frame: Frame, ...input: OrderRecordInput): TemplateResult {
  return orderDocument(_, frame, input)
}

export function orderDocument(
  _: Translator,
  frame: Frame,
  input: OrderRecordInput,
  runtime?: DirectOrderPageProps,
): TemplateResult {
  const page = orderRecordParts(_, null, ...input)
  return shell(
    _,
    page.title,
    withOrderPageRuntime(
      <RecordPage
        variant="operational"
        width="wide"
        context={null}
        scope="manufacturing-order-execution-form-page"
        title={page.title}
        status={page.status}
        actions={page.actions}
        body={page.body()}
      />,
      runtime,
    ),
    { ...frame, topbar: false, titled: false },
  )
}

export type OrderPageData = {
  input: OrderRecordInput
  runtime?: DirectOrderPageProps
}

/** The order page as its route and the client router draw it. */
export const orderPageView = (_: Translator, frame: Frame, { input, runtime }: OrderPageData) =>
  orderDocument(_, frame, input, runtime)
