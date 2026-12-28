import type { Translator } from '@faifoapp/ketjs'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import { collectionActions, FormPage, inFrameScope, shell, type Frame } from '../../../ui/page-kit.ts'
import { ListScreenFrame as SharedListScreen } from '../../../ui/list-screen.tsx'
import { helpFrame, loyaltyHelp, type LoyaltyGuide } from './help.tsx'

type PageFrameProps = {
  translator: Translator
  title: string
  frame: Frame
  headerActions?: JSXChild
  actions?: JSXChild
  controls?: JSXChild
  body: JSXChild
  /** The guide the rail's Help opens on this screen. */
  help?: LoyaltyGuide
}

/** The frame a page draws its way back from: each step of the menu, in the scope the page shows. */
export const trailFrame = (frame: Frame): Frame => {
  const scoped = (nodes: NonNullable<Frame['menu']>): NonNullable<Frame['menu']> =>
    nodes.map((node) => ({
      ...node,
      path: node.path && inFrameScope(frame, node.path),
      children: scoped(node.children),
    }))
  return { ...frame, menu: scoped(frame.menu ?? []) }
}

/** The shared list screen, with the guide its Help opens. */
export const ListScreenFrame = ({ help, ...screen }: PageFrameProps): TemplateResult =>
  SharedListScreen({
    ...screen,
    frame: help ? helpFrame(screen.translator, screen.frame) : screen.frame,
    beside: help ? loyaltyHelp(screen.translator, help) : null,
  })

export const FormScreenFrame = ({
  translator: _,
  title,
  frame,
  body,
  help,
}: PageFrameProps): TemplateResult =>
  shell(
    _,
    title,
    <>
      <FormPage
        variant="operational"
        frame={trailFrame(frame)}
        title={title}
        actions={collectionActions(_, frame)}
        body={body}
      />
      {help ? loyaltyHelp(_, help) : null}
    </>,
    {
      ...(help ? helpFrame(_, frame) : frame),
      chrome: null,
      topbar: false,
    },
  )
