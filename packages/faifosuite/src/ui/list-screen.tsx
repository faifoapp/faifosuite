// A list screen in the backend's shell: the page's title, its actions, its controls and its rows.
import type { Translator } from '@faifoapp/ketjs'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import { collectionActions, collectionControls, ListPage, shell } from './page-kit.ts'
import type { Frame } from './page-kit.ts'

export type ListScreenProps = {
  translator: Translator
  title: string
  frame: Frame
  controls?: JSXChild
  body: JSXChild
  headerActions?: JSXChild
  actions?: JSXChild
  footer?: JSXChild
  /** `islands` draws the controls as they are; `legacy` puts them in the collection's own bar. */
  controlsMode?: 'legacy' | 'islands'
  /** What stands beside the page, such as the guide its Help opens. */
  beside?: JSXChild
}

export const ListScreenFrame = ({
  translator: _,
  title,
  frame,
  body,
  controls,
  actions,
  headerActions,
  footer,
  controlsMode = 'legacy',
  beside,
}: ListScreenProps): TemplateResult => {
  const page = (
    <ListPage
      variant="operational"
      frame={frame}
      title={title}
      headerActions={headerActions}
      actions={collectionActions(_, frame, actions)}
      controls={controlsMode === 'islands' ? controls : collectionControls(_, title, frame, controls)}
      body={body}
      footer={footer}
    />
  )
  return shell(
    _,
    title,
    beside ? (
      <>
        {page}
        {beside}
      </>
    ) : (
      page
    ),
    { ...frame, chrome: null, topbar: false },
  )
}
