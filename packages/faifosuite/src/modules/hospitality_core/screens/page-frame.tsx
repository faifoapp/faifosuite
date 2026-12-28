import type { Translator } from '@faifoapp/ketjs'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import { collectionActions, FormPage, RecordPage, shell } from '../../../ui/page-kit.ts'
import type { Frame } from '../../../ui/page-kit.ts'

type PageFrameProps = {
  translator: Translator
  title: string
  frame: Frame
  body: JSXChild
}

const recordFrame = (
  { translator: _, title, frame, body }: PageFrameProps,
  legacy: boolean,
): TemplateResult => {
  const actions = collectionActions(_, frame)
  return shell(
    _,
    title,
    legacy ? (
      <FormPage variant="operational" frame={frame} title={title} actions={actions} body={body} />
    ) : (
      // The Hospitality shell already says where the reader is; the record page adds no second trail.
      <RecordPage variant="operational" context={null} title={title} actions={actions} body={body} />
    ),
    { ...frame, chrome: null, topbar: false },
  )
}

/** Compatibility for older detail renderers; new durable forms use the canonical RecordPage. */
export const FormScreenFrame = (props: PageFrameProps): TemplateResult => recordFrame(props, true)
export const RecordScreenFrame = (props: PageFrameProps): TemplateResult => recordFrame(props, false)
